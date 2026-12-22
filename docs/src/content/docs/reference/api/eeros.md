---
title: Eeros API
description: "List the eeros on a network, read one eero, its LED state, and its connections, reboot an eero, control its LED and brightness, set its location label, and run node and port actions: GET /api/eeros, GET /api/eeros/{eero_id}, POST /api/eeros/{eero_id}/reboot, GET and POST /api/eeros/{eero_id}/led, PUT /api/eeros/{eero_id}/led/brightness, PUT /api/eeros/{eero_id}/location, GET /api/eeros/{eero_id}/connections, POST /api/eeros/{eero_id}/node-action, and POST /api/eeros/{eero_id}/ports/{port_number}/action."
sidebar:
  label: Eeros
  order: 11
---

These endpoints live under `/api/eeros`. Every endpoint needs a session, and `{eero_id}` is validated before anything else runs. Reboot, LED on/off, and LED brightness are always available; the location label and the node and port actions are gated by `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. For the CSRF header, error shapes, and rate limits, see the [REST API overview](/reference/api/overview/).

## Choosing the network

Eero paths do not contain a network ID. Every endpoint on this page accepts an optional `network_id` query parameter and falls back to the preferred network, then to the account's first network, exactly as described in [Choosing the network](/reference/api/devices/#choosing-the-network) on the Devices page. The same errors apply: `400` `Invalid network_id.`, `400` `No network available. Please specify network_id.`, and `401` `Session expired. Please log in again.` without a `reason` field.

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | [`/api/eeros`](#get-apieeros) | List the eeros on the network. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/eeros/{eero_id}`](#get-apieeroseero_id) | Read one eero. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/eeros/{eero_id}/reboot`](#post-apieeroseero_idreboot) | Reboot one eero. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `GET` | [`/api/eeros/{eero_id}/led`](#get-apieeroseero_idled) | Read the LED state and brightness. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/eeros/{eero_id}/led`](#post-apieeroseero_idled) | Turn the LED on or off. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `PUT` | [`/api/eeros/{eero_id}/led/brightness`](#put-apieeroseero_idledbrightness) | Set the LED brightness. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `PUT` | [`/api/eeros/{eero_id}/location`](#put-apieeroseero_idlocation) | Set the eero's location label. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/eeros/{eero_id}/connections`](#get-apieeroseero_idconnections) | List the devices and eeros connected to this eero. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/eeros/{eero_id}/node-action`](#post-apieeroseero_idnode-action) | Power-cycle every port, optionally rebooting the eero. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/eeros/{eero_id}/ports/{port_number}/action`](#post-apieeroseero_idportsport_numberaction) | Run an action on one Ethernet port. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |

## Reference

### GET /api/eeros

<span class="api-tag api-tag--auth">session required</span>

Lists the eeros on the network. If one eero's record does not match the expected shape, that entry is reduced to its identifiers with `status` `unknown` instead of failing the whole list.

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

**Request body:** None.

**Response:** an array of eero summaries.

| Field | Type | Description |
|---|---|---|
| `id` | string | Eero ID (falls back to the serial number). |
| `url` | string | Eero resource URL in the eero cloud. |
| `serial` | string | Serial number. |
| `mac_address` | string | MAC address. |
| `model` | string | Model. |
| `status` | string | Status, `unknown` when not reported. |
| `location` | string or null | Location label. |
| `is_gateway` | boolean | Whether this eero is the gateway. |
| `is_primary` | boolean | Whether this eero is the primary node. |
| `connected_clients_count` | integer | Number of connected clients. |
| `firmware_version` | string or null | Firmware version. |
| `ip_address` | string or null | IP address. |
| `mesh_quality_bars` | integer or null | Mesh quality in bars, as eero reports it. eero reports 5 on a wired backhaul too. |
| `led_on` | boolean or null | Whether the LED is on. |
| `wired` | boolean | Whether the eero reports a wired backhaul. `false` when it reports nothing; read `backhaul_type` instead. |
| `backhaul_type` | string | `wired`, `wireless`, or `unknown` when the eero reports neither `wired` nor a connection type. On the gateway, its link to the modem. |
| `backhaul_band` | string or null | Radio band of a wireless backhaul as eero reports it, such as `6GHz`. `null` unless the backhaul is wireless. |
| `upstream_eero_id` | string or null | ID of the eero this one connects through. `null` on the gateway and whenever the parent can't be identified with certainty. |
| `upstream_location` | string or null | Location of that eero. |
| `downstream_eeros` | array | The eeros that connect through this one, each `{id, location}`, sorted by location. |

```json
[
  {
    "id": "YOUR-EERO-ID",
    "url": "",
    "serial": "",
    "mac_address": "00:00:5e:00:53:02",
    "model": "eero Pro 6E",
    "status": "green",
    "location": "Living Room",
    "is_gateway": true,
    "is_primary": true,
    "connected_clients_count": 8,
    "firmware_version": null,
    "ip_address": "192.0.2.2",
    "mesh_quality_bars": 5,
    "led_on": true,
    "wired": true,
    "backhaul_type": "wired",
    "backhaul_band": null,
    "upstream_eero_id": null,
    "upstream_location": null,
    "downstream_eeros": [{ "id": "YOUR-NODE-ID", "location": "Hallway" }]
  }
]
```

This route finds each eero's upstream eero in the eero list it returns, so it makes no extra requests to the eero cloud. A wired eero names the eero on its uplink port, matched by URL and then by location. A wireless eero names its upstream eero, matched by location. A match that is ambiguous or missing gives `null`, never a guess; eeros whose reports form a loop are all left `null`. `downstream_eeros` is the reverse of those links.

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/eeros?network_id=YOUR-NETWORK-ID'
```

### GET /api/eeros/{eero_id}

<span class="api-tag api-tag--auth">session required</span>

Returns full details for one eero.

`uptime` comes from the eero's own uptime value, or is computed from `last_reboot` when that value is missing. Numeric performance fields are coerced to numbers. If the record does not match the expected shape, the response is reduced to the identifiers with `status` `unknown` instead of failing.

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
| `eero_id` | string | Eero ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the eero belongs to. |
| `refresh` | boolean | No | `false` | Bypass the eero-api read cache. |

**Request body:** None.

**Response:** the summary fields `id`, `url`, `serial`, `mac_address`, `model`, `status`, `location`, `is_gateway`, `is_primary`, `wired`, `mesh_quality_bars`, `ip_address`, `connected_clients_count`, `firmware_version`, `led_on`, `backhaul_type`, `backhaul_band`, `upstream_eero_id`, `upstream_location`, and `downstream_eeros` (see [`GET /api/eeros`](#get-apieeros)), plus the fields below. The upstream and downstream eeros come from the network's eero list (served from the eero-api cache when it is fresh); if that read fails, they are `null` and empty and the rest of the response is unaffected.

| Field | Type | Description |
|---|---|---|
| `model_number` | string or null | Model number. |
| `state` | string or null | State. |
| `connection_type` | string or null | Backhaul connection type. |
| `using_wan` | boolean or null | Whether the eero uses the WAN. |
| `connected_wired_clients_count` | integer or null | Wired clients. |
| `connected_wireless_clients_count` | integer or null | Wireless clients. |
| `os_version` | string or null | OS version. |
| `led_brightness` | integer or null | LED brightness, `0` to `100`. |
| `uptime` | integer or null | Uptime in seconds. |
| `cpu_usage` | number or null | CPU usage. |
| `memory_usage` | number or null | Memory usage. |
| `temperature` | number or null | Temperature. |
| `heartbeat_ok` | boolean or null | Heartbeat status. |
| `update_available` | boolean or null | Whether a firmware update is available. |
| `provides_wifi` | boolean or null | Whether the eero broadcasts Wi-Fi. |
| `auto_provisioned` | boolean or null | Auto-provisioned flag. |
| `retrograde_capable` | boolean or null | Retrograde-capable flag. |
| `last_heartbeat` | string or null | Last heartbeat time. |
| `last_reboot` | string or null | Last reboot time. |
| `joined` | string or null | When the eero joined the network. |
| `network_name` | string or null | Network name. |
| `network_url` | string or null | Network resource URL. |
| `bands` | array of strings or null | Wi-Fi bands. |
| `wifi_bssids` | array of strings or null | Wi-Fi BSSIDs. |
| `bssids_with_bands` | array or null | Each `{band, ethernet_address}`. |
| `ethernet_addresses` | array of strings or null | Ethernet MAC addresses. |
| `ethernet_ports` | array or null | Ethernet ports, as normalized from the eero cloud. |
| `ipv6_addresses` | array or null | Each `{address, scope, interface}`. |
| `organization_name` | string or null | ISP organization name. |
| `organization_id` | integer or null | ISP organization ID. |
| `power_source` | string or null | Power source. |
| `power_saving_active` | boolean or null | Whether the power-saving schedule is active now. |

```json
{
  "id": "YOUR-EERO-ID",
  "url": "",
  "serial": "",
  "mac_address": "00:00:5e:00:53:02",
  "model": "eero Pro 6E",
  "model_number": null,
  "status": "green",
  "state": null,
  "location": "Living Room",
  "is_gateway": true,
  "is_primary": true,
  "wired": true,
  "connection_type": null,
  "mesh_quality_bars": 5,
  "ip_address": "192.0.2.2",
  "using_wan": true,
  "connected_clients_count": 8,
  "connected_wired_clients_count": 2,
  "connected_wireless_clients_count": 6,
  "firmware_version": null,
  "os_version": null,
  "led_on": true,
  "led_brightness": 100,
  "uptime": 86400,
  "cpu_usage": null,
  "memory_usage": null,
  "temperature": null,
  "heartbeat_ok": true,
  "update_available": false,
  "provides_wifi": true,
  "auto_provisioned": null,
  "retrograde_capable": null,
  "last_heartbeat": null,
  "last_reboot": "2026-01-01T00:00:00Z",
  "joined": null,
  "network_name": "Home",
  "network_url": null,
  "bands": null,
  "wifi_bssids": null,
  "bssids_with_bands": null,
  "ethernet_addresses": null,
  "ethernet_ports": null,
  "ipv6_addresses": [{"address": "2001:db8::2", "scope": null, "interface": null}],
  "organization_name": null,
  "organization_id": null,
  "power_source": null,
  "power_saving_active": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid eero_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/eeros/YOUR-EERO-ID?network_id=YOUR-NETWORK-ID'
```

### POST /api/eeros/{eero_id}/reboot

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Reboots one eero. This endpoint is not gated and has no rate limit.

:::caution[Restarts this eero]
The eero goes offline while it restarts and comes back after a few minutes. Clients connected through it lose their connection in the meantime. Other eeros keep running.
:::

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
| `eero_id` | string | Eero ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the eero belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `eero_id` | string | The eero ID from the path. |
| `action` | string | `reboot`. |
| `message` | string or null | `Reboot initiated. The eero will be back online in a few minutes.` or `Failed to initiate reboot.` |

```json
{
  "success": true,
  "eero_id": "YOUR-EERO-ID",
  "action": "reboot",
  "message": "Reboot initiated. The eero will be back online in a few minutes."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid eero_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/eeros/YOUR-EERO-ID/reboot?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui'
```

### GET /api/eeros/{eero_id}/led

<span class="api-tag api-tag--auth">session required</span>

Returns the eero's LED on/off state and brightness.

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
| `eero_id` | string | Eero ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the eero belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `led_on` | boolean or null | Whether the LED is on. |
| `led_brightness` | integer or null | Brightness, `0` to `100`. |

```json
{
  "led_on": true,
  "led_brightness": 60
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid eero_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/eeros/YOUR-EERO-ID/led?network_id=YOUR-NETWORK-ID'
```

### POST /api/eeros/{eero_id}/led

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Turns the eero's LED on or off. The value is a query parameter, not a request body. This endpoint is not gated and has no rate limit.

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
| `eero_id` | string | Eero ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `enabled` | boolean | Yes | none | `true` to turn the LED on, `false` to turn it off. |
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the eero belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `eero_id` | string | The eero ID from the path. |
| `action` | string | `led_on` or `led_off`. |
| `message` | string or null | `LED turned on.`, `LED turned off.`, or `Failed to change LED state.` |

```json
{
  "success": true,
  "eero_id": "YOUR-EERO-ID",
  "action": "led_off",
  "message": "LED turned off."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid eero_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | `enabled` is missing or not a boolean (FastAPI validation error). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/eeros/YOUR-EERO-ID/led?enabled=false&network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui'
```

### PUT /api/eeros/{eero_id}/led/brightness

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Sets the eero's LED brightness, then reads the brightness back. The value is a query parameter, not a request body.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `10/minute` per client IP, scope `led_brightness` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `eero_id` | string | Eero ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `brightness` | integer | Yes | none | `0` to `100`. |
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the eero belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `eero_id` | string | The eero ID from the path. |
| `action` | string | `led_brightness`. |
| `message` | string or null | `LED brightness set to <brightness>%.` or `Failed to set LED brightness.` |
| `led_brightness` | integer or null | Brightness read back after the write. |

```json
{
  "success": true,
  "eero_id": "YOUR-EERO-ID",
  "action": "led_brightness",
  "message": "LED brightness set to 60%.",
  "led_brightness": 60
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid eero_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | `brightness` missing or outside `0` to `100` (FastAPI validation error). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/eeros/YOUR-EERO-ID/led/brightness?brightness=60&network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui'
```

### PUT /api/eeros/{eero_id}/location

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Sets the eero's location label, for example `Living Room`.

The handler strips surrounding whitespace, reads the eero first, and returns `changed: false` without writing when the label already matches. After a write it reads the eero back, bypassing the cache. The write is never retried on failure.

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
| `eero_id` | string | Eero ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the eero belongs to. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `location` | string | Yes | 1 to 32 bytes after stripping whitespace, no control characters. Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when the label already matched. |
| `location` | string or null | The label read back. |

```json
{
  "success": true,
  "changed": true,
  "location": "Living Room"
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid eero_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `location must be 1-32 bytes, no control characters.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/eeros/YOUR-EERO-ID/location?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"location": "Living Room"}'
```

### GET /api/eeros/{eero_id}/connections

<span class="api-tag api-tag--auth">session required</span>

Lists the devices and eeros connected to this eero, wireless and wired combined.

The handler removes sensitive keys, then flattens two sources from the eero cloud: the wireless device list (each entry tagged `kind: wireless`) and the Ethernet ports (each connected port tagged `kind: wired`; ports with nothing attached are skipped). Each entry has `entity_type` `client` or `eero`. When the eero cloud returns neither source, an older top-level `connections` list is read instead; entries from it leave the tagging fields `null`.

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
| `eero_id` | string | Eero ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the eero belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `connections` | array | One entry per connection (fields below). |
| `connections[].id` | string or null | ID taken from the resource URL. |
| `connections[].url` | string or null | Resource URL. |
| `connections[].mac`, `ip`, `nickname`, `hostname` | string or null | Set only by the older `connections` shape. |
| `connections[].display_name` | string or null | Name to show. |
| `connections[].connection_type` | string or null | `wireless` or `wired`. The older shape passes through the eero cloud value when present. |
| `connections[].band` | string or null | `2.4GHz`, `5GHz`, or `6GHz`, derived from the reported frequency (older shape only). |
| `connections[].signal` | any | Signal (older shape only). |
| `connections[].last_active` | string or null | Last active time (older shape only). |
| `connections[].kind` | string or null | `wireless` or `wired`. |
| `connections[].entity_type` | string or null | `client` or `eero`. |
| `connections[].device_type` | string or null | Device type. |
| `connections[].port` | string or null | Port name (wired only). |
| `connections[].is_upstream` | boolean or null | Whether the port is the upstream port (wired only). |
| `connections[].negotiated_speed` | string or null | Negotiated link speed (wired only). |
| `connections[].location` | string or null | Location, for a connected eero. |
| `connections[].model_name` | string or null | Model name. |

```json
{
  "connections": [
    {
      "id": "YOUR-DEVICE-ID",
      "url": null,
      "mac": null,
      "ip": null,
      "nickname": null,
      "hostname": null,
      "display_name": "Laptop",
      "connection_type": "wireless",
      "band": null,
      "signal": null,
      "last_active": null,
      "kind": "wireless",
      "entity_type": "client",
      "device_type": null,
      "port": null,
      "is_upstream": null,
      "negotiated_speed": null,
      "location": null,
      "model_name": null
    }
  ]
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid eero_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/eeros/YOUR-EERO-ID/connections?network_id=YOUR-NETWORK-ID'
```

### POST /api/eeros/{eero_id}/node-action

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Power-cycles every Ethernet port on the eero, and optionally reboots the eero too. The write is never retried on failure.

:::caution[Disrupts this eero]
Both actions drop wired clients on this eero while the ports renegotiate. `POWER_CYCLE_ALL_PORTS_AND_REBOOT` also reboots the eero; the response then reports `reboots_node: true`.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `2/minute` per client IP, scope `node_actions` (shared with [port actions](#post-apieeroseero_idportsport_numberaction)) |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `eero_id` | string | Eero ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the eero belongs to. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `action` | string | Yes | `POWER_CYCLE_ALL_PORTS` or `POWER_CYCLE_ALL_PORTS_AND_REBOOT` (case-sensitive). Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `eero_id` | string | The eero ID from the path. |
| `action` | string | The action sent. |
| `reboots_node` | boolean | `true` for `POWER_CYCLE_ALL_PORTS_AND_REBOOT`. |

```json
{
  "success": true,
  "eero_id": "YOUR-EERO-ID",
  "action": "POWER_CYCLE_ALL_PORTS",
  "reboots_node": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid eero_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `action must be one of ['POWER_CYCLE_ALL_PORTS', 'POWER_CYCLE_ALL_PORTS_AND_REBOOT'].`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/eeros/YOUR-EERO-ID/node-action?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"action": "POWER_CYCLE_ALL_PORTS"}'
```

### POST /api/eeros/{eero_id}/ports/{port_number}/action

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Runs one action on one of the eero's Ethernet ports: turn data, PoE, the port, or port security on or off, or restart the port's power. The write is never retried on failure.

For `DISABLE_DATA`, `DISABLE_POE`, and `DISABLE_PORT`, the handler first reads the eero fresh (bypassing the cache). If the eero is the gateway and the port is its WAN port, or the gateway's port list does not identify a WAN port at all, the request is refused with `422` `port_protected`, because it would disconnect the whole network.

:::caution
Several port actions disconnect whatever is plugged into that port.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `2/minute` per client IP, scope `node_actions` (shared with [node actions](#post-apieeroseero_idnode-action)) |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `eero_id` | string | Eero ID. |
| `port_number` | string | Port name, as reported in the eero's `ethernet_ports`. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the eero belongs to. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `action` | string | Yes | One of `ENABLE_DATA`, `DISABLE_DATA`, `ENABLE_POE`, `DISABLE_POE`, `ENABLE_PORT`, `DISABLE_PORT`, `RESTART_POWER`, `ENABLE_PORT_SECURITY`, `DISABLE_PORT_SECURITY` (case-sensitive). Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `eero_id` | string | The eero ID from the path. |
| `port_number` | string | The port from the path. |
| `action` | string | The action sent. |

```json
{
  "success": true,
  "eero_id": "YOUR-EERO-ID",
  "port_number": "2",
  "action": "RESTART_POWER"
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid eero_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `action must be one of [...]` (the sorted list of actions); `{"detail": "Refusing to disable data/power/the port on the gateway's WAN/uplink port - this would disconnect the whole network.", "type": "port_protected"}`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/eeros/YOUR-EERO-ID/ports/2/action?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"action": "RESTART_POWER"}'
```
