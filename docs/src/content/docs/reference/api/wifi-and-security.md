---
title: Wi-Fi and security API
description: "Read and change the guest network, the guest and main Wi-Fi passwords, and wireless security settings (WPA3, per-band WPA3, band steering, UPnP, IPv6, MLO, fast transition, Passpoint, proxied nodes, hide 5 GHz): GET /api/networks/{network_id}/guest, PUT /api/networks/{network_id}/guest-network, PUT and DELETE /api/networks/{network_id}/guest/password, PUT and DELETE /api/networks/{network_id}/password, GET and PUT /api/networks/{network_id}/security, and PUT /api/networks/{network_id}/wpa3, /mlo, /fast-transition, /passpoint, /proxied-nodes, /hide-5g."
sidebar:
  label: Wi-Fi and security
  order: 3
---

These endpoints live under `/api/networks/{network_id}`. Every endpoint needs a session, and `{network_id}` is validated before anything else runs. The guest-network toggle and the guest password are always available. The main Wi-Fi password and every wireless security write are gated by `EERO_DASHBOARD_EXPERIMENTAL_WRITES`, and most of them are settings writes that eero-ui treats as possible mesh restarts. For the CSRF header, error shapes, and rate limits, see the [REST API overview](/reference/api/overview/).

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | [`/api/networks/{network_id}/guest`](#get-apinetworksnetwork_idguest) | Read the guest network configuration. | <span class="api-tag api-tag--auth">session required</span> |
| `PUT` | [`/api/networks/{network_id}/guest-network`](#put-apinetworksnetwork_idguest-network) | Turn the guest network on or off. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `PUT` | [`/api/networks/{network_id}/guest/password`](#put-apinetworksnetwork_idguestpassword) | Set the guest password. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `DELETE` | [`/api/networks/{network_id}/guest/password`](#delete-apinetworksnetwork_idguestpassword) | Clear the guest password. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `PUT` | [`/api/networks/{network_id}/password`](#put-apinetworksnetwork_idpassword) | Set the main Wi-Fi password. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/networks/{network_id}/password`](#delete-apinetworksnetwork_idpassword) | Remove the main Wi-Fi password (opens the network). | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/networks/{network_id}/security`](#get-apinetworksnetwork_idsecurity) | Read combined security settings. | <span class="api-tag api-tag--auth">session required</span> |
| `PUT` | [`/api/networks/{network_id}/security`](#put-apinetworksnetwork_idsecurity) | Toggle WPA3, band steering, UPnP, or IPv6. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/wpa3`](#put-apinetworksnetwork_idwpa3) | Set the WPA mode per band. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/mlo`](#put-apinetworksnetwork_idmlo) | Set the MLO mode. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/fast-transition`](#put-apinetworksnetwork_idfast-transition) | Turn 802.11r fast transition on or off. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/passpoint`](#put-apinetworksnetwork_idpasspoint) | Turn Passpoint on or off. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/proxied-nodes`](#put-apinetworksnetwork_idproxied-nodes) | Turn proxied nodes on or off. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/hide-5g`](#put-apinetworksnetwork_idhide-5g) | Temporarily hide or show the 5 GHz band. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |

## Reference

### GET /api/networks/{network_id}/guest

<span class="api-tag api-tag--auth">session required</span>

Returns the guest network configuration. The response never contains the guest password; `has_password` reports whether one is set.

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
| `enabled` | boolean | Whether the guest network is on. |
| `name` | string or null | Guest network name. |
| `has_password` | boolean | Whether a guest password is set. |

```json
{
  "enabled": true,
  "name": "Home Guest",
  "has_password": true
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
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/guest
```

### PUT /api/networks/{network_id}/guest-network

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Turns the guest network on or off, and optionally renames it. Both values are query parameters, not a request body. The handler writes without reading the current state first.

:::caution
Turning the guest network off disconnects every guest client. This endpoint has no rate limit.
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
| `network_id` | string | Network ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `enabled` | boolean | Yes | none | `true` to turn the guest network on, `false` to turn it off. |
| `name` | string | No | none | Guest network name. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `guest_network_enabled` | boolean | The requested `enabled` value. |

```json
{
  "success": true,
  "guest_network_enabled": true
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | `enabled` is missing or not a boolean (FastAPI validation error). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/guest-network?enabled=true&name=Home%20Guest' \
  -H 'X-Requested-With: eero-ui'
```

### PUT /api/networks/{network_id}/guest/password

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Sets the guest network password, then reads the guest network back. The password is never returned.

:::caution
Guest clients disconnect while the new password takes effect. The write is never retried on failure.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `5/minute` per client IP, scope `guest_password` (shared with [`DELETE`](#delete-apinetworksnetwork_idguestpassword)) |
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
| `password` | string | Yes | 8 to 63 printable ASCII characters (code points 0x20 to 0x7E). Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `guest_network` | object | Read-back with `enabled`, `name`, `has_password`, as in [`GET .../guest`](#get-apinetworksnetwork_idguest). |

```json
{
  "success": true,
  "guest_network": {
    "enabled": true,
    "name": "Home Guest",
    "has_password": true
  }
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | `Guest password must be 8-63 characters.`; `Guest password must be printable ASCII.`; or a FastAPI validation error for a missing `password`. |
| `429` | `Rate limit exceeded: 5 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/guest/password \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"password": "example-guest-pass"}'
```

### DELETE /api/networks/{network_id}/guest/password

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Clears the guest network password, then reads the guest network back.

:::caution
Guest clients disconnect while the change takes effect. The write is never retried on failure.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `5/minute` per client IP, scope `guest_password` (shared with [`PUT`](#put-apinetworksnetwork_idguestpassword)) |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |

**Query parameters:** None.

**Request body:** None.

**Response:** same shape as [`PUT .../guest/password`](#put-apinetworksnetwork_idguestpassword).

```json
{
  "success": true,
  "guest_network": {
    "enabled": true,
    "name": "Home Guest",
    "has_password": false
  }
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `429` | `Rate limit exceeded: 5 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/guest/password \
  -H 'X-Requested-With: eero-ui'
```

### PUT /api/networks/{network_id}/password

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Sets the main Wi-Fi password. The password is never logged and never returned. The eero cloud never returns the current password, so there is no no-op check: every call writes.

:::danger[Disconnects every client]
Every Wi-Fi client disconnects while the new password takes effect, and each must reconnect with the new password. The response reports `disconnects_clients: true` and `reboot_expected: false`.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `2/minute` per client IP, scope `network_password` (shared with [`DELETE`](#delete-apinetworksnetwork_idpassword)) |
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
| `password` | string | Yes | 8 to 63 printable ASCII characters. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | Always `true`. |
| `reboot_expected` | boolean | Always `false`. |
| `disconnects_clients` | boolean | Always `true`. |
| `open_network` | boolean | `false` for this endpoint. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": false,
  "disconnects_clients": true,
  "open_network": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `password must be 8-63 printable ASCII characters.`; or a FastAPI validation error for a missing `password`. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/password \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"password": "example-wifi-pass"}'
```

### DELETE /api/networks/{network_id}/password

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Removes the main Wi-Fi password, which makes the network open. The request body must confirm this explicitly, so an empty `DELETE` never opens the network.

:::danger[Opens the network and disconnects every client]
After this call anyone in range can join the network without a password. Every client disconnects while the change takes effect.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `2/minute` per client IP, scope `network_password` (shared with [`PUT`](#put-apinetworksnetwork_idpassword)) |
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
| `confirm_open_network` | boolean | Yes | Must be `true`. |

**Response:** same fields as [`PUT .../password`](#put-apinetworksnetwork_idpassword), with `open_network` always `true`.

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": false,
  "disconnects_clients": true,
  "open_network": true
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `confirm_open_network must be true to open the network.`; or a FastAPI validation error for a missing body field. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/password \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"confirm_open_network": true}'
```

### GET /api/networks/{network_id}/security

<span class="api-tag api-tag--auth">session required</span>

Returns the network's security-related settings from several sources in one call: the security settings envelope, per-band WPA3, fast transition, SQM, Thread, pending updates, and the network record (for Passpoint and the IPv6 flag).

Each source is read independently. A source that fails with an ordinary eero cloud error leaves its fields `null`; an expired session, an eero cloud rate limit, or a rejected client version still fails the whole request.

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
| `wpa3` | boolean or null | WPA3 setting. |
| `band_steering` | boolean or null | Band steering setting. |
| `upnp` | boolean or null | UPnP setting. |
| `ipv6` | any | The raw IPv6 name-server object from the security envelope. It is not an on/off flag; read `ipv6_enabled` for that. |
| `ipv6_enabled` | boolean or null | IPv6 upstream on or off, from the network record. |
| `wpa3_per_band` | object or null | Per-band WPA3 object, passed through (for example `band_2_4_ghz`, `band_5_ghz`). |
| `fast_transition` | object or null | Fast-transition object, passed through. |
| `sqm` | boolean or null | SQM setting. |
| `thread` | object or null | `enabled`, `name`, `channel`, `pan_id`. Thread credentials are never returned. |
| `updates` | object or null | Firmware-updates object, passed through. |
| `passpoint` | boolean or null | Passpoint setting, `null` when the network record does not report it. |

```json
{
  "wpa3": false,
  "band_steering": true,
  "upnp": true,
  "ipv6": {"name_servers": {"mode": "automatic", "custom": []}},
  "ipv6_enabled": true,
  "wpa3_per_band": {"band_2_4_ghz": "WPA2", "band_5_ghz": "WPA2_WPA3"},
  "fast_transition": {"fast_transition": true},
  "sqm": false,
  "thread": {"enabled": false, "name": null, "channel": null, "pan_id": null},
  "updates": {"available": false},
  "passpoint": null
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
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/security
```

### PUT /api/networks/{network_id}/security

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Toggles exactly one of WPA3, band steering, UPnP, or IPv6 per request.

The handler reads the current value from the network record (IPv6 is read from `ipv6_upstream`). If it already matches, it returns `changed: false` without writing. An unreadable current value always writes.

:::caution[May restart the mesh]
This is a settings write. The response reports `reboot_expected: true`, and eero-ui treats it as a write that may restart every eero on the network. Send one change at a time.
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

**Request body:** provide exactly one field. Unknown fields are ignored.

| Field | Type | Required | Description |
|---|---|---|---|
| `wpa3` | boolean | One of four | WPA3 on or off. |
| `band_steering` | boolean | One of four | Band steering on or off. |
| `upnp` | boolean | One of four | UPnP on or off. |
| `ipv6` | boolean | One of four | IPv6 upstream on or off. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when the value already matched. |
| `reboot_expected` | boolean | Always `true`. |
| `field` | string | The field that was set. |
| `value` | boolean | The resulting value. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "field": "upnp",
  "value": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `Exactly one of wpa3, band_steering, upnp, ipv6 must be provided.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/security \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"upnp": false}'
```

### PUT /api/networks/{network_id}/wpa3

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Sets the WPA mode for the 2.4 GHz band, the 5 GHz band, or both. There is no 6 GHz field.

The handler reads the current per-band values first and returns `changed: false` without writing when every supplied band already matches. After a write it reads the values back.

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

**Request body:** provide at least one field. Unknown fields are ignored.

| Field | Type | Required | Description |
|---|---|---|---|
| `band_2_4_ghz` | string | No | `WPA2`, `WPA2_WPA3`, or `WPA3`. |
| `band_5_ghz` | string | No | `WPA2`, `WPA2_WPA3`, or `WPA3`. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when nothing was written. |
| `reboot_expected` | boolean | Always `true`. |
| `band_2_4_ghz` | string or null | Value read back. |
| `band_5_ghz` | string or null | Value read back. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "band_2_4_ghz": "WPA2",
  "band_5_ghz": "WPA2_WPA3"
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `At least one of band_2_4_ghz or band_5_ghz must be provided.`; or a FastAPI validation error (for example an unknown mode). |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/wpa3 \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"band_5_ghz": "WPA2_WPA3"}'
```

### PUT /api/networks/{network_id}/mlo

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Sets the Wi-Fi 7 MLO (Multi-Link Operation) mode.

The handler compares against the network record's `mlo_mode` field when it is present and returns `changed: false` without writing on a match. When the field is absent, every call writes.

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
| `mode` | string | Yes | `disabled`, `single`, or `multi`. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when the mode already matched. |
| `reboot_expected` | boolean | Always `true`. |
| `mode` | string or null | The resulting mode. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "mode": "multi"
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | FastAPI validation error (missing or unknown `mode`). |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/mlo \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"mode": "multi"}'
```

### PUT /api/networks/{network_id}/fast-transition

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Turns 802.11r fast transition on or off.

The handler reads the current value first and returns `changed: false` without writing on a match. An unreadable current value always writes.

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
| `enabled` | boolean | Yes | `true` to turn fast transition on. |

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
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/fast-transition \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": true}'
```

### PUT /api/networks/{network_id}/passpoint

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Turns Passpoint on or off.

The handler compares against the network record's `passpoint` field when it is present and returns `changed: false` without writing on a match. When the field is absent, every call writes.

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
| `enabled` | boolean | Yes | `true` to turn Passpoint on. |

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
  "enabled": false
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
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/passpoint \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": false}'
```

### PUT /api/networks/{network_id}/proxied-nodes

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Turns proxied nodes on or off.

No reliable source for the current value exists, so there is no no-op check: every call writes and reports `changed: true`. [`GET .../advanced`](/reference/api/lan-and-dhcp/#get-apinetworksnetwork_idadvanced) always reports `proxied_nodes_enabled: null` for the same reason.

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
| `enabled` | boolean | Yes | `true` to turn proxied nodes on. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | Always `true`. |
| `reboot_expected` | boolean | Always `true`. |
| `enabled` | boolean | The requested value. |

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
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | FastAPI validation error (missing or non-boolean `enabled`). |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/proxied-nodes \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": true}'
```

### PUT /api/networks/{network_id}/hide-5g

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Temporarily hides the network's 5 GHz band, or shows it again. The eero cloud expires the flag on its own.

The handler reads the network record fresh (bypassing the cache), checks the `temporary_flags.hide_5g` flag, and returns `changed: false` without writing on a match. An unparseable flag always writes. [`GET .../advanced`](/reference/api/lan-and-dhcp/#get-apinetworksnetwork_idadvanced) reports the current state and expiry.

:::caution[Disconnects 5 GHz clients]
Hiding 5 GHz disconnects every 5 GHz client while it takes effect. It does not restart the mesh: the response reports `reboot_expected: false` and `disconnects_clients: true`.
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
| `enabled` | boolean | Yes | `true` to hide 5 GHz, `false` to show it. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when the flag already matched. |
| `reboot_expected` | boolean | Always `false`. |
| `disconnects_clients` | boolean | Always `true`. |
| `enabled` | boolean | The resulting value. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": false,
  "disconnects_clients": true,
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
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/hide-5g \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": true}'
```
