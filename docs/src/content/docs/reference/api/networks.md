---
title: Networks API
description: "List the networks on the signed-in eero account, read one network's details and entitlements, select the preferred network, rename a network, start a speed test, and read speed-test history: GET /api/networks, GET /api/networks/{network_id}, GET /api/networks/{network_id}/entitlements, PUT /api/networks/{network_id}/name, POST /api/networks/{network_id}/set-preferred, POST /api/networks/{network_id}/speedtest, and GET /api/networks/{network_id}/speedtests."
sidebar:
  label: Networks
  order: 2
---

These endpoints live under `/api/networks`. Every endpoint needs a session (the server must be signed in to an eero account), and every `{network_id}` path parameter is validated before anything else runs. Renaming a network is gated by `EERO_DASHBOARD_EXPERIMENTAL_WRITES`; selecting the preferred network and starting a speed test are always available. For the CSRF header, error shapes, and rate limits shared by all endpoints, see the [REST API overview](/reference/api/overview/).

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | [`/api/networks`](#get-apinetworks) | List every network on the account. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}`](#get-apinetworksnetwork_id) | Read one network's details. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/entitlements`](#get-apinetworksnetwork_identitlements) | Read premium status, features, and the experimental-writes flag. | <span class="api-tag api-tag--auth">session required</span> |
| `PUT` | [`/api/networks/{network_id}/name`](#put-apinetworksnetwork_idname) | Rename a network. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/networks/{network_id}/set-preferred`](#post-apinetworksnetwork_idset-preferred) | Select the network used when a request names none. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `POST` | [`/api/networks/{network_id}/speedtest`](#post-apinetworksnetwork_idspeedtest) | Start a speed test. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `GET` | [`/api/networks/{network_id}/speedtests`](#get-apinetworksnetwork_idspeedtests) | Read past speed-test results. | <span class="api-tag api-tag--auth">session required</span> |

## Reference

### GET /api/networks

<span class="api-tag api-tag--auth">session required</span>

Lists every network the signed-in account can see, in the order the eero cloud returns them.

Each entry is normalized: a missing `name` becomes an empty string and a missing `status` becomes `unknown`.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | None |
| **CSRF header** | Not required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `refresh` | boolean | No | `false` | Bypass the eero-api read cache. |

**Request body:** None.

**Response:** an array of network summaries.

| Field | Type | Description |
|---|---|---|
| `id` | string | Network ID. |
| `name` | string | Network name. |
| `status` | string | Normalized status: `online`, `offline`, `warning`, `unknown`, or another value passed through in lowercase. |
| `guest_network_enabled` | boolean | Whether the guest network is on. |
| `public_ip` | string or null | Public IP address. |
| `isp_name` | string or null | Internet provider name. |

```json
[
  {
    "id": "YOUR-NETWORK-ID",
    "name": "Home",
    "status": "online",
    "guest_network_enabled": false,
    "public_ip": "192.0.2.10",
    "isp_name": "Example ISP"
  }
]
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`, `Invalid eero_id.`, `Invalid profile_id.`, or `Invalid device_id.` if one of those names is sent as a query parameter with a malformed value. See [path-ID validation](/reference/api/overview/#path-id-validation). |
| `401` | `Not authenticated. Please log in first.` when the server has no session; `Session expired. Please log in again.` (with `reason: expired`) when the eero cloud rejects the stored session. |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud, mapped by the global handlers. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl http://localhost:8000/api/networks
```

### GET /api/networks/{network_id}

<span class="api-tag api-tag--auth">session required</span>

Returns detailed information about one network.

The handler reads the network, then the device list and the eero list. `device_count` counts only connected devices, `eero_count` counts every eero, and `gateway` is the location of the gateway eero. `dhcp` is normalized to the shape described below.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | None |
| **CSRF header** | Not required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `refresh` | boolean | No | `false` | Bypass the eero-api read cache for the network read. |

**Request body:** None.

**Response:** every field of the summary in [`GET /api/networks`](#get-apinetworks), plus:

| Field | Type | Description |
|---|---|---|
| `device_count` | integer | Number of connected devices. |
| `eero_count` | integer | Number of eeros. |
| `speed_test` | object or null | Latest speed test embedded in the network record, normalized to `download_mbps`, `upload_mbps`, `latency_ms`, and `timestamp`; `null` when it has neither a download nor an upload value. |
| `health` | object or null | Health object from the eero cloud. |
| `settings` | object or null | Settings object from the eero cloud. |
| `owner` | string or null | Owner name. |
| `display_name` | string or null | Display name. |
| `network_customer_type` | null | Always `null`: the handler does not read this value. |
| `premium_status` | null | Always `null`: the handler does not read this value. Use [`GET /api/networks/{network_id}/entitlements`](#get-apinetworksnetwork_identitlements) instead. |
| `created_at` | string or null | Creation time as the eero cloud reports it. |
| `gateway` | string or null | Location of the gateway eero, or `null` when there is no gateway eero. |
| `wan_type` | string or null | WAN type. |
| `gateway_ip` | string or null | Gateway IP address. |
| `connection_mode` | string or null | Connection mode, for example `NAT` or `BRIDGE`. |
| `backup_internet_enabled`, `power_saving`, `sqm`, `upnp`, `thread`, `band_steering`, `wpa3`, `ipv6_upstream` | boolean | Feature flags. Each defaults to `false`. |
| `dns`, `premium_dns`, `geo_ip`, `updates`, `ddns`, `homekit`, `ip_settings`, `premium_details` | object or null | Objects passed through from the eero cloud. |
| `dhcp` | object or null | Normalized DHCP: `mode`, `starting_address`, `ending_address`, `subnet_mask`, `subnet_ip`, `lease_time_seconds` (defaults to `86400` when the cloud reports none). |
| `amazon_account_linked`, `alexa_skill` | boolean | Integration flags. |
| `last_reboot` | string or null | Last reboot time. |

```json
{
  "id": "YOUR-NETWORK-ID",
  "name": "Home",
  "status": "online",
  "guest_network_enabled": false,
  "public_ip": "192.0.2.10",
  "isp_name": "Example ISP",
  "device_count": 12,
  "eero_count": 3,
  "speed_test": null,
  "health": null,
  "settings": null,
  "owner": null,
  "display_name": "Home",
  "network_customer_type": null,
  "premium_status": null,
  "created_at": "2026-01-01T00:00:00+00:00",
  "gateway": "Living Room",
  "wan_type": null,
  "gateway_ip": "192.0.2.1",
  "connection_mode": "NAT",
  "backup_internet_enabled": false,
  "power_saving": false,
  "sqm": false,
  "upnp": true,
  "thread": false,
  "band_steering": true,
  "wpa3": false,
  "ipv6_upstream": false,
  "dns": null,
  "premium_dns": null,
  "geo_ip": null,
  "updates": null,
  "dhcp": {
    "mode": "automatic",
    "starting_address": null,
    "ending_address": null,
    "subnet_mask": null,
    "subnet_ip": null,
    "lease_time_seconds": 86400
  },
  "ddns": null,
  "homekit": null,
  "ip_settings": null,
  "premium_details": null,
  "amazon_account_linked": false,
  "alexa_skill": false,
  "last_reboot": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID
```

### GET /api/networks/{network_id}/entitlements

<span class="api-tag api-tag--auth">session required</span>

Returns the network's entitled and upsell features, model capabilities, premium status, and the `EERO_DASHBOARD_EXPERIMENTAL_WRITES` flag, so one call tells a client which premium cards and gated controls to enable.

The handler reads five sources independently: entitlement features, upsell features, model capabilities, the account's premium-customer record, and the network's premium status. A source that fails with an ordinary eero cloud error is skipped; an expired session, an eero cloud rate limit, or a rejected client version still fails the whole request. `is_premium` is `true` when any source shows a premium signal, `false` when at least one premium source answered without one, and `null` when no premium source answered. Feature and capability entries are passed through with sensitive keys removed; their shape is the eero cloud's.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | None |
| **CSRF header** | Not required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |

**Query parameters:** None.

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `features` | array | Entitled features, passed through. |
| `upsell_features` | array | Upsell features, passed through. |
| `is_premium` | boolean or null | Derived premium state (see above). |
| `premium_status` | object or null | `active` (boolean or null), `eero_plus` (raw value), `premium_dns` (boolean or null). |
| `premium_tier` | string or null | A tier or plan string, when one was found. |
| `premium_signals` | array of strings | Which sources produced a positive premium signal, for example `premium_status.active`. |
| `capabilities` | array | Model capabilities, passed through. |
| `experimental_writes` | boolean | Value of `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. |

```json
{
  "features": [],
  "upsell_features": [],
  "is_premium": false,
  "premium_status": {
    "active": false,
    "eero_plus": null,
    "premium_dns": null
  },
  "premium_tier": null,
  "premium_signals": [],
  "capabilities": [],
  "experimental_writes": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, even when some sources failed. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `429` | `eero rate limit hit. Try again shortly.` with a `Retry-After` header (eero cloud rate limit). |
| `503` | `The eero cloud rejected this client version; update eero-ui.` |

**Example**

```bash
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/entitlements
```

### PUT /api/networks/{network_id}/name

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Renames a network.

The handler strips surrounding whitespace, rejects an empty or unsafe name, then reads the current name. If the stripped name already matches, it returns `changed: false` without writing.

:::caution[Treated as a mesh restart]
eero-ui treats a rename as a settings write that may restart every eero on the network, like a DNS write. This has not been confirmed.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `2/minute` per client IP, scope `settings_writes` (shared with every other settings write) |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |

**Query parameters:** None.

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | New name. After stripping whitespace: not empty, at most 32 bytes in UTF-8, no control or format characters. Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when the name already matched and nothing was written. |
| `network_id` | string | Network ID. |
| `name` | string | The stripped name. |

```json
{
  "success": true,
  "changed": true,
  "network_id": "YOUR-NETWORK-ID",
  "name": "Home"
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.`; `Network name cannot be empty` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `Network name is invalid.` (too long or has control characters); or a FastAPI validation error for a missing `name`. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/name \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"name": "Home"}'
```

### POST /api/networks/{network_id}/set-preferred

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Selects the preferred network: the network that device, eero, and profile endpoints use when a request does not pass `network_id`.

The selection takes effect in memory at once and is also saved to `preferred-network.json` in the credential-file directory, so it survives a restart. A failure to save the file is logged and does not fail the request. Logging out deletes the file. The handler does not check that the account can see the network.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | None |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID to select. |

**Query parameters:** None.

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Always `true` on `200`. |
| `preferred_network_id` | string | The selected network ID. |

```json
{
  "success": true,
  "preferred_network_id": "YOUR-NETWORK-ID"
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `500` | `Failed to set preferred network. Please try again.` |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/set-preferred \
  -H 'X-Requested-With: eero-ui'
```

### POST /api/networks/{network_id}/speedtest

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Starts a speed test and returns at once with `202 Accepted`; it does not wait for the result.

The eero cloud runs the test on its own schedule. To get the result, poll [`GET /api/networks/{network_id}/speedtests`](#get-apinetworksnetwork_idspeedtests) with `limit=1` and compare the entry's `timestamp` with `started_at`. A per-network guard, kept in memory by the server process, rejects a second start for the same network within 90 seconds. If the start call itself fails, the guard is cleared so you can retry.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `2/minute` per client IP, scope `speedtest` |
| **CSRF header** | Required |
| **Success status** | `202 Accepted` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |

**Query parameters:** None.

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `status` | string | Always `started`. |
| `started_at` | string | Server time the test was started (ISO 8601, UTC). |

```json
{
  "status": "started",
  "started_at": "2026-01-01T12:00:00.000000+00:00"
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `202` | The speed test was started. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `409` | `{"detail": "A speed test was started less than 90 seconds ago.", "type": "speedtest_in_progress"}` |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/speedtest \
  -H 'X-Requested-With: eero-ui'
```

### GET /api/networks/{network_id}/speedtests

<span class="api-tag api-tag--auth">session required</span>

Returns past speed-test results for a network, most recent first.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | None |
| **CSRF header** | Not required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `limit` | integer | No | `10` | Maximum number of results, `1` to `50`. |
| `start_time` | string | No | none | ISO 8601 lower bound. |
| `end_time` | string | No | none | ISO 8601 upper bound. |

**Request body:** None.

**Response:** an array of results.

| Field | Type | Description |
|---|---|---|
| `download_mbps` | number or null | Download speed in Mbps. |
| `upload_mbps` | number or null | Upload speed in Mbps. |
| `latency_ms` | number or null | Latency in milliseconds. |
| `timestamp` | string or null | When the test ran. |

```json
[
  {
    "download_mbps": 940.5,
    "upload_mbps": 35.2,
    "latency_ms": 9.0,
    "timestamp": "2026-01-01T12:00:30Z"
  }
]
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `start_time must be an ISO-8601 timestamp.`; `end_time must be an ISO-8601 timestamp.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `422` | `limit` outside `1` to `50` (FastAPI validation error). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/speedtests?limit=1'
```
