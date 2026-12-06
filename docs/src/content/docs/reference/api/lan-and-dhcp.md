---
title: LAN and DHCP API
description: "Read a network's advanced LAN settings and change DHCP, connection mode (NAT or bridge), and NAT port randomization; manage subnets, DHCP reservations, and port forwards: GET /api/networks/{network_id}/advanced, PUT /dhcp, PUT /connection-mode, PUT /nat-port-randomization, GET and PUT /subnets, DELETE /subnets/{subnet_type}, GET and POST /reservations, PUT and DELETE /reservations/{reservation_id}, GET and POST /forwards, PUT and DELETE /forwards/{forward_id}, all under /api/networks/{network_id}."
sidebar:
  label: LAN and DHCP
  order: 5
---

These endpoints live under `/api/networks/{network_id}`. Every endpoint needs a session, and `{network_id}` is validated before anything else runs. Every write on this page is gated by `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. DHCP writes restart every eero; the other settings writes (connection mode, NAT port randomization, subnets) report `reboot_expected: true` and eero-ui treats them as possible mesh restarts. For the CSRF header, error shapes, and rate limits, see the [REST API overview](/reference/api/overview/).

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | [`/api/networks/{network_id}/advanced`](#get-apinetworksnetwork_idadvanced) | Read DHCP, connection mode, power saving, DDNS, NAT, MLO, and hide 5 GHz. | <span class="api-tag api-tag--auth">session required</span> |
| `PUT` | [`/api/networks/{network_id}/dhcp`](#put-apinetworksnetwork_iddhcp) | Set the DHCP mode or manual lease range. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> <span class="api-tag api-tag--reboot">restarts mesh</span> |
| `PUT` | [`/api/networks/{network_id}/connection-mode`](#put-apinetworksnetwork_idconnection-mode) | Switch between NAT and bridge mode. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/nat-port-randomization`](#put-apinetworksnetwork_idnat-port-randomization) | Turn NAT port randomization on or off. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/networks/{network_id}/subnets`](#get-apinetworksnetwork_idsubnets) | Read configured subnets. | <span class="api-tag api-tag--auth">session required</span> |
| `PUT` | [`/api/networks/{network_id}/subnets`](#put-apinetworksnetwork_idsubnets) | Create or edit a subnet. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/networks/{network_id}/subnets/{subnet_type}`](#delete-apinetworksnetwork_idsubnetssubnet_type) | Delete a subnet. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/networks/{network_id}/reservations`](#get-apinetworksnetwork_idreservations) | List DHCP reservations. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/networks/{network_id}/reservations`](#post-apinetworksnetwork_idreservations) | Create a DHCP reservation. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/reservations/{reservation_id}`](#put-apinetworksnetwork_idreservationsreservation_id) | Update a DHCP reservation. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/networks/{network_id}/reservations/{reservation_id}`](#delete-apinetworksnetwork_idreservationsreservation_id) | Delete a DHCP reservation. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/networks/{network_id}/forwards`](#get-apinetworksnetwork_idforwards) | List port forwards. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/networks/{network_id}/forwards`](#post-apinetworksnetwork_idforwards) | Create a port forward. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/forwards/{forward_id}`](#put-apinetworksnetwork_idforwardsforward_id) | Update a port forward. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/networks/{network_id}/forwards/{forward_id}`](#delete-apinetworksnetwork_idforwardsforward_id) | Delete a port forward. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |

## Reference

### GET /api/networks/{network_id}/advanced

<span class="api-tag api-tag--auth">session required</span>

Returns settings that exist only on the network record and have no dedicated read in the eero cloud API: DHCP, connection mode, power saving, dynamic DNS, NAT port randomization, MLO mode, and the temporary hide-5 GHz flag.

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
| `dhcp` | object or null | Normalized DHCP: `mode`, `starting_address`, `ending_address`, `subnet_mask`, `subnet_ip`, `lease_time_seconds` (`86400` when the cloud reports none). |
| `connection_mode` | string or null | For example `NAT` or `BRIDGE`. |
| `power_saving` | any | Power-saving object from the network record. |
| `ddns` | any | Dynamic DNS object from the network record. |
| `nat_port_randomization` | boolean or null | `null` when the network record does not report it. |
| `mlo_mode` | string or null | `disabled`, `single`, `multi`, or `null` for any other value. |
| `proxied_nodes_enabled` | boolean or null | Always `null`: no reliable source exists. |
| `hide_5g` | boolean or null | Whether 5 GHz is hidden; `false` when the flag is absent, `null` when the record has no temporary flags at all. |
| `hide_5g_expiration` | string or null | When the hide flag expires, if the cloud reports it. |

```json
{
  "dhcp": {
    "mode": "automatic",
    "starting_address": null,
    "ending_address": null,
    "subnet_mask": null,
    "subnet_ip": null,
    "lease_time_seconds": 86400
  },
  "connection_mode": "NAT",
  "power_saving": {"enable": false, "power_saving_schedule_enabled": false},
  "ddns": {"enabled": false},
  "nat_port_randomization": null,
  "mlo_mode": null,
  "proxied_nodes_enabled": null,
  "hide_5g": false,
  "hide_5g_expiration": null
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
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/advanced
```

### PUT /api/networks/{network_id}/dhcp

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> <span class="api-tag api-tag--reboot">restarts mesh</span>

Sets the DHCP mode, the manual lease range, or both.

The handler validates a manual range first, then reads the current DHCP settings from the network record. `manual` and `custom` are the same mode. IP fields are compared as parsed addresses. If nothing would change, it returns `changed: false` without writing. After a write it reads the DHCP settings back.

A manual range (`custom`) must meet all of these rules, each rejected with `422`:

- `start_ip`, `end_ip`, `subnet_ip`, and `subnet_mask` are IPv4 addresses (`<field> must be a valid IPv4 address.`).
- `subnet_ip`/`subnet_mask` form a valid IPv4 network (`subnet_ip/subnet_mask must form a valid IPv4 network.`) that is private (`subnet_ip/subnet_mask must be an RFC1918 private network.`) with a prefix from /16 to /30 (`subnet_ip/subnet_mask prefix must be between /16 and /30.`).
- `start_ip` is not greater than `end_ip` (`start_ip must be less than or equal to end_ip.`).
- Both ends fall within the subnet's usable host range (`start_ip/end_ip must both fall within the subnet's usable host range.`).
- The range excludes the subnet's first host, which is the router address (`start_ip/end_ip range must exclude the subnet's router address.`).

:::danger[Restarts every eero]
A DHCP change restarts every eero on the network; expect an outage of several minutes. The response reports `reboot_expected: true`.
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

**Request body:** provide `mode`, `custom`, or both. Unknown top-level fields are ignored.

| Field | Type | Required | Description |
|---|---|---|---|
| `mode` | string or null | No | `automatic`, `manual`, or `custom` (`manual` and `custom` mean the same). |
| `custom` | object or null | No | Manual lease range: `start_ip`, `end_ip`, `subnet_ip`, `subnet_mask` (all strings, all required). Unknown fields inside `custom` are rejected. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when nothing was written. |
| `reboot_expected` | boolean | Always `true`. |
| `dhcp` | object or null | The DHCP object from the network record, passed through with sensitive keys removed. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "dhcp": {
    "mode": "custom",
    "custom": {
      "start_ip": "192.0.2.100",
      "end_ip": "192.0.2.200",
      "subnet_ip": "192.0.2.0",
      "subnet_mask": "255.255.255.0"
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
| `422` | `At least one of mode or custom must be provided.`; one of the lease-range messages above; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/dhcp \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"mode": "automatic"}'
```

### PUT /api/networks/{network_id}/connection-mode

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Switches the network between NAT (the eeros route) and bridge mode (an upstream router routes).

Switching to `BRIDGE` turns off the network's own DHCP and NAT, so the body must also set `acknowledge_disables_routing: true`. The handler reads the current mode first and returns `changed: false` without writing on a match. After a write it reads the mode back.

:::caution[May restart the mesh]
eero-ui treats this as a settings write that may restart every eero. The response reports `reboot_expected: true`. In bridge mode, the eeros stop handing out addresses.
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

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `mode` | string | Yes | `BRIDGE` or `NAT`. |
| `acknowledge_disables_routing` | boolean | Only for `BRIDGE` | Must be `true` when `mode` is `BRIDGE`. Defaults to `false`. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when the mode already matched. |
| `reboot_expected` | boolean | Always `true`. |
| `mode` | string or null | The mode read back. |
| `disables_dhcp_nat` | boolean | `true` when the resulting mode is `BRIDGE`. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "mode": "BRIDGE",
  "disables_dhcp_nat": true
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `acknowledge_disables_routing must be true when switching to BRIDGE mode.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/connection-mode \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"mode": "BRIDGE", "acknowledge_disables_routing": true}'
```

### PUT /api/networks/{network_id}/nat-port-randomization

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Turns NAT port randomization on or off.

The handler compares against the network record's `nat_port_randomization` field when it is present and returns `changed: false` without writing on a match. When the field is absent, every call writes.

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

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `enabled` | boolean | Yes | `true` to turn randomization on. |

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
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | FastAPI validation error (missing or non-boolean `enabled`). |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/nat-port-randomization \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": true}'
```

### GET /api/networks/{network_id}/subnets

<span class="api-tag api-tag--auth">session required</span>

Returns the network's configured subnets. Entries are the eero cloud's, passed through with sensitive keys (such as a subnet password) removed.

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
| `subnets` | array of objects | Subnet entries in the eero cloud's shape, for example with `subnet_type`, `enabled`, `name`. |

```json
{
  "subnets": [
    {"subnet_type": "main", "enabled": true, "name": "Home"}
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
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/subnets
```

### PUT /api/networks/{network_id}/subnets

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Creates or edits the configuration of one subnet, identified by `subnet_type`.

The handler validates the body, then reads the current subnets. When a subnet with the same `subnet_type` exists, every supplied field already matches, and no `password` is supplied, it returns `changed: false` without writing. A request with `password` always writes. The `main` subnet is the network's own LAN: it cannot be disabled, opened, or cut off from the WAN.

:::caution[May restart the mesh]
eero-ui treats this as a settings write. The response reports `reboot_expected: true`. The password is never returned.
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

**Request body:** unknown fields are rejected with `422`. Fields you omit are not sent.

| Field | Type | Required | Description |
|---|---|---|---|
| `subnet_type` | string | Yes | Which subnet to configure, for example `main`. |
| `subnet_id` | string or null | No | Subnet ID. |
| `subnet_kind` | string or null | No | Subnet kind. |
| `dedicated_subnet` | boolean or null | No | Dedicated-subnet flag. |
| `enabled` | boolean or null | No | Cannot be `false` for `main`. |
| `open_network` | boolean or null | No | Cannot be `true` for `main`. |
| `name` | string or null | No | 1 to 64 bytes after stripping whitespace, no control characters. |
| `password` | string or null | No | 8 to 63 printable ASCII characters. Never returned. |
| `rate_limit_pct` | integer or null | No | Rate limit percentage. |
| `wan_access` | boolean or null | No | Cannot be `false` for `main`. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when nothing was written. |
| `reboot_expected` | boolean | Always `true`. |
| `subnet` | object or null | The subnet as returned by the eero cloud, with sensitive keys removed. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "subnet": {"subnet_type": "iot", "enabled": true, "name": "Devices"}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `name must be 1-64 bytes, no control characters.`; `password must be 8-63 printable ASCII characters.`; `enabled cannot be set to False for the main subnet.`; `open_network cannot be set to True for the main subnet.`; `wan_access cannot be set to False for the main subnet.`; or a FastAPI validation error (including an unknown field). |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/subnets \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"subnet_type": "iot", "enabled": true, "name": "Devices"}'
```

### DELETE /api/networks/{network_id}/subnets/{subnet_type}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Deletes a subnet's configuration. The `main` subnet cannot be deleted, because that would strand every client already on the network's own LAN.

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
| `subnet_type` | string | 1 to 40 characters from `A-Z`, `a-z`, `0-9`, `_`, `-`. Not `main`. |

**Query parameters:** None.

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | Always `true`. |
| `reboot_expected` | boolean | Always `true`. |
| `subnet` | null | Always `null`. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "subnet": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `Invalid subnet_type.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `409` | `{"type": "subnet_protected", "detail": "The main subnet cannot be deleted."}` |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/subnets/iot \
  -H 'X-Requested-With: eero-ui'
```

### GET /api/networks/{network_id}/reservations

<span class="api-tag api-tag--auth">session required</span>

Lists the network's DHCP reservations. Each entry's `id` is taken from the reservation's resource URL; use it with the `PUT` and `DELETE` endpoints.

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
| `reservations` | array | Each with `id`, `ip`, `mac`, `description`, `public_static_ip` (all string or null). |

```json
{
  "reservations": [
    {
      "id": "12345",
      "ip": "192.0.2.20",
      "mac": "00:00:5e:00:53:01",
      "description": "Laptop",
      "public_static_ip": null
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
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/reservations
```

### POST /api/networks/{network_id}/reservations

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Creates a DHCP reservation that pins a device's MAC address to a LAN IP address. The MAC is lowercased before it is sent. The write is never retried on failure.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` (shared with the other routes in that scope) |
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
| `ip` | string | Yes | A private IPv4 address on the LAN. |
| `mac` | string | Yes | Colon-separated MAC address (any case). |
| `description` | string or null | No | At most 64 bytes, no control characters. |
| `public_static_ip` | string or null | No | Any IPv4 or IPv6 address (not checked for being private). |

**Response:** the created reservation, with `id`, `ip`, `mac`, `description`, `public_static_ip`.

```json
{
  "id": "12345",
  "ip": "192.0.2.20",
  "mac": "00:00:5e:00:53:01",
  "description": "Laptop",
  "public_static_ip": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `201` | Created. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `ip must be a valid private IPv4 address.`; `mac must be a lowercase colon-separated MAC address.`; `public_static_ip must be a valid IP address.`; `description must be at most 64 bytes, no control characters.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/reservations \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"ip": "192.0.2.20", "mac": "00:00:5e:00:53:01", "description": "Laptop"}'
```

### PUT /api/networks/{network_id}/reservations/{reservation_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Updates a DHCP reservation. Only the fields you supply are sent. Supplied values get the same checks as on create. The write is never retried on failure.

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
| `reservation_id` | string | Reservation ID from [`GET .../reservations`](#get-apinetworksnetwork_idreservations). |

**Query parameters:** None.

**Request body:** all fields optional; unknown fields are ignored.

| Field | Type | Required | Description |
|---|---|---|---|
| `ip` | string or null | No | A private IPv4 address. |
| `mac` | string or null | No | Colon-separated MAC address. Sent as given (not lowercased). |
| `description` | string or null | No | At most 64 bytes, no control characters. |
| `public_static_ip` | string or null | No | Any IPv4 or IPv6 address. |

**Response:** the updated reservation, in the shape of the create response.

```json
{
  "id": "12345",
  "ip": "192.0.2.21",
  "mac": "00:00:5e:00:53:01",
  "description": "Laptop",
  "public_static_ip": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `ip must be a valid private IPv4 address.`; `mac must be a lowercase colon-separated MAC address.`; `public_static_ip must be a valid IP address.`; `description must be at most 64 bytes, no control characters.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/reservations/12345 \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"ip": "192.0.2.21"}'
```

### DELETE /api/networks/{network_id}/reservations/{reservation_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Deletes a DHCP reservation, and optionally the port forwards that point at it. The write is never retried on failure.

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
| `reservation_id` | string | Reservation ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `delete_forwards` | boolean | No | none | Passed to the eero cloud as `delete_forwards`: also delete the reservation's port forwards. |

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
| `422` | `delete_forwards` is not a boolean (FastAPI validation error). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/reservations/12345?delete_forwards=true' \
  -H 'X-Requested-With: eero-ui'
```

### GET /api/networks/{network_id}/forwards

<span class="api-tag api-tag--auth">session required</span>

Lists the network's port forwards. Each entry's `id` is taken from the forward's resource URL.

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
| `forwards` | array | Each with `id` (string or null), `client_port` (integer or null), `gateway_port` (integer or null), `ip` (string or null), `protocol` (string or null), `description` (string or null), `enabled` (boolean, `true` when the cloud omits it). |

```json
{
  "forwards": [
    {
      "id": "67890",
      "client_port": 8080,
      "gateway_port": 8080,
      "ip": "192.0.2.20",
      "protocol": "tcp",
      "description": "Laptop web server",
      "enabled": true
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
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/forwards
```

### POST /api/networks/{network_id}/forwards

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Creates a port forward from a gateway port to a LAN client. The write is never retried on failure.

:::caution
A port forward exposes a LAN device to the internet on the forwarded port.
:::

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
| `client_port` | integer | Yes | `1` to `65535`. |
| `gateway_port` | integer | Yes | `1` to `65535`. |
| `ip` | string | Yes | A private IPv4 address on the LAN. |
| `protocol` | string | Yes | `tcp`, `udp`, or `both`. |
| `description` | string or null | No | At most 64 bytes, no control characters. |
| `enabled` | boolean | No | Defaults to `true`. |

**Response:** the created forward, in the shape of one [`GET .../forwards`](#get-apinetworksnetwork_idforwards) entry.

```json
{
  "id": "67890",
  "client_port": 8080,
  "gateway_port": 8080,
  "ip": "192.0.2.20",
  "protocol": "tcp",
  "description": "Laptop web server",
  "enabled": true
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `201` | Created. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `client_port must be between 1 and 65535.`; `gateway_port must be between 1 and 65535.`; `ip must be a valid private IPv4 address.`; `description must be at most 64 bytes, no control characters.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/forwards \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"client_port": 8080, "gateway_port": 8080, "ip": "192.0.2.20", "protocol": "tcp"}'
```

### PUT /api/networks/{network_id}/forwards/{forward_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Updates a port forward. Only the fields you supply are sent; supplied values get the same checks as on create. The write is never retried on failure.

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
| `forward_id` | string | Forward ID from [`GET .../forwards`](#get-apinetworksnetwork_idforwards). |

**Query parameters:** None.

**Request body:** all fields optional; unknown fields are ignored.

| Field | Type | Required | Description |
|---|---|---|---|
| `client_port` | integer or null | No | `1` to `65535`. |
| `gateway_port` | integer or null | No | `1` to `65535`. |
| `ip` | string or null | No | A private IPv4 address. |
| `protocol` | string or null | No | `tcp`, `udp`, or `both`. |
| `description` | string or null | No | At most 64 bytes, no control characters. |
| `enabled` | boolean or null | No | On or off. |

**Response:** the updated forward, in the shape of one [`GET .../forwards`](#get-apinetworksnetwork_idforwards) entry.

```json
{
  "id": "67890",
  "client_port": 8080,
  "gateway_port": 8080,
  "ip": "192.0.2.20",
  "protocol": "tcp",
  "description": "Laptop web server",
  "enabled": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `client_port must be between 1 and 65535.`; `gateway_port must be between 1 and 65535.`; `ip must be a valid private IPv4 address.`; `description must be at most 64 bytes, no control characters.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/forwards/67890 \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": false}'
```

### DELETE /api/networks/{network_id}/forwards/{forward_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Deletes a port forward. The write is never retried on failure.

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
| `forward_id` | string | Forward ID. |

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
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/forwards/67890 \
  -H 'X-Requested-With: eero-ui'
```
