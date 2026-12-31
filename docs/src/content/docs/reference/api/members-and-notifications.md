---
title: Members and notifications API
description: "Read your permissions and the network's members and invites, manage invites and admins, and read or change notification settings: GET /api/networks/{network_id}/permissions, GET /members, POST /members/{member_id}/promote, DELETE /admins/{user_id}, POST /pending-admin/cancel, GET and POST /invites, PUT and DELETE /invites/{invite_id}, GET and PUT /notifications, GET /notifications/history, and POST /notifications/mark-read, all under /api/networks/{network_id}."
sidebar:
  label: Members and notifications
  order: 7
---

These endpoints live under `/api/networks/{network_id}`. Every endpoint needs a session, and `{network_id}` is validated before anything else runs. Every write on this page is gated by `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. The member, invite, and permission reads fail soft: when the eero cloud denies access, they return an empty result with `partial: true` instead of an error. For the CSRF header, error shapes, and rate limits, see the [REST API overview](/reference/api/overview/).

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | [`/api/networks/{network_id}/permissions`](#get-apinetworksnetwork_idpermissions) | Read your permissions and role. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/members`](#get-apinetworksnetwork_idmembers) | List the network's members. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/networks/{network_id}/members/{member_id}/promote`](#post-apinetworksnetwork_idmembersmember_idpromote) | Promote a member to admin. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/networks/{network_id}/admins/{user_id}`](#delete-apinetworksnetwork_idadminsuser_id) | Remove an admin. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/networks/{network_id}/pending-admin/cancel`](#post-apinetworksnetwork_idpending-admincancel) | Cancel all pending admin promotions. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/networks/{network_id}/invites`](#get-apinetworksnetwork_idinvites) | List pending invites. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/networks/{network_id}/invites`](#post-apinetworksnetwork_idinvites) | Create an invite. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/invites/{invite_id}`](#put-apinetworksnetwork_idinvitesinvite_id) | Rename a pending invite. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/networks/{network_id}/invites/{invite_id}`](#delete-apinetworksnetwork_idinvitesinvite_id) | Cancel a pending invite. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/networks/{network_id}/notifications`](#get-apinetworksnetwork_idnotifications) | Read notification settings and the unread flag. | <span class="api-tag api-tag--auth">session required</span> |
| `PUT` | [`/api/networks/{network_id}/notifications`](#put-apinetworksnetwork_idnotifications) | Change notification settings. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/networks/{network_id}/notifications/history`](#get-apinetworksnetwork_idnotificationshistory) | Read notification history. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/networks/{network_id}/notifications/mark-read`](#post-apinetworksnetwork_idnotificationsmark-read) | Mark notifications read. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |

## Reference

### GET /api/networks/{network_id}/permissions

<span class="api-tag api-tag--auth">session required</span>

Returns the signed-in account's permissions and role on the network.

Permission values that cannot be read as booleans are dropped, and `partial` is set to `true`. When the eero cloud denies access, or the response has an unexpected shape, the endpoint returns empty permissions with `partial: true`.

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
| `permissions` | object | Map of permission name to boolean. The names are the eero cloud's. |
| `role` | string or null | Your role on the network. |
| `partial` | boolean | `true` when anything was dropped or access was denied. |

```json
{
  "permissions": {},
  "role": "owner",
  "partial": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the access-denied fallback. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/permissions
```

### GET /api/networks/{network_id}/members

<span class="api-tag api-tag--auth">session required</span>

Lists the network's members. Each member is allowlisted to `name`, `role`, and `status`: email addresses and phone numbers are never returned.

A structured name (first and last) is joined into one string. Entries that are not objects are skipped, and fields that cannot be read are left `null`; either case sets `partial: true`. When the eero cloud denies access, or the response has an unexpected shape, the endpoint returns an empty list with `partial: true`.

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
| `members` | array | Each with `name`, `role`, `status` (all string or null). |
| `partial` | boolean | `true` when anything was dropped or access was denied. |

```json
{
  "members": [
    {"name": "Network owner", "role": "owner", "status": "active"}
  ],
  "partial": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the access-denied fallback. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/members
```

### POST /api/networks/{network_id}/members/{member_id}/promote

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Promotes a network member to admin. The write is never retried on failure.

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
| `member_id` | string | ID of the member to promote. |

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
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/members/YOUR-MEMBER-ID/promote \
  -H 'X-Requested-With: eero-ui'
```

### DELETE /api/networks/{network_id}/admins/{user_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Removes an admin from the network. The write is never retried on failure.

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
| `user_id` | string | ID of the admin to remove. |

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
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/admins/YOUR-USER-ID \
  -H 'X-Requested-With: eero-ui'
```

### POST /api/networks/{network_id}/pending-admin/cancel

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Cancels every pending admin-promotion invite for the network. The write is never retried on failure.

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
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/pending-admin/cancel \
  -H 'X-Requested-With: eero-ui'
```

### GET /api/networks/{network_id}/invites

<span class="api-tag api-tag--auth">session required</span>

Lists the network's pending invites. The invite URL (a join credential) and the raw invite ID are never returned; `id` is taken from the invite's resource URL and is what the `PUT` and `DELETE` endpoints expect.

When the eero cloud denies access (some accounts get a `403` here), or the response has an unexpected shape, the endpoint returns an empty list with `partial: true`.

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
| `invites` | array | Each with `id`, `role`, `status`, `created`, `expires` (all string or null). |
| `partial` | boolean | `true` when anything was dropped or access was denied. |

```json
{
  "invites": [
    {
      "id": "333",
      "role": "admin",
      "status": "pending",
      "created": "2026-01-01T00:00:00Z",
      "expires": "2026-01-08T00:00:00Z"
    }
  ],
  "partial": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the access-denied fallback. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/invites
```

### POST /api/networks/{network_id}/invites

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Creates an invite to the network. The response contains neither the invite URL nor an ID: list [`GET .../invites`](#get-apinetworksnetwork_idinvites) to find the new invite. The write is never retried on failure.

:::caution
Each call creates a join credential, so this endpoint has its own, tighter rate limit.
:::

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `2/minute` per client IP, scope `invite_create` |
| **CSRF header** | Required |
| **Success status** | `201 Created` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |

**Query parameters:** None.

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `role` | string | Yes | `owner` or `admin` (case-insensitive; surrounding whitespace ignored). Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `role` | string or null | Role of the new invite. |

```json
{
  "success": true,
  "role": "admin"
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `201` | Created. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `role must be one of ['admin', 'owner'].`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/invites \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"role": "admin"}'
```

### PUT /api/networks/{network_id}/invites/{invite_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Sets a nickname on a pending invite. The write is never retried on failure.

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
| `invite_id` | string | Invite ID from [`GET .../invites`](#get-apinetworksnetwork_idinvites). |

**Query parameters:** None.

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `nickname` | string | Yes | 1 to 64 bytes after stripping whitespace, no control characters. Unknown fields are ignored. |

**Response:** the invite, in the shape of one [`GET .../invites`](#get-apinetworksnetwork_idinvites) entry.

```json
{
  "id": "333",
  "role": "admin",
  "status": "pending",
  "created": "2026-01-01T00:00:00Z",
  "expires": "2026-01-08T00:00:00Z"
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `nickname is invalid.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/invites/333 \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"nickname": "Guest admin"}'
```

### DELETE /api/networks/{network_id}/invites/{invite_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Cancels a pending invite. The write is never retried on failure.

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
| `invite_id` | string | Invite ID. |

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
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/invites/333 \
  -H 'X-Requested-With: eero-ui'
```

### GET /api/networks/{network_id}/notifications

<span class="api-tag api-tag--auth">session required</span>

Returns the network's notification settings and whether there are unread notifications.

The two sources are read independently. A source that fails with an ordinary eero cloud error leaves its field empty or `null`; an expired session, an eero cloud rate limit, or a rejected client version still fails the whole request. Only boolean settings are returned.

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
| `settings` | object | Map of setting name to boolean. The names are the eero cloud's. |
| `has_unread` | boolean or null | Whether unread notifications exist; `null` when unknown. |

```json
{
  "settings": {"YOUR-SETTING-NAME": true},
  "has_unread": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, even when a source failed. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `429` | `eero rate limit hit. Try again shortly.` with a `Retry-After` header. |
| `503` | `The eero cloud rejected this client version; update eero-ui.` |

**Example**

```bash
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/notifications
```

### PUT /api/networks/{network_id}/notifications

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Changes one or more notification settings.

The handler reads the current settings first. Every key you send must already exist there. Your values are merged over the current settings; if nothing changes, the endpoint returns the current settings and the unread flag without writing. Otherwise it writes the merged settings and reads them back (`has_unread` is then `null`). The write is never retried on failure.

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
| `settings` | object | Yes | Map of existing setting name to boolean. Must not be empty. Unknown top-level fields are ignored. |

**Response:** the resulting settings, in the shape of [`GET .../notifications`](#get-apinetworksnetwork_idnotifications).

```json
{
  "settings": {"YOUR-SETTING-NAME": false},
  "has_unread": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.`; `settings must not be empty.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `Unknown notification setting(s): […].` (lists the unknown keys); or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/notifications \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"settings": {"YOUR-SETTING-NAME": false}}'
```

### GET /api/networks/{network_id}/notifications/history

<span class="api-tag api-tag--auth">session required</span>

Returns the network's notification history. Entries are the eero cloud's own shape, with sensitive keys removed.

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
| `timestamp` | string | No | none | ISO 8601 pagination cursor. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `history` | array of objects | History entries, passed through. |

```json
{
  "history": []
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `timestamp must be an ISO-8601 timestamp.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/notifications/history
```

### POST /api/networks/{network_id}/notifications/mark-read

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Marks the network's notifications as read. The write is never retried on failure.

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
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/notifications/mark-read \
  -H 'X-Requested-With: eero-ui'
```
