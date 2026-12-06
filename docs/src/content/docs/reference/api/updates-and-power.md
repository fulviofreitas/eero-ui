---
title: Updates, power saving, and Thread API
description: "Apply a pending firmware update, set the preferred update hour, change power saving and manage its schedules, and change or regenerate Thread settings: POST /api/networks/{network_id}/updates/apply, PUT /updates/preferred-hour, PUT /power-saving, GET and POST /power-saving/schedules, PUT and DELETE /power-saving/schedules/{schedule_id}, PUT /thread, and POST /thread/regenerate, all under /api/networks/{network_id}."
sidebar:
  label: Updates, power, and Thread
  order: 8
---

These endpoints live under `/api/networks/{network_id}`. Every endpoint needs a session, and `{network_id}` is validated before anything else runs. Applying a firmware update restarts every eero. The power-saving schedule endpoints are always available; every other write on this page is gated by `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. To read the pending update and the current Thread state, use [`GET /api/networks/{network_id}/security`](/reference/api/wifi-and-security/#get-apinetworksnetwork_idsecurity); for the current power-saving flags, use [`GET /api/networks/{network_id}/advanced`](/reference/api/lan-and-dhcp/#get-apinetworksnetwork_idadvanced). For the CSRF header, error shapes, and rate limits, see the [REST API overview](/reference/api/overview/).

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `POST` | [`/api/networks/{network_id}/updates/apply`](#post-apinetworksnetwork_idupdatesapply) | Apply a pending firmware update to every eero. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> <span class="api-tag api-tag--reboot">restarts mesh</span> |
| `PUT` | [`/api/networks/{network_id}/updates/preferred-hour`](#put-apinetworksnetwork_idupdatespreferred-hour) | Set the hour updates are applied. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/networks/{network_id}/power-saving`](#put-apinetworksnetwork_idpower-saving) | Turn power saving or its schedule on or off. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/networks/{network_id}/power-saving/schedules`](#get-apinetworksnetwork_idpower-savingschedules) | List power-saving schedules. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/networks/{network_id}/power-saving/schedules`](#post-apinetworksnetwork_idpower-savingschedules) | Create a power-saving schedule. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `PUT` | [`/api/networks/{network_id}/power-saving/schedules/{schedule_id}`](#put-apinetworksnetwork_idpower-savingschedulesschedule_id) | Update a power-saving schedule. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `DELETE` | [`/api/networks/{network_id}/power-saving/schedules/{schedule_id}`](#delete-apinetworksnetwork_idpower-savingschedulesschedule_id) | Delete a power-saving schedule. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `PUT` | [`/api/networks/{network_id}/thread`](#put-apinetworksnetwork_idthread) | Turn Thread or credential syncing on or off. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/networks/{network_id}/thread/regenerate`](#post-apinetworksnetwork_idthreadregenerate) | Regenerate Thread credentials. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |

## Schedule fields

The power-saving schedule endpoints share these rules, each rejected with `422`:

- `name`: 1 to 64 bytes after stripping whitespace, no control characters (`name must be 1-64 bytes, no control characters.`).
- `days`: a non-empty list of distinct day names. Full names (`Monday` to `Sunday`) and three-letter abbreviations (`mon` to `sun`) are accepted in any case; they are sent to the eero cloud as capitalized full names. Messages: `days must be a non-empty list of at most 7 day names.`, `days must be day names (Monday..Sunday, any case; mon..sun also accepted).`, `days must not contain duplicates.`
- `start_time`, `end_time`: `HH:MM` on a 24-hour clock (`start_time must be HH:MM (24-hour).`, `end_time must be HH:MM (24-hour).`).

Schedules in responses are the eero cloud's own objects, with sensitive keys removed and `days` returned as capitalized full names.

## Reference

### POST /api/networks/{network_id}/updates/apply

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> <span class="api-tag api-tag--reboot">restarts mesh</span>

Applies a pending firmware update to every eero on the network.

The handler refuses with `409` when this server applied an update to the same network in the last 30 minutes (an in-memory cooldown that a restart forgets). It then reads the network's update status: it refuses with `409` when the status shows an update already in progress, or when no update is pending. Only then does it send the update. The cooldown starts only after a successful apply.

:::danger[Restarts every eero]
Applying an update restarts every eero on the network and interrupts every client's connection. The response reports `reboot_expected: true` and `scope: "all_nodes"`.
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

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | Always `true`. |
| `reboot_expected` | boolean | Always `true`. |
| `scope` | string | Always `all_nodes`. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "scope": "all_nodes"
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The update was sent. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `409` | `{"type": "update_in_progress", "detail": "An update was already applied for this network recently."}`; `{"type": "update_in_progress", "detail": "An update is already in progress for this network."}`; `{"type": "no_update_available", "detail": "No update is pending."}` |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/updates/apply \
  -H 'X-Requested-With: eero-ui'
```

### PUT /api/networks/{network_id}/updates/preferred-hour

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Sets the hour of day, in the network's time zone, at which firmware updates are applied. Nothing restarts: the setting only moves future updates.

The handler reads the current preferred hour first and returns `changed: false` without writing on a match. An unreadable current value always writes.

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
| `hour` | integer | Yes | `0` to `23`. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when the hour already matched. |
| `reboot_expected` | boolean | Always `false`. |
| `hour` | integer | The resulting hour. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": false,
  "hour": 3
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `hour` missing or outside `0` to `23` (FastAPI validation error). |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/updates/preferred-hour \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"hour": 3}'
```

### PUT /api/networks/{network_id}/power-saving

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Turns power saving on or off, turns its schedule on or off, or both.

The handler reads the current values from the network record's `power_saving` object and returns `changed: false` without writing when every supplied value already matches.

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
| `enable` | boolean or null | No | Power saving on or off. |
| `schedule_enabled` | boolean or null | No | Power-saving schedule on or off. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when nothing was written. |
| `reboot_expected` | boolean | Always `true`. |
| `enable` | boolean or null | The resulting power-saving value. |
| `schedule_enabled` | boolean or null | The resulting schedule value. |

```json
{
  "success": true,
  "changed": true,
  "reboot_expected": true,
  "enable": true,
  "schedule_enabled": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `At least one of enable or schedule_enabled must be provided.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 2 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/power-saving \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enable": true}'
```

### GET /api/networks/{network_id}/power-saving/schedules

<span class="api-tag api-tag--auth">session required</span>

Lists the network's power-saving schedules. See [schedule fields](#schedule-fields) for how entries are returned.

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
| `schedules` | array of objects | Schedules in the eero cloud's shape, for example with `name`, `days`, `start_time`, `end_time`, `enabled`. |

```json
{
  "schedules": [
    {
      "name": "Overnight",
      "days": ["Monday", "Tuesday"],
      "start_time": "23:00",
      "end_time": "06:00",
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
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/power-saving/schedules
```

### POST /api/networks/{network_id}/power-saving/schedules

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Creates a power-saving schedule. This write is not gated; it shares the `experimental_writes` rate-limit scope.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` (shared with the other routes in that scope) |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |

**Query parameters:** None.

**Request body:** see [schedule fields](#schedule-fields). Unknown fields are ignored.

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | Schedule name. |
| `days` | array of strings | Yes | Days the schedule runs. |
| `start_time` | string | Yes | `HH:MM`. |
| `end_time` | string | Yes | `HH:MM`. |
| `enabled` | boolean | No | Defaults to `true`. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `schedule` | object or null | The created schedule as the eero cloud returns it. |

```json
{
  "success": true,
  "schedule": {
    "name": "Overnight",
    "days": ["Monday", "Tuesday"],
    "start_time": "23:00",
    "end_time": "06:00",
    "enabled": true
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
| `422` | A [schedule field](#schedule-fields) rule failed; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/power-saving/schedules \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"name": "Overnight", "days": ["mon", "tue"], "start_time": "23:00", "end_time": "06:00"}'
```

### PUT /api/networks/{network_id}/power-saving/schedules/{schedule_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Updates a power-saving schedule. Only the fields you supply change. This write is not gated.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |
| `schedule_id` | string | Schedule ID. Validated by the handler. |

**Query parameters:** None.

**Request body:** provide at least one field; see [schedule fields](#schedule-fields). Unknown fields are ignored.

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string or null | No | Schedule name. |
| `days` | array of strings or null | No | Days the schedule runs. |
| `start_time` | string or null | No | `HH:MM`. |
| `end_time` | string or null | No | `HH:MM`. |
| `enabled` | boolean or null | No | On or off. |

**Response:** same shape as the create response.

```json
{
  "success": true,
  "schedule": {
    "name": "Overnight",
    "days": ["Monday", "Tuesday"],
    "start_time": "22:30",
    "end_time": "06:00",
    "enabled": true
  }
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `Invalid schedule_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | `At least one field must be provided.`; a [schedule field](#schedule-fields) rule failed; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/power-saving/schedules/YOUR-SCHEDULE-ID \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"start_time": "22:30"}'
```

### DELETE /api/networks/{network_id}/power-saving/schedules/{schedule_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Deletes a power-saving schedule. This write is not gated.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `network_id` | string | Network ID. |
| `schedule_id` | string | Schedule ID. Validated by the handler. |

**Query parameters:** None.

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `schedule` | null | Always `null`. |

```json
{
  "success": true,
  "schedule": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `Invalid schedule_id.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE http://localhost:8000/api/networks/YOUR-NETWORK-ID/power-saving/schedules/YOUR-SCHEDULE-ID \
  -H 'X-Requested-With: eero-ui'
```

### PUT /api/networks/{network_id}/thread

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Turns Thread on or off, and optionally turns Thread credential syncing on or off.

The handler reads the current Thread state first and returns `changed: false` without writing when nothing would change. After a write it reads the state back. Thread credentials are never returned. The write is never retried on failure.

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

**Request body:** unknown fields are ignored.

| Field | Type | Required | Description |
|---|---|---|---|
| `enabled` | boolean | Yes | Thread on or off. |
| `enable_credential_syncing` | boolean or null | No | Credential syncing on or off. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `changed` | boolean | `false` when nothing was written. |
| `thread` | object or null | `enabled`, `name`, `channel`, `pan_id`. |

```json
{
  "success": true,
  "changed": true,
  "thread": {"enabled": true, "name": null, "channel": 15, "pan_id": null}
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
curl -X PUT http://localhost:8000/api/networks/YOUR-NETWORK-ID/thread \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"enabled": true}'
```

### POST /api/networks/{network_id}/thread/regenerate

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Regenerates the network's Thread credentials. Every call regenerates them; there is no no-op check. The new credentials are never returned. The write is never retried on failure.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `1/minute` per client IP, scope `thread_regenerate` |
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
| `429` | `Rate limit exceeded: 1 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/thread/regenerate \
  -H 'X-Requested-With: eero-ui'
```
