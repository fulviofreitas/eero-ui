---
title: Security
description: Understand the eero-ui threat model, in which anyone who can reach port 8000 controls the signed-in eero account, and the protections that exist (credential file, CSRF header, write gates, rate limits, metrics surface, response hygiene), the gaps that remain, and a hardening checklist.
---

This page describes what eero-ui protects, what it doesn't, and how to deploy it so that the gaps don't matter. Read the threat model first: it decides how you expose the dashboard.

## Threat model: one server, one eero account

eero-ui has no login of its own. When you sign in, the backend stores one eero session in its credential file, and one eero client per process uses that session for every request, from every browser, script, and device. A protected route checks only that the server holds an eero session; it doesn't check who is asking. The browser holds no credential and receives no cookie.

An eero session is the whole eero **account**, not one network. Whoever reaches the dashboard can do anything that the account can do through eero-ui: read every network and device, block devices, change settings that restart every eero, and, with the write gates open, invite admins or change the account's email address and phone number.

:::danger[Anyone who can reach port 8000 controls your eero account]
When the server is signed in, every client that can reach port 8000 acts as your eero account. Sign-in, verification, and sign-out need no session either, so any such client can sign the server out, or sign it in to a different eero account. Put authentication in front of eero-ui with a reverse proxy, or keep it reachable only from a trusted network or a VPN. See [Reverse proxy and TLS](/configuration/reverse-proxy/).
:::

Consequences:

- `EERO_DASHBOARD_SESSION_SECRET` doesn't protect the dashboard; see [The session secret](#the-session-secret).
- The `X-Requested-With` header check isn't authentication; see [CSRF protection](#csrf-protection).
- The write gates limit what **everyone** can do, not what a particular person can do; see [Write gates](#write-gates).
- Access control can happen only in front of eero-ui: at a reverse proxy, a VPN, or a firewall.

## Credential file

eero-api, not eero-ui, writes the credential file that holds the eero session. eero-ui does the following:

- Passes the path from `EERO_DASHBOARD_COOKIE_FILE` to eero-api: `/data/session/session.json` in the image, `~/.eero-dashboard/session.json` otherwise.
- Creates the file's parent directory if it doesn't exist.
- Always tells eero-api to store the session in that file, never in an operating-system keyring. This isn't configurable.
- Deletes a leftover `exporter-session.json` from the same directory at startup, if a 5.x volume still has one. 5.x wrote that second copy of the session for the bundled exporter.

eero-api owns the file's format, permissions, and how it writes it. For those details, see the eero-api [session persistence](https://eero-api-docs.pages.dev/configuration/session-persistence/) documentation.

The same directory holds `preferred-network.json`, which eero-ui writes itself: the selected network ID, written to a temporary file and renamed into place, with mode `0600`.

The image creates `/data/session` and `/data/victoria-metrics` with mode `755`, and the container runs as `root`. Treat the `/data` volume, and every backup of it, as a secret: the credential file is a live eero session.

## The session secret

`EERO_DASHBOARD_SESSION_SECRET` is a startup requirement and nothing else.

| It does | It doesn't |
|---|---|
| Stop the backend at startup when it's unset or empty | Sign or encrypt anything |
| Log `WARNING: Session secret appears weak.` when it's shorter than 32 characters or a known weak value | Set or protect a cookie; eero-ui sets none |
| Make the repository's `docker-compose.yml` refuse to start without it | Affect the eero session; changing it signs no one out |

Generate it once with `openssl rand -hex 32` so the startup check passes. Don't rely on it for access control.

## CSRF protection

A middleware rejects every `POST`, `PUT`, `PATCH`, and `DELETE` request whose path starts with `/api/` unless it carries `X-Requested-With: eero-ui`. The header name and value are compared without regard to letter case. The rejection happens before routing, before the session check, and before any write gate:

```json
{"detail": "Missing or invalid X-Requested-With header.", "type": "csrf"}
```

with status `403`. `GET`, `HEAD`, and `OPTIONS` are exempt, as is everything outside `/api/`. No API path is exempt.

A page on another origin can't make a browser send a custom header on a simple cross-site request, so the check stops other sites from firing writes at the dashboard through your browser. It doesn't stop anyone who can send arbitrary HTTP requests: curl and scripts add the header themselves. The bundled dashboard sends it on every request.

## Write gates

Two environment variables gate the writes that aren't verified end to end:

| Gate | Opens | Closed response |
|---|---|---|
| `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` | Every write marked <span class="api-tag api-tag--unverified">experimental write</span> in the [REST API reference](/reference/api/overview/) | `403`, `"type": "experimental_disabled"` |
| `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true`, together with the experimental flag | Changing and verifying the account email address and phone number | `403`, `"type": "account_identity_disabled"` |

Gates are checked before the session check, so a closed gate answers `403` even when the server isn't signed in. The account identity gate exists because the email address and phone number are how eero identifies and recovers the account: opening experimental writes for a settings screen must not also let anyone with access re-home the account.

The gates are server-wide. Leave both off unless you need a gated write, and turn the account identity gate off again afterwards. See [Write gates](/configuration/write-gates/).

The DNS write and the SQM write aren't gated. The DNS write restarts every eero on the network.

## Rate limits

eero-ui limits many writes, plus sign-in, verification, and the roaming history read, per client IP address. The counters live in memory in the backend process, reset on restart, and key on the address that uvicorn reports. Behind a reverse proxy, every user can share the proxy's address and one set of counters; see [Rate limits behind a proxy](/configuration/reverse-proxy/#rate-limits-behind-a-proxy).

These writes have **no** rate limit:

| Write | Effect |
|---|---|
| `PUT /api/networks/{network_id}/dns` | Restarts every eero on the network |
| `POST /api/eeros/{eero_id}/reboot` | Restarts one eero |
| `PUT /api/networks/{network_id}/guest-network` | Turning it off disconnects guests |
| `POST /api/eeros/{eero_id}/led` | Turns an eero's status light on or off |
| `PUT /api/devices/{device_id}/nickname` | Renames a device |
| `POST /api/networks/{network_id}/set-preferred` | Changes the server's preferred network |
| `POST /api/auth/logout` | Signs the server out |

:::caution[Nothing on the server limits DNS writes]
The DNS write has no gate and no rate limit. Its only protections are a read before the write, which skips the write when nothing changed, and the dashboard's per-browser settings lock. A script that sends repeated DNS writes can restart the mesh again and again.
:::

When eero-ui's own limiter refuses a request, the response is `429` with `{"error": "Rate limit exceeded: ..."}` and no `Retry-After` header. A `429` with a `detail` field comes from the eero cloud instead. The dashboard shows both as **eero rate limit hit. Try again shortly.** See [Errors](/reference/errors/#429-too-many-requests).

## Metrics surface

- `/metrics` doesn't exist. The dashboard's catch-all route returns `404` for it instead of serving the app.
- Every `/api/metrics/*` route needs the server to be signed in. Given the [threat model](#threat-model-one-server-one-eero-account), that means anyone who can reach port 8000 can read the history while the server is signed in.
- The raw PromQL passthrough routes were removed in 6.0. Callers can't send their own queries.
- VictoriaMetrics listens on `127.0.0.1:8428` inside the container and is never published. The collector writes to it over loopback.
- `network_id` and `device_id` values that end up in a query selector are checked first. A value must start with a letter or digit and contain only letters, digits, `.`, `_`, `:`, and `-`, must not contain `..`, and must also pass eero-api's own identifier check. Anything else, including quotes, braces, slashes, and line breaks, is refused with `400`. The `start`, `end`, and `step` parameters go to VictoriaMetrics as query parameters, not into the query text.

The same identifier check runs on `network_id`, `eero_id`, `profile_id`, and `device_id` across the networks, devices, eeros, and profiles routes, in the path or the query string, before any call to the eero cloud. See [Path-ID validation](/reference/api/overview/#path-id-validation).

## Passthrough reads

Some reads return eero cloud data whose shape isn't fully documented, such as insights, data usage, events, channel utilization, the Wi-Fi scan, subnets, backup internet, backup access points, notification history, and eero connections. Each of them passes through `strip_sensitive_keys`, which removes, at any depth, every key whose name contains `pass`, `psk`, `secret`, `token`, `key`, `credential`, `invite_url`, or `invite_code`, or is exactly `code` or `pin`, without regard to letter case. A key named exactly `key` is kept.

Also:

- The guest password and Wi-Fi password writes never echo the password back.
- Creating an invite returns neither the invite ID nor its URL.

## Error responses

- For eero cloud errors, eero-ui returns fixed messages in `detail` and never passes through the eero cloud's own message or response body. The one exception is an eero cloud validation error, which returns `{"detail": {"field": ..., "message": ...}}`, where `message` is eero-api's message.
- Unexpected errors return `500` with `{"detail": "Internal server error"}`; the traceback goes to the server log only.
- Path-ID errors are static, such as `Invalid network_id.`, and never repeat the value that was sent.
- For other eero cloud errors, the backend logs the eero error code and status at `ERROR`, and the full response body only at `DEBUG`.

:::caution[Debug mode widens the surface]
With `EERO_DASHBOARD_DEBUG=true`, the backend logs at `DEBUG` level, including eero cloud response bodies on errors; serves the interactive API docs at `/api/docs` and `/api/redoc`; and turns on CORS with credentials for `http://localhost:5173` and `http://localhost:3000`. Don't run debug mode in production.
:::

## Public endpoints

These answer without a session:

| Endpoint | Exposes |
|---|---|
| `GET /api/health` | `status`, a fixed `version` of `1.0.0`, the installed eero-api version, and whether experimental writes are on |
| `GET /api/auth/status` | Whether the server is signed in, and the account's name, email address, phone number, and role while it is |
| `POST /api/auth/login`, `POST /api/auth/verify`, `POST /api/auth/logout` | Sign-in and sign-out of the shared server session |
| `GET /openapi.json` | The full OpenAPI description of the API, in every mode, including with debug off |
| The dashboard's static files | The single-page app |

The backend also refuses to serve files outside the built app: a request whose path resolves outside it gets the app's `index.html`, and the server logs `Path traversal attempt blocked`.

## Frontend

- The dashboard never contacts the eero cloud. Its API client refuses any URL that doesn't resolve to the page's own origin under `/api/`.
- It never retries a write. Reads are retried on server errors; writes aren't, because a write that timed out may already have applied.
- Fonts are self-hosted, and nothing is fetched from a third party at run time.

## Container image

- The image has no `USER` instruction, so both processes run as `root` inside the container.
- The `vm-downloader` build stage uses `alpine:latest` and the runtime stage copies `uv` from `ghcr.io/astral-sh/uv:latest`; both are unpinned tags. The Python dependencies are installed from `backend/uv.lock` and the frontend from `frontend/package-lock.json`.
- Only port 8000 is exposed. VictoriaMetrics stays on loopback.
- The image defines no health check; the repository's `docker-compose.yml` adds one.

## The optional exporter

If you run the separate [eero-prometheus-exporter](https://github.com/fulviofreitas/eero-prometheus-exporter), it signs in on its own and keeps its own credential file. Its `/metrics` endpoint has no authentication and exposes device names, MAC addresses, and topology. Keep it bound to loopback or behind a firewall. See [The optional exporter](/reference/metrics/#the-optional-exporter).

## Hardening checklist

- [ ] Bind the published port to loopback or a private network, for example `-p 127.0.0.1:8000:8000`.
- [ ] Put an authenticating reverse proxy with TLS in front of eero-ui, or reach it only over a VPN. See [Reverse proxy and TLS](/configuration/reverse-proxy/).
- [ ] Require authentication at the proxy for every path, including `/api/*` and `/openapi.json`.
- [ ] Never expose port 8000 to the internet.
- [ ] Leave `EERO_DASHBOARD_EXPERIMENTAL_WRITES` and `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES` unset unless you need them, and unset the account identity gate again when you're done.
- [ ] Leave `EERO_DASHBOARD_DEBUG` off in production.
- [ ] Run exactly one backend process, so that rate limits and the speed test and firmware update guards work as intended.
- [ ] Protect the `/data` volume and its backups like a password.
- [ ] Don't script DNS or DHCP writes in a loop or with automatic retries.
- [ ] If you run the exporter, keep its `/metrics` on loopback.
- [ ] Before posting logs or screenshots in an issue, remove session tokens, IP and MAC addresses, network IDs, and email addresses.

## Related pages

- [Authentication and sessions](/configuration/authentication/): the sign-in flow and what the server stores.
- [Write gates](/configuration/write-gates/): which writes each gate covers.
- [Reverse proxy and TLS](/configuration/reverse-proxy/): what a proxy in front of eero-ui needs to do.
- [Errors](/reference/errors/): every error body the API returns.
