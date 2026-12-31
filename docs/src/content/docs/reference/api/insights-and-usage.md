---
title: Insights and data usage API
description: "Read a network's security insights, data usage (network, breakdown, per device, per eero, per profile), app events, channel scan, and Wi-Fi channel utilization: GET /api/networks/{network_id}/insights, /data-usage, /data-usage/breakdown, /data-usage/devices, /data-usage/devices/{device_mac}, /data-usage/eeros/summary, /data-usage/eeros/{eero_id}, /data-usage/profiles/{profile_id}, /events, /scan, and /channel-utilization."
sidebar:
  label: Insights and data usage
  order: 9
---

These read-only endpoints live under `/api/networks/{network_id}`. Every endpoint needs a session, and `{network_id}` (plus `{eero_id}` or `{profile_id}` where present) is validated before anything else runs. Insights and every data-usage endpoint need an eero Plus or Secure subscription; without one, the eero cloud answers `402` with `type: premium_required`. Most of these responses are the eero cloud's own shapes, passed through with sensitive keys removed, so this page documents only their stable top-level fields. For error shapes and rate limits, see the [REST API overview](/reference/api/overview/).

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | [`/api/networks/{network_id}/insights`](#get-apinetworksnetwork_idinsights) | Read the network's insights time series. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/data-usage`](#get-apinetworksnetwork_iddata-usage) | Read network-level data usage. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/data-usage/breakdown`](#get-apinetworksnetwork_iddata-usagebreakdown) | Read the data-usage breakdown. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/data-usage/devices`](#get-apinetworksnetwork_iddata-usagedevices) | Read data usage for every device. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/data-usage/devices/{device_mac}`](#get-apinetworksnetwork_iddata-usagedevicesdevice_mac) | Read one device's data usage. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/data-usage/eeros/summary`](#get-apinetworksnetwork_iddata-usageeerossummary) | Read data usage summed across eeros. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/data-usage/eeros/{eero_id}`](#get-apinetworksnetwork_iddata-usageeeroseero_id) | Read one eero's data usage. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/data-usage/profiles/{profile_id}`](#get-apinetworksnetwork_iddata-usageprofilesprofile_id) | Read one profile's data usage. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/events`](#get-apinetworksnetwork_idevents) | Read app events. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/scan`](#get-apinetworksnetwork_idscan) | Read the channel and neighbor scan. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/networks/{network_id}/channel-utilization`](#get-apinetworksnetwork_idchannel-utilization) | Read Wi-Fi channel utilization. | <span class="api-tag api-tag--auth">session required</span> |

## Time windows

**Insights.** `start` and `end` are ISO 8601 timestamps; `end` must be after `start`, and the window may not exceed 31 days. Give both timestamps with a UTC offset (for example `Z`), or both without one: the handler compares them as given, and mixing the two forms fails with `500`.

**Data usage.** `start` and `end` are ISO 8601 timestamps (a timestamp without an offset is read as UTC), and `end` must be after `start`. The window may span at most 31 days when `cadence` is `hourly`, and at most 366 days otherwise. `cadence` is `daily` or `hourly`. `timezone`, when given, must be an IANA time zone name such as `America/New_York`.

| Status | `detail` |
|---|---|
| `400` | `start and end must be ISO-8601 timestamps.` |
| `400` | `end must be after start.` |
| `400` | `Range may not exceed 31 days.` (insights) |
| `400` | `Window too large: at most 31 days for this cadence.` or `Window too large: at most 366 days for this cadence.` (data usage) |
| `400` | `Invalid timezone.` (data usage) |
| `422` | `cadence must be one of ['daily', 'hourly'].` |
| `422` | `insight_type must be one of ['adblock', 'blocked', 'inspected'].` (insights) |

## Data-usage response

Every data-usage endpoint returns the same normalized shape. The handler strips sensitive keys from the eero cloud's payload, then fills the totals and the time series from it.

| Field | Type | Description |
|---|---|---|
| `download_bytes` | number or null | Total download: the `sum` of the cloud's `download` series (or the sum of its values), else a top-level `download`, `down`, or `download_bytes` value. |
| `upload_bytes` | number or null | Total upload, read the same way. |
| `values` | array of objects | Time series. When the payload has `upload`/`download` series, entries are merged by time into `{"time", "download", "upload"}` and sorted by `time`; otherwise the payload's own `values`, `data_usage`, or `usage` list. |
| `raw` | object | The whole payload, with sensitive keys removed. Its shape is the eero cloud's. |

```json
{
  "download_bytes": 1048576.0,
  "upload_bytes": 262144.0,
  "values": [
    {"time": "2026-01-01T00:00:00Z", "download": 524288, "upload": 131072},
    {"time": "2026-01-02T00:00:00Z", "download": 524288, "upload": 131072}
  ],
  "raw": {}
}
```

## Reference

### GET /api/networks/{network_id}/insights

<span class="api-tag api-tag--auth">session required</span>

Returns the network's insights time series for one insight type (`adblock`, `blocked`, or `inspected`). The handler validates the parameters before it calls the eero cloud; see [time windows](#time-windows).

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
| `start` | string | Yes | none | ISO 8601 window start. |
| `end` | string | Yes | none | ISO 8601 window end. |
| `insight_type` | string | Yes | none | `adblock`, `blocked`, or `inspected`. |
| `cadence` | string | No | `daily` | `daily` or `hourly`. |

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
| `400` | `Invalid network_id.`; a [time-window](#time-windows) error. |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `422` | `insight_type must be one of ['adblock', 'blocked', 'inspected'].`; `cadence must be one of ['daily', 'hourly'].`; or a FastAPI validation error for a missing parameter. |
| `500` | `Internal server error` when one timestamp has a UTC offset and the other does not. |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/insights?start=2026-01-01T00:00:00Z&end=2026-01-08T00:00:00Z&insight_type=blocked'
```

### GET /api/networks/{network_id}/data-usage

<span class="api-tag api-tag--auth">session required</span>

Returns the network's total data usage over a time window. See [time windows](#time-windows) and [data-usage response](#data-usage-response).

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
| `start` | string | Yes | none | ISO 8601 window start. |
| `end` | string | Yes | none | ISO 8601 window end. |
| `cadence` | string | Yes | none | `daily` or `hourly`. |
| `timezone` | string | No | none | IANA time zone name. |

**Request body:** None.

**Response:** see [data-usage response](#data-usage-response).

```json
{
  "download_bytes": 1048576.0,
  "upload_bytes": 262144.0,
  "values": [{"time": "2026-01-01T00:00:00Z", "download": 1048576, "upload": 262144}],
  "raw": {}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; a [time-window](#time-windows) error. |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `422` | `cadence must be one of ['daily', 'hourly'].`; or a FastAPI validation error for a missing parameter. |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/data-usage?start=2026-01-01T00:00:00Z&end=2026-01-08T00:00:00Z&cadence=daily'
```

### GET /api/networks/{network_id}/data-usage/breakdown

<span class="api-tag api-tag--auth">session required</span>

Returns the network's data-usage breakdown over a time window. `cadence` is optional here; without it, the window may span up to 366 days.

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
| `start` | string | Yes | none | ISO 8601 window start. |
| `end` | string | Yes | none | ISO 8601 window end. |
| `cadence` | string | No | none | `daily` or `hourly`. |
| `timezone` | string | No | none | IANA time zone name. |

**Request body:** None.

**Response:** see [data-usage response](#data-usage-response).

```json
{
  "download_bytes": null,
  "upload_bytes": null,
  "values": [],
  "raw": {}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; a [time-window](#time-windows) error. |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `422` | `cadence must be one of ['daily', 'hourly'].`; or a FastAPI validation error for a missing parameter. |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/data-usage/breakdown?start=2026-01-01T00:00:00Z&end=2026-01-08T00:00:00Z'
```

### GET /api/networks/{network_id}/data-usage/devices

<span class="api-tag api-tag--auth">session required</span>

Returns data usage for every device on the network over a time window, optionally limited to one profile's devices. `cadence` is optional.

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
| `start` | string | Yes | none | ISO 8601 window start. |
| `end` | string | Yes | none | ISO 8601 window end. |
| `cadence` | string | No | none | `daily` or `hourly`. |
| `timezone` | string | No | none | IANA time zone name. |
| `profile_id` | string | No | none | Limit to one profile's devices. Validated like a path ID. |

**Request body:** None.

**Response:** see [data-usage response](#data-usage-response). Per-device detail is in `raw`, in the eero cloud's shape.

```json
{
  "download_bytes": null,
  "upload_bytes": null,
  "values": [],
  "raw": {}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `Invalid profile_id.`; a [time-window](#time-windows) error. |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `422` | `cadence must be one of ['daily', 'hourly'].`; or a FastAPI validation error for a missing parameter. |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/data-usage/devices?start=2026-01-01T00:00:00Z&end=2026-01-08T00:00:00Z'
```

### GET /api/networks/{network_id}/data-usage/devices/{device_mac}

<span class="api-tag api-tag--auth">session required</span>

Returns one device's data usage over a time window. The device is addressed by MAC address, which is lowercased before it is checked.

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
| `device_mac` | string | Colon-separated MAC address, for example `00:00:5e:00:53:01`. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `start` | string | Yes | none | ISO 8601 window start. |
| `end` | string | Yes | none | ISO 8601 window end. |
| `cadence` | string | Yes | none | `daily` or `hourly`. |
| `timezone` | string | No | none | IANA time zone name. |

**Request body:** None.

**Response:** see [data-usage response](#data-usage-response).

```json
{
  "download_bytes": 524288.0,
  "upload_bytes": 131072.0,
  "values": [{"time": "2026-01-01T00:00:00Z", "download": 524288, "upload": 131072}],
  "raw": {}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `device_mac must be a lowercase colon-separated MAC address.`; a [time-window](#time-windows) error. |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `422` | `cadence must be one of ['daily', 'hourly'].`; or a FastAPI validation error for a missing parameter. |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/data-usage/devices/00:00:5e:00:53:01?start=2026-01-01T00:00:00Z&end=2026-01-02T00:00:00Z&cadence=hourly'
```

### GET /api/networks/{network_id}/data-usage/eeros/summary

<span class="api-tag api-tag--auth">session required</span>

Returns a data-usage summary across every eero on the network. This route is matched before [`.../data-usage/eeros/{eero_id}`](#get-apinetworksnetwork_iddata-usageeeroseero_id), so `summary` is never treated as an eero ID.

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
| `start` | string | Yes | none | ISO 8601 window start. |
| `end` | string | Yes | none | ISO 8601 window end. |
| `cadence` | string | Yes | none | `daily` or `hourly`. |
| `timezone` | string | No | none | IANA time zone name. |

**Request body:** None.

**Response:** see [data-usage response](#data-usage-response). Per-eero detail is in `raw`, in the eero cloud's shape.

```json
{
  "download_bytes": null,
  "upload_bytes": null,
  "values": [],
  "raw": {}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; a [time-window](#time-windows) error. |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `422` | `cadence must be one of ['daily', 'hourly'].`; or a FastAPI validation error for a missing parameter. |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/data-usage/eeros/summary?start=2026-01-01T00:00:00Z&end=2026-01-08T00:00:00Z&cadence=daily'
```

### GET /api/networks/{network_id}/data-usage/eeros/{eero_id}

<span class="api-tag api-tag--auth">session required</span>

Returns one eero's data usage over a time window.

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
| `eero_id` | string | Eero ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `start` | string | Yes | none | ISO 8601 window start. |
| `end` | string | Yes | none | ISO 8601 window end. |
| `cadence` | string | Yes | none | `daily` or `hourly`. |
| `timezone` | string | No | none | IANA time zone name. |

**Request body:** None.

**Response:** see [data-usage response](#data-usage-response).

```json
{
  "download_bytes": 524288.0,
  "upload_bytes": 131072.0,
  "values": [],
  "raw": {}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `Invalid eero_id.`; a [time-window](#time-windows) error. |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `422` | `cadence must be one of ['daily', 'hourly'].`; or a FastAPI validation error for a missing parameter. |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/data-usage/eeros/YOUR-EERO-ID?start=2026-01-01T00:00:00Z&end=2026-01-08T00:00:00Z&cadence=daily'
```

### GET /api/networks/{network_id}/data-usage/profiles/{profile_id}

<span class="api-tag api-tag--auth">session required</span>

Returns one profile's data usage over a time window.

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
| `profile_id` | string | Profile ID. |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `start` | string | Yes | none | ISO 8601 window start. |
| `end` | string | Yes | none | ISO 8601 window end. |
| `cadence` | string | Yes | none | `daily` or `hourly`. |
| `timezone` | string | No | none | IANA time zone name. |

**Request body:** None.

**Response:** see [data-usage response](#data-usage-response).

```json
{
  "download_bytes": 524288.0,
  "upload_bytes": 131072.0,
  "values": [],
  "raw": {}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `Invalid profile_id.`; a [time-window](#time-windows) error. |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` | `This feature requires an eero Plus/Secure subscription.` (`type: premium_required`). |
| `422` | `cadence must be one of ['daily', 'hourly'].`; or a FastAPI validation error for a missing parameter. |
| `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/data-usage/profiles/YOUR-PROFILE-ID?start=2026-01-01T00:00:00Z&end=2026-01-08T00:00:00Z&cadence=daily'
```

### GET /api/networks/{network_id}/events

<span class="api-tag api-tag--auth">session required</span>

Returns the network's app events, most recent first, as the eero cloud orders them. Events are the eero cloud's own objects, with sensitive keys removed.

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
| `page_size` | integer | No | none | `1` to `200`. |
| `timestamp` | string | No | none | ISO 8601 pagination cursor. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `events` | array of objects | Events, passed through. |

```json
{
  "events": []
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `timestamp must be an ISO-8601 timestamp.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `422` | `page_size` outside `1` to `200` (FastAPI validation error). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/events?page_size=50'
```

### GET /api/networks/{network_id}/scan

<span class="api-tag api-tag--auth">session required</span>

Returns the network's channel and neighbor scan. Entries are the eero cloud's own objects, with sensitive keys removed.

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
| `scan` | array of objects | Scan entries, passed through. |

```json
{
  "scan": []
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
curl http://localhost:8000/api/networks/YOUR-NETWORK-ID/scan
```

### GET /api/networks/{network_id}/channel-utilization

<span class="api-tag api-tag--auth">session required</span>

Returns Wi-Fi channel utilization over a time window, optionally for one band or one eero. The response is the eero cloud's payload, passed through with sensitive keys removed.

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
| `start` | string | Yes | none | ISO 8601 window start (no offset means UTC). |
| `end` | string | Yes | none | ISO 8601 window end; after `start`, at most 31 days later. |
| `band` | string | No | none | `band_2_4GHz`, `band_5GHz_low`, `band_5GHz_high`, `band_5GHz_full`, or `band_6GHz`. |
| `eero_id` | integer | No | none | Limit to one eero (numeric ID). |
| `granularity` | integer | No | none | `1` to `1440`. |

**Request body:** None.

**Response:** an object in the eero cloud's shape, with sensitive keys removed.

```json
{}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `Invalid eero_id.`; `start and end must be ISO-8601 timestamps.`; `end must be after start.`; `Window too large: at most 31 days.` |
| `401` | `Not authenticated. Please log in first.` or `Session expired. Please log in again.` (with `reason: expired`). |
| `422` | `band must be one of ['band_2_4GHz', 'band_5GHz_full', 'band_5GHz_high', 'band_5GHz_low', 'band_6GHz'].`; `eero_id` not an integer or `granularity` outside `1` to `1440` (FastAPI validation error). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/channel-utilization?start=2026-01-01T00:00:00Z&end=2026-01-02T00:00:00Z&band=band_5GHz_full'
```
