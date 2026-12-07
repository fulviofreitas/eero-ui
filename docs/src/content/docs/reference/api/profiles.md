---
title: Profiles API
description: "List, read, create, rename, pause, and delete profiles, assign devices, read profile insights, manage scheduled pauses and bedtime, and read or set blocked applications and content filters: GET and POST /api/profiles, GET, PATCH, and DELETE /api/profiles/{profile_id}, POST /api/profiles/{profile_id}/pause, /unpause, /assign-devices, /remove-devices, and /bedtime, GET /api/profiles/{profile_id}/insights, GET, POST, and DELETE /api/profiles/{profile_id}/schedules, PUT and DELETE /api/profiles/{profile_id}/schedules/{schedule_id}, GET and PUT /api/profiles/{profile_id}/blocked-applications, GET /api/profiles/{profile_id}/dns-policies, and PUT /api/profiles/{profile_id}/content-filters."
sidebar:
  label: Profiles
  order: 12
---

These endpoints live under `/api/profiles`. A profile groups devices so you can pause them together, schedule pauses, and apply filters. Every endpoint needs a session, and `{profile_id}` is validated before anything else runs.

Creating and deleting profiles and every schedule endpoint are always available. Pause, unpause, rename, device assignment, blocked applications, and content filters are gated by `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. Every write on this page shares one rate-limit bucket: `10/minute` per client IP, scope `experimental_writes`, shared with the other routes in that scope. For the CSRF header, error shapes, and rate limits, see the [REST API overview](/reference/api/overview/).

## Choosing the network

Profile paths do not contain a network ID. Every endpoint on this page accepts an optional `network_id` query parameter and falls back to the preferred network, then to the account's first network, as described in [Choosing the network](/reference/api/devices/#choosing-the-network) on the Devices page. The same errors apply: `400` `Invalid network_id.`, `400` `No network available. Please specify network_id.`, and `401` `Session expired. Please log in again.` without a `reason` field.

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | [`/api/profiles`](#get-apiprofiles) | List the profiles on the network. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/profiles`](#post-apiprofiles) | Create a profile. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `GET` | [`/api/profiles/{profile_id}`](#get-apiprofilesprofile_id) | Read one profile. | <span class="api-tag api-tag--auth">session required</span> |
| `PATCH` | [`/api/profiles/{profile_id}`](#patch-apiprofilesprofile_id) | Rename a profile. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `DELETE` | [`/api/profiles/{profile_id}`](#delete-apiprofilesprofile_id) | Delete a profile. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `POST` | [`/api/profiles/{profile_id}/pause`](#post-apiprofilesprofile_idpause) | Pause internet access for the profile. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/profiles/{profile_id}/unpause`](#post-apiprofilesprofile_idunpause) | Resume internet access for the profile. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/profiles/{profile_id}/assign-devices`](#post-apiprofilesprofile_idassign-devices) | Move devices into the profile. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/profiles/{profile_id}/remove-devices`](#post-apiprofilesprofile_idremove-devices) | Take devices out of the profile. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/profiles/{profile_id}/insights`](#get-apiprofilesprofile_idinsights) | Read the profile's insights time series. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/profiles/{profile_id}/schedules`](#get-apiprofilesprofile_idschedules) | List the profile's scheduled pauses. | <span class="api-tag api-tag--auth">session required</span> |
| `POST` | [`/api/profiles/{profile_id}/schedules`](#post-apiprofilesprofile_idschedules) | Create a scheduled pause. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `DELETE` | [`/api/profiles/{profile_id}/schedules`](#delete-apiprofilesprofile_idschedules) | Delete every scheduled pause. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `PUT` | [`/api/profiles/{profile_id}/schedules/{schedule_id}`](#put-apiprofilesprofile_idschedulesschedule_id) | Update a scheduled pause. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `DELETE` | [`/api/profiles/{profile_id}/schedules/{schedule_id}`](#delete-apiprofilesprofile_idschedulesschedule_id) | Delete one scheduled pause. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `POST` | [`/api/profiles/{profile_id}/bedtime`](#post-apiprofilesprofile_idbedtime) | Create a bedtime scheduled pause. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> |
| `GET` | [`/api/profiles/{profile_id}/blocked-applications`](#get-apiprofilesprofile_idblocked-applications) | Read the blocked applications. | <span class="api-tag api-tag--auth">session required</span> |
| `PUT` | [`/api/profiles/{profile_id}/blocked-applications`](#put-apiprofilesprofile_idblocked-applications) | Set the blocked applications. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/profiles/{profile_id}/dns-policies`](#get-apiprofilesprofile_iddns-policies) | Read the content-filter flags. | <span class="api-tag api-tag--auth">session required</span> |
| `PUT` | [`/api/profiles/{profile_id}/content-filters`](#put-apiprofilesprofile_idcontent-filters) | Change content-filter flags. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |

## Profile response

The list, read, create, and rename endpoints return profiles in this shape.

| Field | Type | Description |
|---|---|---|
| `id` | string or null | Profile ID, taken from the resource URL. |
| `url` | string or null | Profile resource URL in the eero cloud. |
| `name` | string | Profile name (empty string when missing). |
| `paused` | boolean | Whether internet access is paused. |
| `device_count` | integer | Number of devices in `devices`. |
| `device_ids` | array of strings | IDs of the profile's devices. |
| `devices` | array | The profile's devices (fields below). |
| `devices[].id` | string or null | Device ID, taken from the device URL. |
| `devices[].url` | string or null | Device resource URL. |
| `devices[].mac` | string or null | MAC address. |
| `devices[].nickname` | string or null | Nickname. |
| `devices[].hostname` | string or null | Hostname. |
| `devices[].display_name` | string or null | Display name, else nickname, else hostname. |
| `devices[].manufacturer` | string or null | Manufacturer. |
| `devices[].connected` | boolean | Whether the device is connected. |
| `devices[].wireless` | boolean | Whether the device is wireless. |
| `devices[].paused` | boolean | Whether the device is paused. |

```json
{
  "id": "YOUR-PROFILE-ID",
  "url": "/2.2/networks/YOUR-NETWORK-ID/profiles/YOUR-PROFILE-ID",
  "name": "Kids",
  "paused": false,
  "device_count": 1,
  "device_ids": ["YOUR-DEVICE-ID"],
  "devices": [
    {
      "id": "YOUR-DEVICE-ID",
      "url": "/2.2/networks/YOUR-NETWORK-ID/devices/YOUR-DEVICE-ID",
      "mac": "00:00:5e:00:53:10",
      "nickname": "Tablet",
      "hostname": null,
      "display_name": "Tablet",
      "manufacturer": null,
      "connected": true,
      "wireless": true,
      "paused": false
    }
  ]
}
```

## Schedule fields

Scheduled pauses are returned in this shape:

| Field | Type | Description |
|---|---|---|
| `id` | string or null | Schedule ID, taken from the schedule's resource URL. |
| `name` | string or null | Schedule name. |
| `days` | array of strings | Capitalized full day names, such as `Monday`. |
| `start` | string or null | Start time, `HH:MM`. |
| `end` | string or null | End time, `HH:MM`. |
| `enabled` | boolean | Whether the schedule is active (`true` when not reported). |

The schedule write endpoints validate their input and reject it with `422`:

- `name`: 1 to 64 bytes after stripping whitespace, no control characters (`name must be 1-64 bytes, no control characters.`).
- `days`: a non-empty list of distinct full day names in any case, such as `monday` or `Monday`; they are sent as capitalized names. Abbreviations are not accepted here. Messages: `days must not be empty.`, `days must be a subset of [...]` (the list shows the seven capitalized day names), and `days must not contain duplicates.`
- Times: `HH:MM` on a 24-hour clock. The message names the field, for example `start must be HH:MM (24-hour).` or `start_time must be HH:MM (24-hour).`

`{schedule_id}` is not checked for format. It is looked up in the profile's schedule list, and an ID that is not there returns `404` `Schedule not found.`

## Reference

### GET /api/profiles

<span class="api-tag api-tag--auth">session required</span>

Lists the profiles on the network.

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

**Response:** an array of [profiles](#profile-response).

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/profiles?network_id=YOUR-NETWORK-ID'
```

### POST /api/profiles

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Creates a profile with the given name and returns it. The name is stripped of surrounding whitespace before it is sent.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
| **CSRF header** | Required |
| **Success status** | `201 Created` |

**Path parameters:** None.

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network to create the profile on. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | Profile name; must not be blank. Unknown fields are ignored. |

**Response:** the new [profile](#profile-response).

**Status codes**

| Status | Meaning |
|---|---|
| `201` | Created. |
| `400` | `Profile name cannot be empty`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | FastAPI validation error, for example a missing `name`. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/profiles?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"name": "Kids"}'
```

### GET /api/profiles/{profile_id}

<span class="api-tag api-tag--auth">session required</span>

Returns one profile, including its devices.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |
| `refresh` | boolean | No | `false` | Bypass the eero-api read cache. |

**Request body:** None.

**Response:** a [profile](#profile-response).

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID?network_id=YOUR-NETWORK-ID'
```

### PATCH /api/profiles/{profile_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Renames a profile and returns it. The name is stripped of surrounding whitespace before it is sent.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | New name; must not be blank. Unknown fields are ignored. |

**Response:** the renamed [profile](#profile-response).

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Profile name cannot be empty`; `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | FastAPI validation error, for example a missing `name`. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PATCH 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"name": "Kids"}'
```

### DELETE /api/profiles/{profile_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Deletes a profile. Its devices stay on the network but are no longer assigned to any profile.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `profile_id` | string | The profile ID from the path. |
| `action` | string | `delete`. |
| `message` | string or null | `Profile deleted. Assigned devices are now unassigned.` or `Failed to delete profile.` |

```json
{
  "success": true,
  "profile_id": "YOUR-PROFILE-ID",
  "action": "delete",
  "message": "Profile deleted. Assigned devices are now unassigned."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui'
```

### POST /api/profiles/{profile_id}/pause

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Pauses internet access for every device in the profile.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `profile_id` | string | The profile ID from the path. |
| `action` | string | `pause`. |
| `message` | string or null | `Internet access paused for this profile.` or `Failed to pause profile.` |

```json
{
  "success": true,
  "profile_id": "YOUR-PROFILE-ID",
  "action": "pause",
  "message": "Internet access paused for this profile."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/pause?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui'
```

### POST /api/profiles/{profile_id}/unpause

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Resumes internet access for every device in the profile.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body:** None.

**Response:** the same fields as [pause](#post-apiprofilesprofile_idpause), with `action` `unpause` and `message` `Internet access resumed for this profile.` or `Failed to unpause profile.`

```json
{
  "success": true,
  "profile_id": "YOUR-PROFILE-ID",
  "action": "unpause",
  "message": "Internet access resumed for this profile."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/unpause?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui'
```

### POST /api/profiles/{profile_id}/assign-devices

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Moves devices into the profile. The devices already in the profile stay in it.

A device belongs to at most one profile, and the eero cloud replaces a profile's whole device list on every write. So the handler does the following:

1. It reads the network's devices to map each requested device ID to its URL, and skips IDs it cannot find. When it finds none of them, it returns `404` and writes nothing.
2. It reads every profile on the network. Each other profile that lists a moved device is rewritten once without that device, keeping the rest of its devices.
3. It reads the target profile and writes it once with its current devices plus the moved ones.

Devices are compared by ID, so two spellings of one device URL never produce a duplicate entry. A profile whose list would not change isn't written. The handler reads every list it needs before it writes anything. If a list can't be read, it returns `502` and writes nothing.

If the target write fails after other profiles were rewritten, the handler writes those profiles back before it returns the error, so the device isn't left without a profile. That restore is best effort, and a failed restore is logged. Every membership change on a network, here and in `remove-devices`, holds one per-network lock, so two overlapping changes can't undo each other. `assigned_count` counts the requested devices that were found.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `device_ids` | array of strings | Yes | Device IDs to move into the profile, at most 100. An empty list is a no-op. Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Always `true` on a `200`. |
| `profile_id` | string | The profile ID from the path. |
| `assigned_count` | integer | Requested devices found on the network. |
| `message` | string or null | `Successfully assigned <assigned_count> device(s) to profile.` |

```json
{
  "success": true,
  "profile_id": "YOUR-PROFILE-ID",
  "assigned_count": 2,
  "message": "Successfully assigned 2 device(s) to profile."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `404` | `None of the devices were found on this network.` |
| `422` | FastAPI validation error, for example a missing `device_ids`; `device_ids must have at most 100 entries.`; `device_ids entries must be valid identifiers.` |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `502` | `The profile's current device list is unknown; not changing it.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/assign-devices?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"device_ids": ["YOUR-DEVICE-ID"]}'
```

### POST /api/profiles/{profile_id}/remove-devices

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Takes devices out of the profile, which leaves them with no profile. The profile's other devices stay in it.

The handler reads the profile's current devices and writes the list once without the given devices. When the profile lists none of them, it writes nothing and returns `removed_count: 0`. When the profile's current list can't be read, it returns `502` instead of writing blind.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `device_ids` | array of strings | Yes | Device IDs to take out of the profile, at most 100. An empty list is a no-op. Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Always `true` on a `200`. |
| `profile_id` | string | The profile ID from the path. |
| `removed_count` | integer | Devices that the profile listed and no longer does. |
| `message` | string or null | `Removed <removed_count> device(s) from the profile.`, or `The profile did not list these devices.` |

```json
{
  "success": true,
  "profile_id": "YOUR-PROFILE-ID",
  "removed_count": 1,
  "message": "Removed 1 device(s) from the profile."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | FastAPI validation error, for example a missing `device_ids`; `device_ids must have at most 100 entries.`; `device_ids entries must be valid identifiers.` |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `502` | `The profile's current device list is unknown; not changing it.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/remove-devices?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"device_ids": ["YOUR-DEVICE-ID"]}'
```

### GET /api/profiles/{profile_id}/insights

<span class="api-tag api-tag--auth">session required</span>

Returns one profile's insights time series for one insight type. It takes the same parameters, applies the same [time-window rules](/reference/api/insights-and-usage/#time-windows), and returns the same `series` shape as [`GET /api/networks/{network_id}/insights`](/reference/api/insights-and-usage/#get-apinetworksnetwork_idinsights). It needs an eero Plus or eero Secure subscription.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `start` | string | Yes | none | ISO 8601 window start. |
| `end` | string | Yes | none | ISO 8601 window end. |
| `insight_type` | string | Yes | none | `adblock`, `blocked`, or `inspected`. |
| `cadence` | string | No | `daily` | `daily` or `hourly`. |
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `series` | array | Each with `insight_type` (string or null), `sum` (number or null), and `values` (array of `{time, value}`, both nullable). |

```json
{
  "series": [
    {
      "insight_type": "blocked",
      "sum": 3.0,
      "values": [
        {"time": "2026-01-01T00:00:00Z", "value": 1.0},
        {"time": "2026-01-02T00:00:00Z", "value": 2.0}
      ]
    }
  ]
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.`; a [time-window](/reference/api/insights-and-usage/#time-windows) error. |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `422` | `insight_type must be one of ['adblock', 'blocked', 'inspected'].`; `cadence must be one of ['daily', 'hourly'].`; or a FastAPI validation error for a missing parameter. |
| `500` | `Internal server error` when one timestamp has a UTC offset and the other does not. |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/insights?network_id=YOUR-NETWORK-ID&start=2026-01-01T00:00:00Z&end=2026-01-08T00:00:00Z&insight_type=blocked'
```

### GET /api/profiles/{profile_id}/schedules

<span class="api-tag api-tag--auth">session required</span>

Lists the profile's scheduled pauses.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body:** None.

**Response:** an array of [schedules](#schedule-fields).

```json
[
  {
    "id": "YOUR-SCHEDULE-ID",
    "name": "School nights",
    "days": ["Monday", "Tuesday", "Wednesday", "Thursday"],
    "start": "21:00",
    "end": "07:00",
    "enabled": true
  }
]
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/schedules?network_id=YOUR-NETWORK-ID'
```

### POST /api/profiles/{profile_id}/schedules

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Creates a scheduled pause and returns it.

The eero cloud does not return the new schedule, so the handler reads the schedule list before and after the write and returns the entry that appeared, preferring one that matches the requested values. If it cannot find one, it returns the requested values with `id: null`, still with `201`; read the list again to get the ID. The write is never retried.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
| **CSRF header** | Required |
| **Success status** | `201 Created` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | Schedule name. See [schedule fields](#schedule-fields). |
| `days` | array of strings | Yes | Day names. |
| `start` | string | Yes | Start time, `HH:MM`. |
| `end` | string | Yes | End time, `HH:MM`. |
| `enabled` | boolean | No | Default `true`. |

Unknown fields are ignored.

**Response:** the new [schedule](#schedule-fields).

```json
{
  "id": "YOUR-SCHEDULE-ID",
  "name": "School nights",
  "days": ["Monday", "Tuesday", "Wednesday", "Thursday"],
  "start": "21:00",
  "end": "07:00",
  "enabled": true
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `201` | Created. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | A [schedule field](#schedule-fields) error; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/schedules?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"name": "School nights", "days": ["monday", "tuesday", "wednesday", "thursday"], "start": "21:00", "end": "07:00"}'
```

### DELETE /api/profiles/{profile_id}/schedules

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Deletes every scheduled pause on the profile, one request per schedule. A partial failure is not retried; the response reports `success: false` when any deletion did not succeed.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | `true` when every deletion succeeded, or when there was nothing to delete. |
| `deleted_count` | integer | Number of deletions attempted. |

```json
{
  "success": true,
  "deleted_count": 2
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/schedules?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui'
```

### PUT /api/profiles/{profile_id}/schedules/{schedule_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Updates a scheduled pause. Send only the fields you want to change.

The handler looks the schedule up first. If no supplied field differs from the stored value, it returns the stored schedule without writing. After a write it reads the schedule back; if the read-back no longer shows it, the response combines the stored values with the ones you sent. The write is never retried.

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
| `profile_id` | string | Profile ID. |
| `schedule_id` | string | Schedule ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | No | Schedule name. See [schedule fields](#schedule-fields). |
| `days` | array of strings | No | Day names. |
| `start` | string | No | Start time, `HH:MM`. |
| `end` | string | No | End time, `HH:MM`. |
| `enabled` | boolean | No | Whether the schedule is active. |

Unknown fields are ignored.

**Response:** the [schedule](#schedule-fields) after the update.

```json
{
  "id": "YOUR-SCHEDULE-ID",
  "name": "School nights",
  "days": ["Monday", "Tuesday", "Wednesday", "Thursday"],
  "start": "21:30",
  "end": "07:00",
  "enabled": true
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `404` | `Schedule not found.` |
| `422` | A [schedule field](#schedule-fields) error; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `500` | `Resolved schedule entry is invalid.` (an internal consistency check failed). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/schedules/YOUR-SCHEDULE-ID?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"start": "21:30"}'
```

### DELETE /api/profiles/{profile_id}/schedules/{schedule_id}

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Deletes one scheduled pause. The handler looks the schedule up first. The write is never retried.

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
| `profile_id` | string | Profile ID. |
| `schedule_id` | string | Schedule ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |
| `schedule_id` | string | The schedule ID from the path. |

```json
{
  "success": true,
  "schedule_id": "YOUR-SCHEDULE-ID"
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `404` | `Schedule not found.` |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `500` | `Resolved schedule entry is invalid.` (an internal consistency check failed). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X DELETE 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/schedules/YOUR-SCHEDULE-ID?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui'
```

### POST /api/profiles/{profile_id}/bedtime

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span>

Creates a scheduled pause named `Bedtime`. When you omit `days`, it applies to all seven days. The new schedule is located the same way as for [creating a schedule](#post-apiprofilesprofile_idschedules), including the `id: null` fallback. The write is never retried.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `10/minute` per client IP, scope `experimental_writes` |
| **CSRF header** | Required |
| **Success status** | `201 Created` |

**Path parameters**

| Name | Type | Description |
|---|---|---|
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `start_time` | string | Yes | Start time, `HH:MM`. |
| `end_time` | string | Yes | End time, `HH:MM`. |
| `days` | array of strings | No | Day names; all seven days when omitted. See [schedule fields](#schedule-fields). |

Unknown fields are ignored.

**Response:** the new [schedule](#schedule-fields).

```json
{
  "id": "YOUR-SCHEDULE-ID",
  "name": "Bedtime",
  "days": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  "start": "22:00",
  "end": "06:30",
  "enabled": true
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `201` | Created. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | `start_time must be HH:MM (24-hour).`; `end_time must be HH:MM (24-hour).`; a `days` error from [schedule fields](#schedule-fields); or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/bedtime?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"start_time": "22:00", "end_time": "06:30"}'
```

### GET /api/profiles/{profile_id}/blocked-applications

<span class="api-tag api-tag--auth">session required</span>

Returns the applications blocked for the profile. It needs an eero Plus or eero Secure subscription.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `applications` | array | The eero cloud's `applications` list, passed through unchanged; empty when it is not a list. |

```json
{
  "applications": ["YOUR-APPLICATION-ID"]
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/blocked-applications?network_id=YOUR-NETWORK-ID'
```

### PUT /api/profiles/{profile_id}/blocked-applications

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Replaces the profile's blocked-application list. It needs an eero Plus or eero Secure subscription. The response is the eero cloud's `applications` list when it returns one, otherwise the list you sent. The write is never retried.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `applications` | array of strings | Yes | Application identifiers, at most 100. Each must be a well-formed identifier. Unknown fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `applications` | array | The blocked applications after the write. |

```json
{
  "applications": ["YOUR-APPLICATION-ID"]
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `applications must have at most 100 entries.`; `applications entries must be valid identifiers.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/blocked-applications?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"applications": ["YOUR-APPLICATION-ID"]}'
```

### GET /api/profiles/{profile_id}/dns-policies

<span class="api-tag api-tag--auth">session required</span>

Returns the profile's content-filter flags and whether content filtering is available and switched on for the network.

The handler reads the network and the profile's DNS policies. Every flag in `available_flags` appears in `filters`, `null` when the eero cloud does not report it. `capable` means the network supports unified content filters; `dns_policies_enabled` means they are actually switched on. You can change flags only when `dns_policies_enabled` is `true`.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `profile_id` | string | The profile ID from the path. |
| `filters` | object | Flag name to `true`, `false`, or `null`. |
| `is_content_filters_set` | boolean or null | Whether content filters have been set for the profile. |
| `dns_policies_enabled` | boolean or null | Whether DNS policies are switched on for the network. |
| `capable` | boolean or null | Whether the network supports unified content filters. |
| `available_flags` | array of strings | The ten flags, sorted: `block_gaming_content`, `block_illegal_content`, `block_messaging_content`, `block_pornographic_content`, `block_shopping_content`, `block_social_content`, `block_streaming_content`, `block_violent_content`, `safe_search_enabled`, `youtube_restricted`. |

```json
{
  "profile_id": "YOUR-PROFILE-ID",
  "filters": {
    "block_gaming_content": false,
    "block_illegal_content": true,
    "block_messaging_content": false,
    "block_pornographic_content": true,
    "block_shopping_content": false,
    "block_social_content": false,
    "block_streaming_content": false,
    "block_violent_content": true,
    "safe_search_enabled": true,
    "youtube_restricted": null
  },
  "is_content_filters_set": true,
  "dns_policies_enabled": true,
  "capable": true,
  "available_flags": [
    "block_gaming_content",
    "block_illegal_content",
    "block_messaging_content",
    "block_pornographic_content",
    "block_shopping_content",
    "block_social_content",
    "block_streaming_content",
    "block_violent_content",
    "safe_search_enabled",
    "youtube_restricted"
  ]
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/dns-policies?network_id=YOUR-NETWORK-ID'
```

### PUT /api/profiles/{profile_id}/content-filters

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Changes some of the profile's content-filter flags. It needs an eero Plus or eero Secure subscription.

The handler first checks the network: when DNS policies are not switched on, it returns `409` `dns_policies_disabled` without writing, because the eero cloud would accept the change and apply nothing. It then reads the current flags and sends only the ones that differ. When nothing differs, it returns `changed: false` without writing. After a write it reads the flags back and sets `applied` to whether every sent flag now has the requested value. The write is never retried.

:::caution[Effect not characterized]
What this write does on the network beyond the flags, including whether eeros restart, is not known. A `success: true` response does not prove the change took effect; check `applied`.
:::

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | No | see [Choosing the network](#choosing-the-network) | Network the profile belongs to. |

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `filters` | object | Yes | Flag name to a JSON boolean (strings and numbers are rejected). Must not be empty. Keys must come from `available_flags` in [`GET .../dns-policies`](#get-apiprofilesprofile_iddns-policies). Unknown top-level fields are ignored. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success (`true` in the no-op case). |
| `changed` | boolean | `false` when no flag differed and nothing was written. |
| `applied` | boolean | Whether the read-back shows every requested value (`true` in the no-op case). |
| `filters` | object | All ten flags after the write, `true`, `false`, or `null`. |

```json
{
  "success": true,
  "changed": true,
  "applied": true,
  "filters": {
    "block_gaming_content": true,
    "block_illegal_content": true,
    "block_messaging_content": false,
    "block_pornographic_content": true,
    "block_shopping_content": false,
    "block_social_content": false,
    "block_streaming_content": false,
    "block_violent_content": true,
    "safe_search_enabled": true,
    "youtube_restricted": null
  }
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success, including the no-op case. Check `applied`. |
| `400` | `Invalid profile_id.`; `Invalid network_id.`; `No network available. Please specify network_id.` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `409` | `{"type": "dns_policies_disabled", "detail": "DNS policies are not enabled on this network, so content filters cannot be changed."}` |
| `422` | FastAPI validation error. Its message includes `filters must not be empty` or `unknown filter flag(s): <flags>; allowed: <flags>` when those checks fail. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/profiles/YOUR-PROFILE-ID/content-filters?network_id=YOUR-NETWORK-ID' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"filters": {"block_gaming_content": true}}'
```
