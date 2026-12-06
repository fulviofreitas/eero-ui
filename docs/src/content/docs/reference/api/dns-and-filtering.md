---
title: DNS and content filtering API
description: "Read and change a network's DNS servers and DNS caching, and manage the network-wide and per-profile content-filter allow and block lists: GET and PUT /api/networks/{network_id}/dns, GET /api/networks/{network_id}/content-filter, and POST and DELETE /api/networks/{network_id}/content-filter/allow, /block, /allow-for-profiles, /block-for-profiles."
sidebar:
  label: DNS and content filtering
  order: 4
---

These endpoints live under `/api/networks/{network_id}`. Every endpoint needs a session, and `{network_id}` is validated before anything else runs. The DNS write is not gated and has no rate limit, but it restarts every eero on the network. The content-filter writes are gated by `EERO_DASHBOARD_EXPERIMENTAL_WRITES`, and content filtering needs an eero Plus or Secure subscription (otherwise the eero cloud answers `402`). For the CSRF header, error shapes, and rate limits, see the [REST API overview](/reference/api/overview/).

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | [`/api/networks/{network_id}/dns`](#get-apinetworksnetwork_iddns) | Read DNS settings. | <span class="api-tag api-tag--auth">session required</span> |
| `PUT` | [`/api/networks/{network_id}/dns`](#put-apinetworksnetwork_iddns) | Change DNS servers or DNS caching. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--reboot">restarts mesh</span> |
| `GET` | [`/api/networks/{network_id}/content-filter`](#get-apinetworksnetwork_idcontent-filter) | Read the network-wide allow and block lists. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/networks/{network_id}/content-filter/allow`](#post-apinetworksnetwork_idcontent-filterallow) | Add a domain to the allow list. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/networks/{network_id}/content-filter/allow`](#delete-apinetworksnetwork_idcontent-filterallow) | Remove a domain from the allow list. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/networks/{network_id}/content-filter/block`](#post-apinetworksnetwork_idcontent-filterblock) | Add a domain to the block list. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/networks/{network_id}/content-filter/block`](#delete-apinetworksnetwork_idcontent-filterblock) | Remove a domain from the block list. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/networks/{network_id}/content-filter/allow-for-profiles`](#post-apinetworksnetwork_idcontent-filterallow-for-profiles) | Allow a domain for specific profiles. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/networks/{network_id}/content-filter/allow-for-profiles`](#delete-apinetworksnetwork_idcontent-filterallow-for-profiles) | Remove a per-profile allow entry. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/networks/{network_id}/content-filter/block-for-profiles`](#post-apinetworksnetwork_idcontent-filterblock-for-profiles) | Block a domain for specific profiles. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/networks/{network_id}/content-filter/block-for-profiles`](#delete-apinetworksnetwork_idcontent-filterblock-for-profiles) | Remove a per-profile block entry. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |

## Domain rules

Every content-filter write validates `domain` before it calls the eero cloud. The handler strips whitespace and lowercases the value, then rejects it with `422` when it:

- contains `://` or `/`: `domain must be a bare hostname (no scheme or path).`
- is longer than 253 characters, before or after IDNA encoding: `domain must be at most 253 characters.`
- is an IP address: `domain must not be an IP address literal.`
- cannot be IDNA-encoded: `domain could not be encoded to IDNA (punycode).`
- is not a hostname with at least two labels: `domain must be a bare hostname (no scheme or path).`

An internationalized domain is sent to the eero cloud in its punycode (ASCII) form. The per-profile endpoints also validate `profiles`: at most 100 entries (`profiles must have at most 100 entries.`), each a valid identifier (`profiles entries must be valid identifiers.`), both with status `422`.

## Reference

### GET /api/networks/{network_id}/dns

<span class="api-tag api-tag--auth">session required</span>

Returns the network's DNS settings, normalized. IPv6 addresses are returned in compressed form.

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
| `ipv4` | object | `mode` (`custom` or `automatic`) and `servers` (array of IPv4 addresses). |
| `ipv6` | object | `mode` (`custom` or `automatic`) and `servers` (array of IPv6 addresses). |
| `caching` | boolean | Whether DNS caching is on. |
| `parent_ips` | array of strings | The upstream DNS servers your ISP provides. Read-only. |
| `providers` | array | DNS providers the eero cloud suggests, each with `name`, `ipv4`, `ipv6`. |

```json
{
  "ipv4": {"mode": "custom", "servers": ["192.0.2.53", "192.0.2.54"]},
  "ipv6": {"mode": "automatic", "servers": []},
  "caching": true,
  "parent_ips": ["192.0.2.1"],
  "providers": [
    {"name": "Example DNS", "ipv4": ["192.0.2.53"], "ipv6": ["2001:db8::53"]}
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
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/dns
```

### PUT /api/networks/{network_id}/dns

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--reboot">restarts mesh</span>

Changes the network's IPv4 DNS, IPv6 DNS, DNS caching, or any combination.

The handler works in this order:

1. Rejects the request if `ipv4`, `ipv6`, and `caching` are all missing.
2. Validates any custom server list supplied, before calling the eero cloud.
3. Reads the current DNS settings. IPv6 addresses are compared as parsed addresses, so `2001:db8::1` and its fully expanded form are equal.
4. If nothing would change, returns `changed: false` without writing.
5. Otherwise sends the fewest writes that express the change: one write when both families move to custom (or both to automatic), otherwise one write per changed family, plus a separate write for caching.
6. Reads the settings back. If that read fails, the response shows the expected result instead; the write itself already succeeded.

A family you leave out (or set to `null`) is not touched. `mode: "custom"` with an empty `servers` list re-enables the custom servers already stored for that family. `mode: "automatic"` switches the family back to automatic DNS; the stored custom servers are kept.

:::danger[Restarts every eero]
Each DNS write restarts every eero on the network and interrupts every client's connection. A request that changes both a family and caching can trigger more than one write. This endpoint is not gated and has no rate limit, so guard it in your own client. The no-op check means repeating an identical request does not restart the mesh.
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

**Query parameters:** None.

**Request body:** provide at least one field. Unknown fields are ignored.

| Field | Type | Required | Description |
|---|---|---|---|
| `ipv4` | object or null | No | `mode` (`custom` or `automatic`, required) and `servers` (array of strings, default `[]`). At most 2 servers; each must be an IPv4 address with no `%` zone. |
| `ipv6` | object or null | No | Same shape as `ipv4`; each server must be an IPv6 address with no `%` zone. |
| `caching` | boolean or null | No | Turn DNS caching on or off. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | `true` on `200`. |
| `changed` | boolean | `false` when nothing was written. |
| `dns` | object | The resulting settings, in the shape of [`GET .../dns`](#get-apinetworksnetwork_iddns). |

```json
{
  "success": true,
  "changed": true,
  "dns": {
    "ipv4": {"mode": "custom", "servers": ["192.0.2.53", "192.0.2.54"]},
    "ipv6": {"mode": "custom", "servers": ["2001:db8::53"]},
    "caching": true,
    "parent_ips": ["192.0.2.1"],
    "providers": []
  }
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.`; `At least one of ipv4, ipv6, or caching must be provided`; a malformed server list. Server-list messages name the offending value, for example `At most 2 ipv4 DNS servers are supported (got 3)`, `'…' is not a valid IP address`, `'…' is an IPv4 address but was submitted in the ipv6 field`, or `No custom ipv4 servers are currently stored to re-enable; supply servers explicitly`. |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | FastAPI validation error (for example an unknown `mode`); or the eero cloud rejected the value (`detail` is an object with `field` and `message`). |
| `402` `403` `404` `409` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/dns \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"ipv4": {"mode": "custom", "servers": ["192.0.2.53", "192.0.2.54"]}}'
```

### GET /api/networks/{network_id}/content-filter

<span class="api-tag api-tag--auth">session required</span>

Returns the network-wide content-filter allow and block lists. List entries are passed through in the eero cloud's shape.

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
| `allowed_list` | array | Allowed domains. |
| `blocked_list` | array | Blocked domains. |

```json
{
  "allowed_list": ["example.com"],
  "blocked_list": ["example.net"]
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/content-filter
```

### POST /api/networks/{network_id}/content-filter/allow

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Adds a domain to the network-wide allow list. The domain must pass the [domain rules](#domain-rules). The write is never retried on failure.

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
| `domain` | string | Yes | Domain to allow. |
| `add_cname` | boolean or null | No | Passed to the eero cloud as `add_cname`. |

**Response:** the lists as returned by the eero cloud after the write, in the shape of [`GET .../content-filter`](#get-apinetworksnetwork_idcontent-filter). If the cloud's response has no `allowed_list`, its `cnames` value fills `allowed_list`.

```json
{
  "allowed_list": ["example.com"],
  "blocked_list": []
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | A [domain rule](#domain-rules) failed; or a FastAPI validation error for a missing `domain`. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/content-filter/allow \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"domain": "example.com"}'
```

### DELETE /api/networks/{network_id}/content-filter/allow

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Removes a domain from the network-wide allow list. The domain is sent in a JSON request body. The write is never retried on failure.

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
| `domain` | string | Yes | Domain to remove. |
| `add_cname` | boolean or null | No | Accepted but not used by this endpoint. |

**Response:** the lists after the write, in the shape of [`GET .../content-filter`](#get-apinetworksnetwork_idcontent-filter).

```json
{
  "allowed_list": [],
  "blocked_list": []
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | A [domain rule](#domain-rules) failed; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/content-filter/allow \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"domain": "example.com"}'
```

### POST /api/networks/{network_id}/content-filter/block

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Adds a domain to the network-wide block list. The write is never retried on failure.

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
| `domain` | string | Yes | Domain to block. |
| `add_cname` | boolean or null | No | Accepted but not used by this endpoint. |

**Response:** the lists after the write, in the shape of [`GET .../content-filter`](#get-apinetworksnetwork_idcontent-filter).

```json
{
  "allowed_list": [],
  "blocked_list": ["example.net"]
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | A [domain rule](#domain-rules) failed; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/content-filter/block \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"domain": "example.net"}'
```

### DELETE /api/networks/{network_id}/content-filter/block

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Removes a domain from the network-wide block list. The domain is sent in a JSON request body. The write is never retried on failure.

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
| `domain` | string | Yes | Domain to remove. |
| `add_cname` | boolean or null | No | Accepted but not used by this endpoint. |

**Response:** the lists after the write, in the shape of [`GET .../content-filter`](#get-apinetworksnetwork_idcontent-filter).

```json
{
  "allowed_list": [],
  "blocked_list": []
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | A [domain rule](#domain-rules) failed; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/content-filter/block \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"domain": "example.net"}'
```

### POST /api/networks/{network_id}/content-filter/allow-for-profiles

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Allows a domain for specific profiles only. The domain must pass the [domain rules](#domain-rules) and `profiles` must be a list of at most 100 valid identifiers. The write is never retried on failure.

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
| `domain` | string | Yes | Domain to allow. |
| `profiles` | array of strings | Yes | Profile IDs, at most 100. |
| `override` | boolean or null | No | Passed to the eero cloud as `override`. |
| `add_cname` | boolean or null | No | Passed to the eero cloud as `add_cname`. |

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
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | A [domain rule](#domain-rules) failed; `profiles must have at most 100 entries.`; `profiles entries must be valid identifiers.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/content-filter/allow-for-profiles \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"domain": "example.com", "profiles": ["YOUR-PROFILE-ID"]}'
```

### DELETE /api/networks/{network_id}/content-filter/allow-for-profiles

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Removes a per-profile allow entry. Same validation as the `POST`. The write is never retried on failure.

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
| `domain` | string | Yes | Domain to remove. |
| `profiles` | array of strings | Yes | Profile IDs, at most 100. |
| `override` | boolean or null | No | Passed to the eero cloud as `override`. |
| `add_cname` | boolean or null | No | Accepted but not used by this endpoint. |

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
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | A [domain rule](#domain-rules) failed; `profiles must have at most 100 entries.`; `profiles entries must be valid identifiers.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/content-filter/allow-for-profiles \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"domain": "example.com", "profiles": ["YOUR-PROFILE-ID"]}'
```

### POST /api/networks/{network_id}/content-filter/block-for-profiles

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Blocks a domain for specific profiles only. The write is never retried on failure.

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
| `domain` | string | Yes | Domain to block. |
| `profiles` | array of strings | Yes | Profile IDs, at most 100. |
| `override` | boolean or null | No | Passed to the eero cloud as `override`. |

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
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | A [domain rule](#domain-rules) failed; `profiles must have at most 100 entries.`; `profiles entries must be valid identifiers.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/content-filter/block-for-profiles \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"domain": "example.net", "profiles": ["YOUR-PROFILE-ID"]}'
```

### DELETE /api/networks/{network_id}/content-filter/block-for-profiles

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Removes a per-profile block entry. The write is never retried on failure.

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
| `domain` | string | Yes | Domain to remove. |
| `profiles` | array of strings | Yes | Profile IDs, at most 100. |
| `override` | boolean or null | No | Passed to the eero cloud as `override`. |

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
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | A [domain rule](#domain-rules) failed; `profiles must have at most 100 entries.`; `profiles entries must be valid identifiers.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/content-filter/block-for-profiles \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"domain": "example.net", "profiles": ["YOUR-PROFILE-ID"]}'
```
