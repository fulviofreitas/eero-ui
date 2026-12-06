---
title: Internet and WAN API
description: "Change SQM, multi-static IP, secondary WAN access, dynamic DNS, and backup internet, and manage backup Wi-Fi access points: PUT /api/networks/{network_id}/sqm, GET and PUT /multistaticip, PUT /secondary-wan, PUT /ddns, GET and PUT /backup-internet, GET and POST /backup-access-points, PUT /backup-access-points/order, PUT and DELETE /backup-access-points/{ap_id}, POST /backup-access-points/discover, and POST /backup-access-points/check, all under /api/networks/{network_id}."
sidebar:
  label: Internet and WAN
  order: 6
---

These endpoints live under `/api/networks/{network_id}`. Every endpoint needs a session, and `{network_id}` is validated before anything else runs. SQM is not gated; every other write on this page is gated by `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. SQM, multi-static IP, and secondary WAN are settings writes that report `reboot_expected: true`. Backup internet needs an eero Plus subscription (otherwise the eero cloud answers `402`). For the CSRF header, error shapes, and rate limits, see the [REST API overview](/reference/api/overview/).

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `PUT` | [`/api/networks/{network_id}/sqm`](#put-apinetworksnetwork_idsqm) | Turn SQM on or off. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `GET` | [`/api/networks/{network_id}/multistaticip`](#get-apinetworksnetwork_idmultistaticip) | Read the multi-static-IP configuration. | <span class="api-tag api-tag--auth">session required</span> |
| `PUT` | [`/api/networks/{network_id}/multistaticip`](#put-apinetworksnetwork_idmultistaticip) | Set the multi-static-IP configuration. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/secondary-wan`](#put-apinetworksnetwork_idsecondary-wan) | Set secondary-WAN access for many devices. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/ddns`](#put-apinetworksnetwork_idddns) | Turn dynamic DNS on or off. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/networks/{network_id}/backup-internet`](#get-apinetworksnetwork_idbackup-internet) | Read backup-internet status, cellular usage, and events. | <span class="api-tag api-tag--auth">session required</span> |
| `PUT` | [`/api/networks/{network_id}/backup-internet`](#put-apinetworksnetwork_idbackup-internet) | Turn backup internet on or off. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/networks/{network_id}/backup-access-points`](#get-apinetworksnetwork_idbackup-access-points) | List backup Wi-Fi access points. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/networks/{network_id}/backup-access-points`](#post-apinetworksnetwork_idbackup-access-points) | Add a backup Wi-Fi access point. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/backup-access-points/order`](#put-apinetworksnetwork_idbackup-access-pointsorder) | Reorder backup access points. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/backup-access-points/{ap_id}`](#put-apinetworksnetwork_idbackup-access-pointsap_id) | Update a backup access point. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/networks/{network_id}/backup-access-points/{ap_id}`](#delete-apinetworksnetwork_idbackup-access-pointsap_id) | Delete a backup access point. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/networks/{network_id}/backup-access-points/discover`](#post-apinetworksnetwork_idbackup-access-pointsdiscover) | Discover nearby SSIDs for backup. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/networks/{network_id}/backup-access-points/check`](#post-apinetworksnetwork_idbackup-access-pointscheck) | Run a backup-connectivity check. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |

## Reference

### PUT /api/networks/{network_id}/sqm

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Turns SQM (Smart Queue Management) on or off.

The handler reads the current SQM value first and returns `changed: false` without writing on a match. An unreadable current value always writes. SQM is not gated, but it shares the settings-write rate limit.

:::caution[Reported as a possible restart]
No eero restart has been observed after an SQM change, but only on one network, so the response still reports `reboot_expected: true` and eero-ui handles it like the other settings writes.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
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
| `enabled` | boolean | Yes | `true` to turn SQM on. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when the value already matched. |
| `reboot_expected` | boolean | Always `true`. |
| `enabled` | boolean | The resulting value. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "enabled": true
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | FastAPI validation error (missing or non-boolean `enabled`). |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/sqm \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": true}'
```

### GET /api/networks/{network_id}/multistaticip

<span class="api-tag api-tag--auth">session required</span>

Returns the multi-static-IP WAN configuration. When the eero cloud answers "not found", the feature is not configured on this network and the endpoint returns `configured: false` instead of an error.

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
| `configured` | boolean | Whether the network has a multi-static-IP configuration. |
| `config` | object or null | The configuration as the eero cloud returns it. |

```json
{
  "configured": false,
  "config": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including when the feature is not configured. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` `403` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/multistaticip
```

### PUT /api/networks/{network_id}/multistaticip

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Sets the network's multi-static-IP configuration.

The handler validates the nested settings, then reads the current configuration (a "not found" answer counts as no configuration). When every supplied field already matches, it returns `changed: false` without writing.

:::caution[May restart the mesh]
eero-ui treats this as a settings write. The response reports `reboot_expected: true`.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `2/minute` per client IP, scope `settings_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |

**Query parameters:** None.

**Request body:** unknown fields are rejected with `422`, at every level.

| Field | Type | Required | Description |
|---|---|---|---|
| `enabled` | boolean | Yes | Multi-static IP on or off. |
| `type` | string or null | No | Only `P` is accepted. |
| `multistaticip_settings` | object or null | No | `router_ip`, `subnet_ip`, `subnet_mask` (all IPv4 strings, all required). `subnet_ip`/`subnet_mask` must form a valid IPv4 network that contains `router_ip`. |
| `multistaticip_settings_nat_portfwd` | object or null | No | `subnet_ip_start`, `subnet_ip_end` (IPv4 strings, both required, start not greater than end). |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when nothing was written. |
| `reboot_expected` | boolean | Always `true`. |
| `config` | object or null | The configuration returned by the eero cloud, with sensitive keys removed. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "config": {
    "enabled": true,
    "type": "P",
    "multistaticip_settings": {
      "router_ip": "192.0.2.1",
      "subnet_ip": "192.0.2.0",
      "subnet_mask": "255.255.255.248"
    }
  }
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `<field> must be a valid IPv4 address.`; `subnet_ip/subnet_mask must form a valid IPv4 network.`; `router_ip must fall within subnet_ip/subnet_mask.`; `subnet_ip_start must be less than or equal to subnet_ip_end.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/multistaticip \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": true, "type": "P", "multistaticip_settings": {"router_ip": "192.0.2.1", "subnet_ip": "192.0.2.0", "subnet_mask": "255.255.255.248"}}'
```

### PUT /api/networks/{network_id}/secondary-wan

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Allows or denies secondary-WAN access for up to 100 devices in one request. There is no read for this bulk form, so every call writes. To change one device and get a no-op check, use [`PUT /api/devices/{device_id}/secondary-wan-access`](/reference/api/devices/#put-apidevicesdevice_idsecondary-wan-access).

:::caution[May restart the mesh]
eero-ui treats this as a settings write. The response reports `reboot_expected: true`.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `2/minute` per client IP, scope `settings_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |

**Query parameters:** None.

**Request body:** unknown fields are rejected with `422`.

| Field | Type | Required | Description |
|---|---|---|---|
| `devices` | array | Yes | 1 to 100 entries. Each has `mac` (lowercase, colon-separated) and `secondary_wan_deny_access` (boolean), both required. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | Always `true`. |
| `reboot_expected` | boolean | Always `true`. |
| `config` | object or null | The eero cloud's response, with sensitive keys removed. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "config": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `devices must be a non-empty list of at most 100 entries.`; `Each device entry must carry a valid MAC address.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/secondary-wan \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"devices": [{"mac": "00:00:5e:00:53:01", "secondary_wan_deny_access": true}]}'
```

### PUT /api/networks/{network_id}/ddns

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Turns dynamic DNS on or off.

The handler reads the network record's `ddns.enabled` value (a missing value counts as off) and returns `changed: false` without writing on a match. After a write it reads the `ddns` object back. The write is never retried on failure.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` (shared with the other routes in that scope) |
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
| `enabled` | boolean | Yes | `true` to turn dynamic DNS on. Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when the value already matched. |
| `ddns` | any | The network record's `ddns` object. |

```json
{
  "success": true,
  "changed": true,
  "ddns": {"enabled": true}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | FastAPI validation error (missing or non-boolean `enabled`). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/ddns \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": true}'
```

### GET /api/networks/{network_id}/backup-internet

<span class="api-tag api-tag--auth">session required</span>

Returns backup-internet (cellular failover) status, cellular usage, and cellular events.

Each of the three sources is read independently. A source that fails with an ordinary eero cloud error (including `402` on networks without eero Plus) leaves its field `null`; an expired session, an eero cloud rate limit, or a rejected client version still fails the whole request. `cellular_usage` and `cellular_events` are the eero cloud's own shapes, with sensitive keys removed.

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
| `enabled` | boolean or null | Whether backup internet is on; `null` when unknown. |
| `cellular_usage` | object or null | Cellular data usage, passed through. |
| `cellular_events` | array or null | Cellular failover events, passed through. |

```json
{
  "enabled": false,
  "cellular_usage": null,
  "cellular_events": []
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, even when some sources failed. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `429` | `eero rate limit hit. Try again shortly.` with a `Retry-After` header. |
| `503` | `The eero cloud rejected this client version; update eero-ui.` |

**Example**

```bash
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/backup-internet
```

### PUT /api/networks/{network_id}/backup-internet

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Turns backup internet (cellular failover) on or off.

The handler reads the current state first and returns `changed: false` without writing on a match. After a write it reads the state back. The write is never retried on failure.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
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
| `enabled` | boolean | Yes | `true` to turn backup internet on. Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when the value already matched. |
| `enabled` | boolean or null | Value read back; `null` when the read-back does not report it. |

```json
{
  "success": true,
  "changed": true,
  "enabled": true
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | FastAPI validation error (missing or non-boolean `enabled`). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/backup-internet \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": true}'
```

### GET /api/networks/{network_id}/backup-access-points

<span class="api-tag api-tag--auth">session required</span>

Lists the backup Wi-Fi access points configured for the network. Fields are allowlisted: an access point's password is never returned. `id` is taken from the entry's resource URL.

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
| `access_points` | array | Each with `id` (string or null), `ssid` (string or null), `uuid` (string or null), `priority` (integer or null), `enabled` (boolean or null), `status` (string or null), `connectivity` (any, sensitive keys removed). |

```json
{
  "access_points": [
    {
      "id": "111",
      "ssid": "Neighbor Wi-Fi",
      "uuid": null,
      "priority": 1,
      "enabled": true,
      "status": null,
      "connectivity": null
    }
  ]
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
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/backup-access-points
```

### POST /api/networks/{network_id}/backup-access-points

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Adds a backup Wi-Fi access point. The password is accepted but never returned. The write is never retried on failure.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
| **CSRF header** | Required |
| **Success status** | `201 Created` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |

**Query parameters:** None.

**Request body:** unknown fields are ignored.

| Field | Type | Required | Description |
|---|---|---|---|
| `ssid` | string | Yes | Not empty, at most 32 bytes, no control characters. |
| `password` | string | Yes | 8 to 63 printable ASCII characters. |
| `uuid` | string or null | No | Passed to the eero cloud. |

**Response:** the created access point, in the shape of one [`GET .../backup-access-points`](#get-apinetworksnetwork_idbackup-access-points) entry.

```json
{
  "id": "111",
  "ssid": "Neighbor Wi-Fi",
  "uuid": null,
  "priority": 1,
  "enabled": true,
  "status": null,
  "connectivity": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `201` | Created. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `ssid is invalid.`; `password must be 8-63 printable ASCII characters.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/backup-access-points \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"ssid": "Neighbor Wi-Fi", "password": "example-backup-pass"}'
```

### PUT /api/networks/{network_id}/backup-access-points/order

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Sets the order in which backup access points are tried. This route is matched before [`PUT .../backup-access-points/{ap_id}`](#put-apinetworksnetwork_idbackup-access-pointsap_id), so `order` is never treated as an access point ID. The write is never retried on failure.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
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
| `order` | array of strings | Yes | Access point IDs in the new order; at most 100, each a valid identifier. Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |

```json
{"success": true}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `order must have at most 100 entries.`; `order entries must be valid identifiers.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/backup-access-points/order \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"order": ["222", "111"]}'
```

### PUT /api/networks/{network_id}/backup-access-points/{ap_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Updates a backup access point's SSID, password, or enabled state. The password is never returned. The write is never retried on failure.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |
| `ap_id` | string | Access point ID from [`GET .../backup-access-points`](#get-apinetworksnetwork_idbackup-access-points). |

**Query parameters:** None.

**Request body:** all fields optional; unknown fields are ignored.

| Field | Type | Required | Description |
|---|---|---|---|
| `ssid` | string or null | No | Not empty, at most 32 bytes, no control characters. |
| `password` | string or null | No | 8 to 63 printable ASCII characters. |
| `enabled` | boolean or null | No | On or off. |

**Response:** the updated access point, in the shape of one [`GET .../backup-access-points`](#get-apinetworksnetwork_idbackup-access-points) entry.

```json
{
  "id": "111",
  "ssid": "Neighbor Wi-Fi",
  "uuid": null,
  "priority": 1,
  "enabled": false,
  "status": null,
  "connectivity": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `ssid is invalid.`; `password must be 8-63 printable ASCII characters.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/backup-access-points/111 \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": false}'
```

### DELETE /api/networks/{network_id}/backup-access-points/{ap_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Deletes a backup access point. The write is never retried on failure.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |
| `ap_id` | string | Access point ID. |

**Query parameters:** None.

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |

```json
{"success": true}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/backup-access-points/111 \
  -H 'X-Requested-With: eero-ui'
```

### POST /api/networks/{network_id}/backup-access-points/discover

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Starts a scan for nearby SSIDs that could serve as backup access points, then reads the discovery result and returns it. Entries are allowlisted and have sensitive keys removed; their upstream shape is not documented. The call is never retried on failure.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
| **CSRF header** | Required |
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
| `ssids` | array | Each with `ssid` (string or null), `uuid` (string or null), `status` (string or null), `connectivity` (any), `signal` (any), `timestamp` (string or null). |

```json
{
  "ssids": [
    {
      "ssid": "Neighbor Wi-Fi",
      "uuid": null,
      "status": null,
      "connectivity": null,
      "signal": -60,
      "timestamp": null
    }
  ]
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/backup-access-points/discover \
  -H 'X-Requested-With: eero-ui'
```

### POST /api/networks/{network_id}/backup-access-points/check

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Runs a backup-connectivity check and returns its result, allowlisted to the same fields as one discovery entry. The call is never retried on failure.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
| **CSRF header** | Required |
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
| `ssid` | string or null | SSID checked. |
| `uuid` | string or null | UUID. |
| `status` | string or null | Status. |
| `connectivity` | any | Connectivity result. |
| `signal` | any | Signal. |
| `timestamp` | string or null | Time of the check. |

```json
{
  "ssid": "Neighbor Wi-Fi",
  "uuid": null,
  "status": null,
  "connectivity": null,
  "signal": null,
  "timestamp": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/backup-access-points/check \
  -H 'X-Requested-With: eero-ui'
```
