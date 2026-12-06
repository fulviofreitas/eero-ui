---
title: Devices API
description: "List the devices on a network, read one device, block or unblock it, set its nickname or type, change its secondary-WAN access, and read its insights: GET /api/devices, GET /api/devices/{device_id}, POST /api/devices/{device_id}/block, POST /api/devices/{device_id}/unblock, PUT /api/devices/{device_id}/nickname, PUT /api/devices/{device_id}/type, PUT /api/devices/{device_id}/secondary-wan-access, and GET /api/devices/{device_id}/insights."
sidebar:
  label: Devices
  order: 10
---

These endpoints live under `/api/devices`. Every endpoint needs a session, and `{device_id}` is validated before anything else runs. Blocking, unblocking, the nickname, and the device type are always available; secondary-WAN access is gated by `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. For the CSRF header, error shapes, and rate limits, see the [REST API overview](/reference/api/overview/).

## Choosing the network

Device paths do not contain a network ID. Every endpoint on this page accepts an optional `network_id` query parameter and resolves the network in this order:

1. The `network_id` query parameter, when given (validated; a malformed value returns `400` `Invalid network_id.`).
2. The preferred network, set with [`POST /api/networks/{network_id}/set-preferred`](/reference/api/networks/#post-apinetworksnetwork_idset-preferred).
3. The first network on the account.

If none of these yields a network, the endpoint returns `400` `No network available. Please specify network_id.` If the eero cloud rejects the session while the server looks up the first network, the endpoint returns `401` `Session expired. Please log in again.` without a `reason` field.

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | [`/api/devices`](#get-apidevices) | List devices on the network. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/devices/{device_id}`](#get-apidevicesdevice_id) | Read one device. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/devices/{device_id}/block`](#post-apidevicesdevice_idblock) | Block a device from the network. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `POST` | [`/api/devices/{device_id}/unblock`](#post-apidevicesdevice_idunblock) | Unblock a device. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `PUT` | [`/api/devices/{device_id}/nickname`](#put-apidevicesdevice_idnickname) | Set a device's nickname. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `PUT` | [`/api/devices/{device_id}/type`](#put-apidevicesdevice_idtype) | Set a device's type. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `PUT` | [`/api/devices/{device_id}/secondary-wan-access`](#put-apidevicesdevice_idsecondary-wan-access) | Allow or deny a device's secondary-WAN access. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/devices/{device_id}/insights`](#get-apidevicesdevice_idinsights) | Read a device's insights time series. | <span class="api-tag api-tag--auth">session required</span> |

## Reference

### GET /api/devices

<span class="api-tag api-tag--auth">session required</span>

Lists the devices on the network, with optional filters.

Each device is normalized. A device that fails to normalize is skipped (and logged) instead of failing the whole list.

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
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network to list. |
| `refresh` | boolean | No | `false` | Bypass the eero-api read cache. |
| `connected_only` | boolean | No | `false` | Return only connected devices. |
| `profile_id` | string | No | none | Return only devices in this profile. Validated like a path ID. |
| `device_ids` | string | No | none | Comma-separated list. A device matches when its `id` is in the list, or its MAC address (lowercase, colons removed) is. |

**Request body:** None.

**Response:** an array of device summaries.

| Field | Type | Description |
|---|---|---|
| `id` | string or null | Device ID. |
| `url` | string or null | Device resource URL in the eero cloud. |
| `mac` | string or null | MAC address. |
| `ip` | string or null | IP address. |
| `nickname` | string or null | Nickname set by you. |
| `hostname` | string or null | Hostname reported by the device. |
| `display_name` | string or null | Name to show. |
| `manufacturer` | string or null | Manufacturer. |
| `model_name` | string or null | Model name. |
| `device_type` | string or null | Device type. |
| `connected` | boolean | Whether the device is connected. |
| `wireless` | boolean | Whether the device is on Wi-Fi. |
| `blocked` | boolean | Whether the device is blocked. |
| `paused` | boolean | Whether the device is paused. |
| `is_guest` | boolean | Whether the device is on the guest network. |
| `connection_type` | string or null | `wired`, `wireless`, or `unknown`. |
| `signal_strength` | integer or null | Signal strength in dBm. |
| `frequency` | string or null | Wi-Fi band derived from the channel frequency: `2.4GHz`, `5GHz`, or `6GHz`. |
| `connected_to_eero` | string or null | Location of the eero the device is connected to. |
| `last_active` | string or null | Last time the device was active (ISO 8601). |
| `profile_id` | string or null | Profile ID. |
| `profile_name` | string or null | Profile name. |

```json
[
  {
    "id": "YOUR-DEVICE-ID",
    "url": null,
    "mac": "00:00:5e:00:53:01",
    "ip": "192.0.2.10",
    "nickname": "Laptop",
    "hostname": null,
    "display_name": "Laptop",
    "manufacturer": null,
    "model_name": null,
    "device_type": "computer",
    "connected": true,
    "wireless": true,
    "blocked": false,
    "paused": false,
    "is_guest": false,
    "connection_type": "wireless",
    "signal_strength": -52,
    "frequency": "5GHz",
    "connected_to_eero": "Living Room",
    "last_active": "2026-01-01T12:00:00+00:00",
    "profile_id": null,
    "profile_name": null
  }
]
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `Invalid profile_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` (with or without `reason: expired`, see [Choosing the network](#choosing-the-network)). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/devices?network_id=YOUR-NETWORK-ID&connected_only=true'
```

### GET /api/devices/{device_id}

<span class="api-tag api-tag--auth">session required</span>

Returns full details for one device. `network_id` in the response is the network the server resolved for this request.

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
| `device_id` | string | Device ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the device is on. |
| `refresh` | boolean | No | `false` | Bypass the eero-api read cache. |

**Request body:** None.

**Response:** every field of the summary in [`GET /api/devices`](#get-apidevices), plus:

| Field | Type | Description |
|---|---|---|
| `ips` | array of strings | Every IP address of the device. |
| `ipv4` | string or null | IPv4 address. |
| `is_private` | boolean | The eero cloud's `is_private` flag; `false` when absent. |
| `signal_bars` | integer or null | Connection score in bars (the eero cloud's `score_bars`). |
| `frequency_mhz` | integer or null | Channel frequency in MHz. |
| `channel` | integer or null | Wi-Fi channel. |
| `ssid` | string or null | Network name the device joined. |
| `rx_bitrate` | string or null | Receive bit rate, for example `866.7 MBit/s`. |
| `tx_bitrate` | string or null | Transmit bit rate. |
| `connected_to_eero_id` | string or null | ID of the eero the device is connected to. |
| `connected_to_eero_model` | string or null | Model of that eero. |
| `first_active` | string or null | First time the device was seen (ISO 8601). |
| `network_id` | string or null | Network ID used for this request. |
| `subnet_kind` | string or null | The eero cloud's `subnet_kind` value. |
| `auth` | string or null | The eero cloud's `auth` value. |

```json
{
  "id": "YOUR-DEVICE-ID",
  "url": null,
  "mac": "00:00:5e:00:53:01",
  "ip": "192.0.2.10",
  "ips": ["192.0.2.10", "2001:db8::10"],
  "ipv4": "192.0.2.10",
  "nickname": "Laptop",
  "hostname": null,
  "display_name": "Laptop",
  "manufacturer": null,
  "model_name": null,
  "device_type": "computer",
  "connected": true,
  "wireless": true,
  "connection_type": "wireless",
  "blocked": false,
  "paused": false,
  "is_guest": false,
  "is_private": false,
  "signal_strength": -52,
  "signal_bars": 4,
  "frequency": "5GHz",
  "frequency_mhz": 5180,
  "channel": 36,
  "ssid": "Home",
  "rx_bitrate": null,
  "tx_bitrate": null,
  "connected_to_eero": "Living Room",
  "connected_to_eero_id": "YOUR-EERO-ID",
  "connected_to_eero_model": null,
  "profile_id": null,
  "profile_name": null,
  "last_active": "2026-01-01T12:00:00+00:00",
  "first_active": "2025-06-01T08:00:00+00:00",
  "network_id": "YOUR-NETWORK-ID",
  "subnet_kind": null,
  "auth": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid device_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/devices/YOUR-DEVICE-ID?network_id=YOUR-NETWORK-ID'
```

### POST /api/devices/{device_id}/block

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Blocks a device from the network. The handler first reads the device to find its MAC address, then blocks that MAC. Blocking has been verified on a live network; no mesh restart was observed.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `10/minute` per client IP, scope `device_writes` (shared with [unblock](#post-apidevicesdevice_idunblock)) |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `device_id` | string | Device ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the device is on. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `device_id` | string | The device ID from the path. |
| `action` | string | `block`. |
| `message` | string or null | `Device blocked successfully.` or `Failed to block device.` |

```json
{
  "success": true,
  "device_id": "YOUR-DEVICE-ID",
  "action": "block",
  "message": "Device blocked successfully."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid device_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | `Device has no known MAC address.` |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/devices/YOUR-DEVICE-ID/block?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui'
```

### POST /api/devices/{device_id}/unblock

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Unblocks a device. Like block, the handler first resolves the device's MAC address.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `10/minute` per client IP, scope `device_writes` (shared with [block](#post-apidevicesdevice_idblock)) |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `device_id` | string | Device ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the device is on. |

**Request body:** None.

**Response:** same fields as [block](#post-apidevicesdevice_idblock), with `action` `unblock` and `message` `Device unblocked successfully.` or `Failed to unblock device.`

```json
{
  "success": true,
  "device_id": "YOUR-DEVICE-ID",
  "action": "unblock",
  "message": "Device unblocked successfully."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid device_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | `Device has no known MAC address.` |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/devices/YOUR-DEVICE-ID/unblock?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui'
```

### PUT /api/devices/{device_id}/nickname

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Sets a device's nickname. Surrounding whitespace is stripped before the checks. This endpoint has no rate limit.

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
| `device_id` | string | Device ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the device is on. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `nickname` | string | Yes | 1 to 64 characters after stripping whitespace, no control or format characters. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `device_id` | string | The device ID from the path. |
| `action` | string | `nickname`. |
| `message` | string or null | `Nickname set to '<nickname>'.` or `Failed to set nickname.` |

```json
{
  "success": true,
  "device_id": "YOUR-DEVICE-ID",
  "action": "nickname",
  "message": "Nickname set to 'Laptop'."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid device_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | `Nickname cannot be empty.`; `Nickname must be 64 characters or fewer.`; `Nickname is invalid.`; or a FastAPI validation error. |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/devices/YOUR-DEVICE-ID/nickname?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"nickname": "Laptop"}'
```

### PUT /api/devices/{device_id}/type

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Sets a device's type. There is no fixed list of types: the value, after stripping whitespace, must match `^[a-z0-9_]{1,40}$`.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `10/minute` per client IP, scope `device_type` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `device_id` | string | Device ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the device is on. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `device_type` | string | Yes | Lowercase letters, digits, and underscores; 1 to 40 characters. Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `device_id` | string | The device ID from the path. |
| `action` | string | `device_type`. |
| `message` | string or null | `Device type set to '<type>'.` or `Failed to set device type.` |

```json
{
  "success": true,
  "device_id": "YOUR-DEVICE-ID",
  "action": "device_type",
  "message": "Device type set to 'computer'."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid device_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | `device_type must match ^[a-z0-9_]{1,40}$.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/devices/YOUR-DEVICE-ID/type?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"device_type": "computer"}'
```

### PUT /api/devices/{device_id}/secondary-wan-access

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Allows or denies one device's access to the secondary WAN.

The handler resolves the device's MAC address, then reads the device record's `secondary_wan_deny_access` value. When that value is present and already matches, it returns `changed: false` without writing; when it is absent, every call writes. To change many devices at once, use [`PUT /api/networks/{network_id}/secondary-wan`](/reference/api/internet-and-wan/#put-apinetworksnetwork_idsecondary-wan).

:::caution[May restart the mesh]
eero-ui treats this as a settings write. The response reports `reboot_expected: true`.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `2/minute` per client IP, scope `settings_writes` (shared with every network settings write) |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `device_id` | string | Device ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the device is on. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `deny` | boolean | Yes | `true` to deny secondary-WAN access, `false` to allow it. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when the value already matched. |
| `reboot_expected` | boolean | Always `true`. |
| `deny` | boolean | The requested value. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "deny": true
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid device_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `Device has no known MAC address.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/devices/YOUR-DEVICE-ID/secondary-wan-access?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"deny": true}'
```

### GET /api/devices/{device_id}/insights

<span class="api-tag api-tag--auth">session required</span>

Returns one device's insights time series. Needs an eero Plus or Secure subscription. The parameters follow the same rules as the network insights endpoint; see [time windows](/reference/api/insights-and-usage/#time-windows).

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
| `device_id` | string | Device ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `start` | string | Yes | none | ISO 8601 window start. |
| `end` | string | Yes | none | ISO 8601 window end; at most 31 days after `start`. |
| `insight_type` | string | Yes | none | `adblock`, `blocked`, or `inspected`. |
| `cadence` | string | No | `daily` | `daily` or `hourly`. |
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the device is on. |

**Request body:** None.

**Response:** `series`, in the shape of [`GET /api/networks/{network_id}/insights`](/reference/api/insights-and-usage/#get-apinetworksnetwork_idinsights).

```json
{
  "series": [
    {
      "insight_type": "blocked",
      "sum": 1.0,
      "values": [{"time": "2026-01-01T00:00:00Z", "value": 1.0}]
    }
  ]
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid device_id.`; `Invalid network_id.`; `No network available. Please specify network_id.`; `start and end must be ISO-8601 timestamps.`; `end must be after start.`; `Range may not exceed 31 days.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `422` | `insight_type must be one of ['adblock', 'blocked', 'inspected'].`; `cadence must be one of ['daily', 'hourly'].`; or a FastAPI validation error for a missing parameter. |
| `500` | `Internal server error` when one timestamp has a UTC offset and the other does not. |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/devices/YOUR-DEVICE-ID/insights?start=2026-01-01T00:00:00Z&end=2026-01-08T00:00:00Z&insight_type=blocked'
```
