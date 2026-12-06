---
title: REST API overview
description: "Conventions shared by every eero-ui REST endpoint: the /api base path, the single-account session, the X-Requested-With CSRF header, write gates and the order of checks, path-ID validation, error formats, rate limits, and the GET /api/health endpoint."
sidebar:
  label: Overview
  order: 0
---

eero-ui's backend exposes a JSON REST API under `/api`. The dashboard uses it for everything, and you can call it yourself with any HTTP client. The backend makes every call to the eero cloud on your behalf; clients never talk to the eero cloud directly.

This page covers the conventions every endpoint shares. The resource pages list each endpoint with its parameters, response, and status codes.

## Base path and format

- Every endpoint is under `/api`, on the same host and port as the dashboard, for example `http://localhost:8000/api/networks`.
- Request and response bodies are JSON. Send `Content-Type: application/json` with a request body.
- Many endpoints take the network, eero, device, or profile as a path parameter. Endpoints under `/api/devices`, `/api/eeros`, and `/api/profiles` take an optional `network_id` query parameter instead; see [choosing the network](/reference/api/devices/#choosing-the-network).
- A `GET` request to an `/api/...` path that no endpoint handles returns `404` `{"detail": "Not Found"}`. A method that the path does not support returns `405` `{"detail": "Method Not Allowed"}`. When the server also serves the dashboard, as the Docker image does, this includes any non-`GET` request to an unknown path.

## Session and single-account model

One eero-ui server holds one eero session, shared by every client that can reach it. You sign it in with [`POST /api/auth/login`](/reference/api/auth/#post-apiauthlogin) and [`POST /api/auth/verify`](/reference/api/auth/#post-apiauthverify), and the backend stores the session on its side. The API does not issue per-client tokens, so signing in or out from one client affects all of them.

Endpoints tagged <span class="api-tag api-tag--auth">session required</span> check that a session is stored. Without one, they return:

```json
{"detail": "Not authenticated. Please log in first."}
```

with status `401` and a `WWW-Authenticate: Bearer` header. This check does not contact the eero cloud. If the eero cloud later rejects the stored session, the endpoint clears it and returns `401` with `reason: "expired"`; see [eero cloud errors](#eero-cloud-errors). To find out whether the stored session still works, call [`GET /api/auth/status`](/reference/api/auth/#get-apiauthstatus).

## CSRF header

Every `POST`, `PUT`, `PATCH`, and `DELETE` request under `/api/` must send this header:

```http
X-Requested-With: eero-ui
```

The value is compared case-insensitively. `GET` requests do not need it. A write request without it is rejected before routing, before the session check, and before any write gate:

```json
{"detail": "Missing or invalid X-Requested-With header.", "type": "csrf"}
```

with status `403`. This applies to every write, including sign-in and sign-out.

## Write gates

Some writes are turned off unless the operator enables them with an environment variable. A closed gate returns `403` before the session check, so you get the same answer whether or not eero-ui is signed in.

| Gate | Enables | Response when closed |
|---|---|---|
| `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` | Endpoints tagged <span class="api-tag api-tag--unverified">experimental write</span>. | `{"detail": "This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.", "type": "experimental_disabled"}` |
| `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true` | The account email and phone endpoints, which also need the experimental gate. The experimental gate is checked first. | `{"detail": "This write is disabled. Set EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true to enable it.", "type": "account_identity_disabled"}` |

[`GET /api/health`](#get-apihealth) reports whether experimental writes are on. For what each gate covers and how to turn it on, see [Write gates](/configuration/write-gates/).

## Order of checks

A request passes these checks in order, and the first one that fails decides the response:

1. **CSRF header** for writes: `403` `csrf`.
2. **Routing**: `404` for an unknown path, or `405` for a method the path does not support.
3. **Path-ID validation**: `400` `Invalid {name}.` On `/api/metrics`, this runs after the session check instead.
4. **Write gates**: `403` `experimental_disabled`, then `403` `account_identity_disabled`.
5. **Session**: `401` `Not authenticated. Please log in first.`
6. **Network selection** on the devices, eeros, and profiles endpoints: `400` `No network available. Please specify network_id.`
7. **Parameter and body validation**: FastAPI `422`. A body that is not valid JSON is rejected with `422` before any of the checks from step 3 on.
8. **Rate limit**: `429`.
9. **Handler checks**, such as field rules and no-op detection, and then the call to the eero cloud.

## Path-ID validation

On the networks, devices, eeros, and profiles endpoints, the backend checks every `network_id`, `eero_id`, `profile_id`, and `device_id` before anything else runs. It checks them in the path and in the query string. A value containing `/`, `..`, or a line break, or any other value outside the eero identifier format, is rejected with status `400`:

```json
{"detail": "Invalid network_id."}
```

The message names the parameter (`Invalid eero_id.`, `Invalid profile_id.`, `Invalid device_id.`) and never repeats the value you sent. The metrics endpoints apply the same check to `network_id` and `device_id`. A few handlers check other IDs the same way, and their pages list those errors.

## Error format

Errors are JSON objects with a `detail` field. Depending on the error, they carry more fields:

| Field | When it appears |
|---|---|
| `detail` | Always. Usually a string; an object or array for the validation errors below. |
| `type` | Errors your client can branch on, such as `csrf`, `experimental_disabled`, `account_identity_disabled`, `premium_required`, `feature_unavailable`, and endpoint-specific values like `port_protected` or `dns_policies_disabled`. |
| `reason` | `expired` on a `401` when the eero cloud rejected the stored session. |
| `error_code` | The eero cloud's own code, on `feature_unavailable`. |
| `field` | Inside `detail`, on an eero cloud validation error: `{"detail": {"field": "…", "message": "…"}}`. |

Request validation errors from FastAPI use status `422` and a `detail` array, one entry per problem:

```json
{
  "detail": [
    {
      "type": "missing",
      "loc": ["body", "name"],
      "msg": "Field required",
      "input": {}
    }
  ]
}
```

Many endpoints also return `422` with a plain string `detail` for their own field rules, for example `Guest password must be 8-63 characters.` For causes and fixes, see [Errors](/reference/errors/).

### eero cloud errors

When the eero cloud returns an error, eero-ui maps it to a fixed response. The eero cloud's own message is never passed through.

| Status | Body | Meaning |
|---|---|---|
| `401` | `{"detail": "Session expired. Please log in again.", "reason": "expired"}` | The eero cloud rejected the session. eero-ui clears the stored session; sign in again. Also sends `WWW-Authenticate: Bearer`. |
| `402` | `{"detail": "This feature requires an eero Plus/Secure subscription.", "type": "premium_required"}` | The feature needs an eero Plus or eero Secure subscription. |
| `403` | `{"detail": "Your eero account does not permit this action."}` | The account is signed in but lacks permission, for example because it is not an admin of the network. |
| `404` | `{"detail": "<Resource> not found."}` | The eero cloud does not have the resource. The first word names the resource type when the eero cloud reports it, for example `Network not found.`; otherwise `Resource not found.` |
| `409` | `{"detail": "This feature is not available on this network right now.", "type": "feature_unavailable", "error_code": "…"}` | The network cannot use the feature right now. |
| `422` | `{"detail": {"field": "…", "message": "…"}}` | The eero cloud rejected a value. |
| `429` | `{"detail": "eero rate limit hit. Try again shortly."}` | The eero cloud is rate-limiting the account. The `Retry-After` header carries the eero cloud's own delay rounded up to whole seconds (at least 1), or `60` when it sent none. |
| `502` | `{"detail": "eero cloud returned an error."}` | Any other error from the eero cloud. |
| `503` | `{"detail": "eero cloud unreachable. Try again."}` | The eero cloud could not be reached, or the request timed out. |
| `503` | `{"detail": "The eero cloud rejected this client version; update eero-ui."}` | The eero cloud refuses this version of eero-ui's client library. Upgrade eero-ui. |
| `500` | `{"detail": "Internal server error"}` | An unexpected error. Details go to the server log only. |

## Rate limits

eero-ui limits some endpoints itself, separately from the eero cloud's limits. The limits are kept in memory, per server process, and counted per client IP address, so they reset when the server restarts. The address is the one the server sees, so behind a reverse proxy all clients can end up sharing the proxy's address and its counters.

When you exceed a limit, the response is status `429` with an `error` field, not `detail`, and no `Retry-After` header:

```json
{"error": "Rate limit exceeded: 2 per 1 minute"}
```

Endpoints that share a scope share one counter: two requests to two different endpoints in the `settings_writes` scope count as two against the same limit.

| Scope | Limit | Used by |
|---|---|---|
| Sign-in | 5 per minute, separately for each endpoint | `POST /api/auth/login`, `POST /api/auth/verify` |
| `settings_writes` | 2 per minute | Network-wide settings writes on the networks pages, and the device secondary-WAN write |
| `network_password` | 2 per minute | Setting and removing the main Wi-Fi password |
| `guest_password` | 5 per minute | Setting and removing the guest password |
| `speedtest` | 2 per minute | Starting a speed test |
| `invite_create` | 2 per minute | Creating an invite |
| `thread_regenerate` | 1 per minute | Regenerating Thread credentials |
| `experimental_writes` | 10 per minute | Most other writes on the networks and profiles pages, and the eero location write |
| `device_writes` | 10 per minute | Blocking and unblocking a device |
| `device_type` | 10 per minute | Setting a device type |
| `led_brightness` | 10 per minute | Setting eero LED brightness |
| `node_actions` | 2 per minute | eero node and port actions |
| `account_writes` | 10 per minute | Every account write |
| `metrics_history` | 30 per minute | `GET /api/metrics/roaming` |

Each endpoint's reference lists its exact limit and scope. Endpoints that list no rate limit have none. A `429` with a `detail` field comes from the eero cloud instead; see [eero cloud errors](#eero-cloud-errors).

## Writes that restart the mesh

Endpoints tagged <span class="api-tag api-tag--reboot">restarts mesh</span> make every eero on the network restart. Every device loses its connection for a few minutes, including the one you are calling from if it uses the network. These are [`PUT /api/networks/{network_id}/dns`](/reference/api/dns-and-filtering/#put-apinetworksnetwork_iddns), [`PUT /api/networks/{network_id}/dhcp`](/reference/api/lan-and-dhcp/#put-apinetworksnetwork_iddhcp), and [`POST /api/networks/{network_id}/updates/apply`](/reference/api/updates-and-power/#post-apinetworksnetwork_idupdatesapply).

:::danger[Plan for downtime]
Do not call these endpoints in a loop or as part of an automated retry. On other endpoints, a caution aside marks writes that may disrupt part of the network, such as rebooting a single eero.
:::

## Tag legend

The endpoint tables and reference sections use these tags:

| Tag | Meaning |
|---|---|
| <span class="api-tag api-tag--auth">session required</span> | Needs a stored eero session; otherwise returns `401`. |
| <span class="api-tag api-tag--write">write</span> | Changes state on the network, the account, or the server's session. Needs the [CSRF header](#csrf-header). |
| <span class="api-tag api-tag--unverified">experimental write</span> | Turned off unless `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true`. Its effect has not been fully confirmed against the eero cloud. |
| <span class="api-tag api-tag--reboot">restarts mesh</span> | Restarts every eero on the network. See [writes that restart the mesh](#writes-that-restart-the-mesh). |
| <span class="api-tag api-tag--deprecated">deprecated</span> | Scheduled for removal. No endpoint currently carries this tag. |

## Resource pages

| Page | Covers |
|---|---|
| [Auth](/reference/api/auth/) | Sign-in with a one-time code, session status, and sign-out. |
| [Networks](/reference/api/networks/) | Listing and reading networks, entitlements, renaming, the preferred network, and speed tests. |
| [Wi-Fi and security](/reference/api/wifi-and-security/) | Guest network, Wi-Fi passwords, WPA3, band steering, UPnP, IPv6, MLO, and related radio settings. |
| [DNS and content filtering](/reference/api/dns-and-filtering/) | DNS servers and caching, and network-wide domain allow and block lists. |
| [LAN and DHCP](/reference/api/lan-and-dhcp/) | DHCP, connection mode, subnets, IP reservations, and port forwards. |
| [Internet and WAN](/reference/api/internet-and-wan/) | SQM, static IPs, secondary WAN, dynamic DNS, and backup internet. |
| [Members and notifications](/reference/api/members-and-notifications/) | Admins, invites, and notification settings and history. |
| [Updates, power, and Thread](/reference/api/updates-and-power/) | Firmware updates, power saving and its schedules, and Thread. |
| [Insights and data usage](/reference/api/insights-and-usage/) | Insights, data usage, events, the Wi-Fi scan, and channel utilization. |
| [Devices](/reference/api/devices/) | Listing devices, blocking, nicknames, device types, and device insights. |
| [Eeros](/reference/api/eeros/) | eero details, reboot, LED, location, connections, and node and port actions. |
| [Profiles](/reference/api/profiles/) | Profiles, pausing, device assignment, scheduled pauses, blocked applications, and content filters. |
| [Metrics](/reference/api/metrics/) | Stored history: speed tests, WAN throughput, signal, client counts, and roaming. |
| [Account](/reference/api/account/) | The account's name, email address, phone number, and consents. |

## Interactive documentation

When the server runs with `EERO_DASHBOARD_DEBUG=true`, it serves interactive API documentation at `/api/docs` (Swagger UI) and `/api/redoc` (ReDoc). The OpenAPI document is always available at `/openapi.json`, in every mode. The OpenAPI document reports the title `Eero Dashboard API` and version `1.0.0`; neither matches the eero-ui release number. It also lists some query parameters that the endpoints do not use; this reference documents only the parameters each endpoint reads.

## GET /api/health

Reports that the server is running, which eero-api client library it uses, and whether experimental writes are on. It needs no session and does not contact the eero cloud.

| Property | Value |
|---|---|
| **Auth** | None |
| **Write gate** | None |
| **Rate limit** | None |
| **CSRF header** | Not required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `status` | string | Always `healthy`. |
| `version` | string | Always `1.0.0`. This is not the eero-ui release number. |
| `eero_client_version` | string | Installed eero-api version, or `unknown`. |
| `experimental_writes` | boolean | Whether `EERO_DASHBOARD_EXPERIMENTAL_WRITES` is on. |

```json
{
  "status": "healthy",
  "version": "1.0.0",
  "eero_client_version": "8.5.3",
  "experimental_writes": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The server is running. |

**Example**

```bash
curl http://localhost:8000/api/health
```

## Examples

Read a network:

```bash
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID
```

Make a write. This one turns the guest network on and, like every write, needs the CSRF header:

```bash
curl -X PUT 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/guest-network?enabled=true' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json'
```

## Related pages

- [Errors](/reference/errors/)
- [Write gates](/configuration/write-gates/)
- [Authentication](/configuration/authentication/)
