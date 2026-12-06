---
title: Error types
description: Look up every error body the eero-ui REST API returns, organized by HTTP status and by type or reason (csrf, experimental_disabled, premium_required, feature_unavailable, expired, and more), with what each means, what the dashboard shows, and what to do.
---

This page lists every error that the eero-ui API returns, by HTTP status. For each one it says what happened, what the dashboard shows, and what to do. For the general error format and the order in which checks run, see the [REST API overview](/reference/api/overview/#error-format).

## How to read an error

Every error is a JSON object. Branch on these fields, in this order:

1. **The status code.**
2. **`type`**, when present: a stable identifier such as `csrf` or `premium_required`.
3. **`reason`**, when present: only `expired`, on a `401`.
4. **`detail`**: a human-readable message, usually a string. It is an object for eero cloud validation errors and an array for FastAPI request validation errors. Don't parse the text of `detail` unless this page lists it as fixed.

One error doesn't follow this format: eero-ui's own rate limiter returns `{"error": "..."}` with no `detail`. See [429 Too Many Requests](#429-too-many-requests).

eero-ui never puts the eero cloud's own error message in `detail`, with one exception: eero cloud validation errors carry eero-api's message in `detail.message`.

## Summary by status code

| Status | `type` or `reason` | `detail` | Source |
|---|---|---|---|
| `400` | none | `Invalid network_id.`, `Invalid eero_id.`, `Invalid profile_id.`, `Invalid device_id.` | Path-ID validation |
| `400` | none | `No network available. Please specify network_id.` | Network selection |
| `400` | none | A field rule, for example `At least one of ipv4, ipv6, or caching must be provided` | Handler |
| `401` | none | `Not authenticated. Please log in first.` | Session check |
| `401` | `reason: "expired"` | `Session expired. Please log in again.` | eero cloud rejected the session |
| `402` | `premium_required` | `This feature requires an eero Plus/Secure subscription.` | eero cloud |
| `403` | `csrf` | `Missing or invalid X-Requested-With header.` | CSRF middleware |
| `403` | `experimental_disabled` | `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` | Write gate |
| `403` | `account_identity_disabled` | `This write is disabled. Set EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true to enable it.` | Write gate |
| `403` | none | `Your eero account does not permit this action.` | eero cloud |
| `404` | none | `<Resource> not found.` | eero cloud |
| `404` | none | `Not Found` | Unknown path |
| `405` | none | `Method Not Allowed` | Wrong method |
| `409` | `feature_unavailable` | `This feature is not available on this network right now.` | eero cloud |
| `409` | `speedtest_in_progress`, `update_in_progress`, `no_update_available`, `subnet_protected`, `dns_policies_disabled` | Varies | Handler guard |
| `422` | none | An array of problems | FastAPI request validation |
| `422` | none | `{"field": "...", "message": "..."}` | eero cloud validation |
| `422` | `port_protected`, or none | A field rule | Handler |
| `429` | none | `eero rate limit hit. Try again shortly.` | eero cloud |
| `429` | none | No `detail`; `{"error": "Rate limit exceeded: ..."}` | eero-ui's limiter |
| `500` | none | `Internal server error` | Unexpected error |
| `502` | none | `eero cloud returned an error.` | eero cloud |
| `503` | none | `eero cloud unreachable. Try again.` | eero cloud |
| `503` | none | `The eero cloud rejected this client version; update eero-ui.` | eero cloud |
| `503` | none | `Metrics service unavailable` | VictoriaMetrics |

## 400 Bad Request

The request is malformed in a way that eero-ui checks itself, before it contacts the eero cloud.

### Invalid identifier

```json
{"detail": "Invalid network_id."}
```

A `network_id`, `eero_id`, `profile_id`, or `device_id`, in the path or the query string, isn't a valid eero identifier: it is empty, contains `..`, `/`, a quote, or a line break, or otherwise fails the identifier format. The message never repeats the value you sent. On the networks, devices, eeros, and profiles routes, this check runs before the session check; on the metrics routes, after it.

On the metrics routes, the same check inside a handler can return the message without a final period, `Invalid network_id` or `Invalid device_id`; the router-level check normally answers first.

**What to do:** Use an ID exactly as the API returned it, for example from `GET /api/networks` or `GET /api/devices`.

### No network available

```json
{"detail": "No network available. Please specify network_id."}
```

A devices, eeros, or profiles route was called without `network_id`, the server has no preferred network, and the account has no network to fall back on.

**What to do:** Pass `?network_id=YOUR-NETWORK-ID`, or select a network in the dashboard.

### Field rules

Handlers reject input that breaks their own rules with `400` or `422` and a string `detail` that names the field. Examples:

| Route | `detail` |
|---|---|
| `PUT /api/networks/{network_id}/dns` | `At least one of ipv4, ipv6, or caching must be provided`; `At most 2 ipv4 DNS servers are supported (got 3)`; a message saying an entry isn't a valid address |
| `PUT /api/networks/{network_id}/name` | `Network name cannot be empty` |
| `DELETE /api/networks/{network_id}/subnets/{subnet_type}` | `Invalid subnet_type.` |
| `GET /api/metrics/roaming` | `Invalid range` |

The DNS route checks the server lists before it contacts the eero cloud: at most two servers per family, the right IP version for each family, and no zone ID.

**What to do:** Fix the value that `detail` names. Each endpoint's page in the [REST API reference](/reference/api/overview/) lists its rules.

## 401 Unauthorized

The server has no usable eero session. Because the session is shared by every client, a `401` means the whole server is signed out, not only your client.

### Not signed in

```json
{"detail": "Not authenticated. Please log in first."}
```

with the header `WWW-Authenticate: Bearer`. The server holds no eero session: it's a fresh volume, someone signed out, or an earlier request found the session expired. This check doesn't contact the eero cloud.

**Dashboard:** returns to the **Sign in** page.

**What to do:** Sign in. See [Authentication and sessions](/configuration/authentication/#sign-in-flow).

### Session expired

```json
{"detail": "Session expired. Please log in again.", "reason": "expired"}
```

with the header `WWW-Authenticate: Bearer`. The eero cloud rejected the stored session during this request. eero-ui clears the stored session, so every later request returns `Not authenticated. Please log in first.` and `GET /api/auth/status` reports `authenticated: false` with `reason: "expired"`.

**Dashboard:** returns to the **Sign in** page with **Your eero session expired. Sign in again.**

**What to do:** Sign in again; nothing else needs resetting.

:::note
One path returns `Session expired. Please log in again.` without `reason`, without the header, and without clearing the stored session: a devices, eeros, or profiles route called without `network_id` while the server has no preferred network, when the account lookup that picks a network finds the session expired. Treat any `401` as "sign in again".
:::

### Sign-in errors

The sign-in routes need no session and return their own errors:

| Route | Status | `detail` | Meaning |
|---|---|---|---|
| `POST /api/auth/login` | `401` | `Authentication failed. Please check your credentials.` | eero rejected the email address or phone number. |
| `POST /api/auth/verify` | `401` | `Invalid verification code. Please try again.` | eero rejected the code. The dashboard shows **Code not accepted**. |
| Both | `503` | `Network error. Please check your connection.` | The backend couldn't reach the eero cloud. |

Other failures return `200` with `"success": false` and the message `Failed to initiate login. Please try again.` or `Verification failed. Please try again.`

## 402 Payment Required

```json
{"detail": "This feature requires an eero Plus/Secure subscription.", "type": "premium_required"}
```

The feature needs an eero Plus or eero Secure subscription on that network, for example insights, data usage, the content filter, blocked applications, backup internet, or channel utilization.

**Dashboard:** checks the network's entitlements first and shows a locked row, such as **Network insights needs an eero Plus subscription.**, with an **eero Plus** badge, instead of the feature.

**What to do:** Nothing in eero-ui; the subscription is managed in the eero app. `GET /api/networks/{network_id}/entitlements` reports what the network has.

## 403 Forbidden

Four different errors share this status. Tell them apart by `type`.

### csrf

```json
{"detail": "Missing or invalid X-Requested-With header.", "type": "csrf"}
```

A `POST`, `PUT`, `PATCH`, or `DELETE` under `/api/` arrived without the header `X-Requested-With: eero-ui`. This check runs first, before routing, so it also answers for paths that don't exist.

**Dashboard:** never; it sends the header on every request.

**What to do:** Add the header to every write from a script:

```bash
curl -X POST http://localhost:8000/api/eeros/YOUR-EERO-ID/reboot \
  -H 'X-Requested-With: eero-ui'
```

If you run a reverse proxy, make sure it passes the header through. See [CSRF protection](/reference/security/#csrf-protection).

### experimental_disabled

```json
{
  "detail": "This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.",
  "type": "experimental_disabled"
}
```

The route is a write that isn't verified end to end, and `EERO_DASHBOARD_EXPERIMENTAL_WRITES` isn't `true`. The gate is checked before the session, so you get this even when the server is signed out.

**Dashboard:** shows these controls disabled with **Disabled by operator**, or a note instead of a group of controls. A few profile controls stay enabled and show this error when used; the dashboard then restores the previous value.

**What to do:** Set `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` and restart the container, if you accept writes that aren't verified. Only the exact string `true` turns it on. See [Write gates](/configuration/write-gates/).

### account_identity_disabled

```json
{
  "detail": "This write is disabled. Set EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true to enable it.",
  "type": "account_identity_disabled"
}
```

A change of the account email address or phone number, or its verification, with the experimental flag on but `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES` off. With both flags off, these routes return `experimental_disabled` instead.

**Dashboard:** the **Account** page shows a note that names `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES`.

**What to do:** Set both flags to `true` for as long as you need the change. See [Account](/guides/account/).

### Access denied

```json
{"detail": "Your eero account does not permit this action."}
```

No `type`. The server is signed in, but the eero cloud refused the action for this account, for example because the account isn't an admin of that network.

**What to do:** Sign in with an account that owns or administers the network, or make the change in the eero app.

## 404 Not Found

| `detail` | Meaning |
|---|---|
| `<Resource> not found.` | The eero cloud doesn't have the resource. The first word names the resource type when the eero cloud reports it, for example `Network not found.`; otherwise it reads `Resource not found.` |
| `Network not found` | `GET /api/metrics/roaming` was given a `network_id` that isn't on the account. |
| `Schedule not found.` | A profile schedule route couldn't find the schedule. |
| `Not Found` | No route handles a `GET` to the path, for example an unknown `/api/...` path or `/metrics`, which was removed in 6.0. |

**What to do:** Re-read the list the ID came from; the resource may have been removed. For `/metrics`, see [Metrics reference](/reference/metrics/).

## 405 Method Not Allowed

```json
{"detail": "Method Not Allowed"}
```

The path exists, but not with this method. When the server also serves the dashboard, as the Docker image does, a non-`GET` request to an unknown path, such as `POST /api/nope` or `POST /metrics`, also returns `405` instead of `404`. **What to do:** Check the path and the method on the endpoint's reference page.

## 409 Conflict

The request is valid, but the current state doesn't allow it.

### feature_unavailable

```json
{
  "detail": "This feature is not available on this network right now.",
  "type": "feature_unavailable",
  "error_code": "..."
}
```

The eero cloud reports that the network can't use the feature at the moment. `error_code` is the eero cloud's own code; it varies, and the dashboard doesn't show it.

**Dashboard:** some cards show an empty state instead, such as **Network scan is not available on this network right now**.

**What to do:** Nothing; try again later or check the feature in the eero app.

### Handler guards

| `type` | `detail` | Meaning and what to do |
|---|---|---|
| `speedtest_in_progress` | `A speed test was started less than 90 seconds ago.` | A speed test for this network started less than 90 seconds ago. `POST /api/networks/{network_id}/speedtest` returns `202` at once; read the result from `GET /api/networks/{network_id}/speedtests` instead of starting another. |
| `update_in_progress` | `An update was already applied for this network recently.` | eero-ui applied a firmware update for this network in the last 30 minutes. Wait. |
| `update_in_progress` | `An update is already in progress for this network.` | The eero cloud reports an update in progress. Wait. |
| `no_update_available` | `No update is pending.` | There is no firmware update to apply. |
| `subnet_protected` | `The main subnet cannot be deleted.` | The main subnet can't be deleted. |
| `dns_policies_disabled` | `DNS policies are not enabled on this network, so content filters cannot be changed.` | Per-profile content categories need the network's DNS policies on. |

The speed test guard and the firmware update cooldown are held in memory, so they reset when the backend restarts.

## 422 Unprocessable Content

Three shapes share this status.

### FastAPI request validation

```json
{
  "detail": [
    {"type": "missing", "loc": ["query", "start"], "msg": "Field required", "input": null}
  ]
}
```

A parameter or body field is missing, has the wrong type, or is out of range, for example `limit` outside 1 to 50 on `GET /api/networks/{network_id}/speedtests`, or `brightness` outside 0 to 100 on the eero status light. `loc` names the field.

**Dashboard:** joins the `msg` values into one message.

### eero cloud validation

```json
{"detail": {"field": "...", "message": "..."}}
```

The eero cloud rejected a value. `message` is eero-api's message; `field` names the field when eero-api knows it.

**Dashboard:** shows `message`, next to the field when it can.

### Handler rules

A handler refuses a request that would do harm or break a rule, with a string `detail`:

| Route | Body | Meaning |
|---|---|---|
| `POST /api/eeros/{eero_id}/ports/{port_number}/action` | `{"detail": "Refusing to disable data/power/the port on the gateway's WAN/uplink port - this would disconnect the whole network.", "type": "port_protected"}` | The action would cut off the whole network. Choose another port or eero. |
| `POST /api/devices/{device_id}/block`, `.../unblock` | `{"detail": "Device has no known MAC address."}` | Blocking needs the device's MAC address; the record has none, which usually means a stale entry. |
| `PUT /api/devices/{device_id}/type` | `{"detail": "device_type must match ^[a-z0-9_]{1,40}$."}` | Use a lowercase type name. |
| `PUT /api/networks/{network_id}/guest/password` | `{"detail": "Guest password must be 8-63 characters."}` or `...must be printable ASCII.` | Fix the password. |
| `GET /api/metrics/roaming` | `{"detail": "Too many device series in this range; narrow the range or filter a device"}` | More than 2,000 device series match. Use a shorter `range` or pass `device_id`. |

Other field rules are listed on each endpoint's reference page.

## 429 Too Many Requests

Two different sources return `429`, with different bodies.

| Source | Body | Headers | Meaning |
|---|---|---|---|
| eero-ui's own rate limiter | `{"error": "Rate limit exceeded: 2 per 1 minute"}`, with no `detail` | No `Retry-After` | Your client address exceeded an eero-ui limit, such as `5/minute` for sign-in or `2/minute` for settings writes. |
| The eero cloud | `{"detail": "eero rate limit hit. Try again shortly."}` | `Retry-After`: the eero cloud's delay in whole seconds, at least 1, or `60` when it sent none | The eero cloud is rate-limiting the account. |

**Dashboard:** shows **eero rate limit hit. Try again shortly.** for both, so a limit that eero-ui applied looks like an eero limit.

**What to do:**

- Check for `error` versus `detail` to tell the two apart.
- For eero-ui's limit, wait up to a minute. The counters are per client address and reset when the backend restarts. Behind a reverse proxy, all users can share one counter; see [Rate limits behind a proxy](/configuration/reverse-proxy/#rate-limits-behind-a-proxy).
- For the eero cloud's limit, wait for `Retry-After` seconds. Don't retry writes automatically.
- If the eero cloud limits you often, raise `EERO_DASHBOARD_COLLECTION_INTERVAL`; the metrics collector shares the account's quota.

## 500 Internal Server Error

```json
{"detail": "Internal server error"}
```

An unexpected error. The server log has the traceback, under the `[api]` prefix in the container log. Known causes:

- On the metrics history routes, VictoriaMetrics answered with an HTTP error, for example because a `start`, `end`, or `step` value it received is malformed. eero-ui passes these values through unchecked. Fix the parameter.
- `POST /api/networks/{network_id}/set-preferred` returns `500` with `Failed to set preferred network. Please try again.` when eero-api fails to set it.

**What to do:** Check the log. If the cause isn't a parameter of yours, [report it](/project/contributing/#report-a-problem) with the log lines.

## 502 Bad Gateway

```json
{"detail": "eero cloud returned an error."}
```

The eero cloud returned an error that has no more specific mapping. The backend logs the eero error code and status at `ERROR`, and the full response only in debug mode.

**What to do:** Try again later. If it persists for one route, check the log and the eero app.

## 503 Service Unavailable

| `detail` | Meaning | What to do |
|---|---|---|
| `eero cloud unreachable. Try again.` | The backend couldn't reach the eero cloud, or the request timed out. | Check the container's internet access and DNS, then try again. |
| `The eero cloud rejected this client version; update eero-ui.` | The eero cloud refuses the client version that eero-api sends. | Update to a newer eero-ui image, which brings a newer eero-api. See [Update eero-ui](/installation/#update-eero-ui). |
| `Metrics service unavailable` | A metrics route couldn't reach VictoriaMetrics, or got a malformed result. | Check that VictoriaMetrics runs: look for `[victoria]` lines in the log, or check `EERO_DASHBOARD_VICTORIA_METRICS_URL`. See [Troubleshooting](/troubleshooting/#charts-are-empty). |
| `Network error. Please check your connection.` | Sign-in or verification couldn't reach the eero cloud. | Same as the first row. |

## Errors the dashboard creates itself

The dashboard's API client times out a request after 30 seconds and shows **Request timed out**. It retries a failed read up to twice, but never a write: a write that timed out may already have applied, so check the current value before you try again.

## Related pages

- [REST API overview](/reference/api/overview/): error format, order of checks, and rate limit scopes.
- [Troubleshooting](/troubleshooting/): symptoms and fixes.
- [Write gates](/configuration/write-gates/): what each gate covers.
