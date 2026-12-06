---
title: Metrics API
description: "Read the stored metrics history from the embedded VictoriaMetrics: GET /api/metrics/health, GET /api/metrics/speedtest/history, GET /api/metrics/network/wan, GET /api/metrics/devices/{device_id}/signal, GET /api/metrics/network/client_count, and GET /api/metrics/roaming."
sidebar:
  label: Metrics
  order: 13
---

These endpoints live under `/api/metrics`. They read the history that eero-ui's own collector writes to the embedded VictoriaMetrics instance; they do not call the eero cloud, except where noted on the roaming endpoint. All of them are read-only and need a session.

The session check runs first on this router, before any ID is validated. Then the `network_id` and `device_id` values, whether they arrive in the path or the query string, are checked as described in [path-ID validation](/reference/api/overview/#path-id-validation), and a malformed value returns `400` `Invalid network_id.` or `400` `Invalid device_id.`

## Time ranges and query results

Except for roaming, the history endpoints take `start`, `end`, and `step` query parameters and pass them to VictoriaMetrics unchanged. `start` and `end` are RFC 3339 timestamps or Unix timestamps; `step` is a duration such as `1m` or `5m`.

Each series they return is a raw VictoriaMetrics `query_range` response:

```json
{
  "status": "success",
  "data": {
    "resultType": "matrix",
    "result": [
      {
        "metric": {},
        "values": [[1767225600, "512.4"], [1767225900, "498.1"]]
      }
    ]
  }
}
```

When VictoriaMetrics cannot be reached, these endpoints return `503` `Metrics service unavailable`. When VictoriaMetrics answers with an HTTP error, for example because a parameter it received is malformed, the response is `500` `Internal server error`.

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | [`/api/metrics/health`](#get-apimetricshealth) | Check the metrics store and the collector. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/metrics/speedtest/history`](#get-apimetricsspeedtesthistory) | Read speed test history. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/metrics/network/wan`](#get-apimetricsnetworkwan) | Read live WAN throughput history. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/metrics/devices/{device_id}/signal`](#get-apimetricsdevicesdevice_idsignal) | Read a device's signal history. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/metrics/network/client_count`](#get-apimetricsnetworkclient_count) | Read connected-client count history. | <span class="api-tag api-tag--auth">session required</span> |
| `GET` | [`/api/metrics/roaming`](#get-apimetricsroaming) | Read derived roaming events. | <span class="api-tag api-tag--auth">session required</span> |

## Reference

### GET /api/metrics/health

<span class="api-tag api-tag--auth">session required</span>

Reports whether VictoriaMetrics answers its health check, plus the collector's last successful write and its error counts. It always returns `200`; check `status`.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | None |
| **CSRF header** | Not required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `victoria_metrics` | string | `healthy` or `unavailable`. |
| `status` | string | `healthy` or `degraded`. |
| `last_successful_write` | string or null | ISO 8601 time of the last successful write to VictoriaMetrics, or `null` if there has been none since the process started. |
| `collector_errors_total` | object | Cumulative collector error counts keyed by reason; empty when the collector is not running. |

```json
{
  "victoria_metrics": "healthy",
  "status": "healthy",
  "last_successful_write": "2026-01-01T00:00:00+00:00",
  "collector_errors_total": {}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success; check `status`. |
| `401` | `Not authenticated. Please log in first.` |

**Example**

```bash
curl 'http://localhost:8000/api/metrics/health'
```

### GET /api/metrics/speedtest/history

<span class="api-tag api-tag--auth">session required</span>

Returns download and upload speed test results over time, in Mbps. Without `network_id`, the series for every network are returned and you pick the one you need.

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
| `start` | string | Yes | none | Range start. See [time ranges](#time-ranges-and-query-results). |
| `end` | string | Yes | none | Range end. |
| `step` | string | No | `5m` | Resolution step. |
| `network_id` | string | No | none | Limit the series to one network. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `download` | object | Download speed series, as a [query result](#time-ranges-and-query-results). |
| `upload` | object | Upload speed series. |

```json
{
  "download": {"status": "success", "data": {"resultType": "matrix", "result": []}},
  "upload": {"status": "success", "data": {"resultType": "matrix", "result": []}}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` |
| `422` | `start` or `end` is missing (FastAPI validation error). |
| `500` | `Internal server error` when VictoriaMetrics rejects the query. |
| `503` | `Metrics service unavailable` |

**Example**

```bash
curl 'http://localhost:8000/api/metrics/speedtest/history?start=2026-01-01T00:00:00Z&end=2026-01-08T00:00:00Z&network_id=YOUR-NETWORK-ID'
```

### GET /api/metrics/network/wan

<span class="api-tag api-tag--auth">session required</span>

Returns live WAN download and upload throughput over time, in Mbps. The collector records this series only when `EERO_DASHBOARD_WAN_LIVE_USAGE` is enabled. When it is not, the endpoint returns `enabled: false` with `null` series and does not query VictoriaMetrics.

Each point is the latest reading in the 90 seconds before it, so a gap in the series means the throughput was unknown at that time, not zero.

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
| `start` | string | Yes | none | Range start. See [time ranges](#time-ranges-and-query-results). |
| `end` | string | Yes | none | Range end. |
| `step` | string | No | `1m` | Resolution step. |
| `network_id` | string | No | none | Limit the series to one network. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `enabled` | boolean | Whether live WAN usage is enabled. |
| `download` | object or null | Download throughput series, as a [query result](#time-ranges-and-query-results); `null` when disabled. |
| `upload` | object or null | Upload throughput series; `null` when disabled. |

```json
{
  "enabled": false,
  "download": null,
  "upload": null
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` |
| `422` | `start` or `end` is missing (FastAPI validation error). |
| `500` | `Internal server error` when VictoriaMetrics rejects the query. |
| `503` | `Metrics service unavailable` |

**Example**

```bash
curl 'http://localhost:8000/api/metrics/network/wan?start=2026-01-01T00:00:00Z&end=2026-01-01T01:00:00Z&network_id=YOUR-NETWORK-ID'
```

### GET /api/metrics/devices/{device_id}/signal

<span class="api-tag api-tag--auth">session required</span>

Returns a device's signal strength (dBm) and connection score (bars) over time. There is no per-device bandwidth history.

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
| `device_id` | string | Device ID, as returned by [`GET /api/devices`](/reference/api/devices/#get-apidevices). |

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `start` | string | Yes | none | Range start. See [time ranges](#time-ranges-and-query-results). |
| `end` | string | Yes | none | Range end. |
| `step` | string | No | `1m` | Resolution step. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `signal_strength` | object | Signal strength series in dBm, as a [query result](#time-ranges-and-query-results). |
| `connection_score` | object | Connection score series in bars. |

```json
{
  "signal_strength": {"status": "success", "data": {"resultType": "matrix", "result": []}},
  "connection_score": {"status": "success", "data": {"resultType": "matrix", "result": []}}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid device_id.` |
| `401` | `Not authenticated. Please log in first.` |
| `422` | `start` or `end` is missing (FastAPI validation error). |
| `500` | `Internal server error` when VictoriaMetrics rejects the query. |
| `503` | `Metrics service unavailable` |

**Example**

```bash
curl 'http://localhost:8000/api/metrics/devices/YOUR-DEVICE-ID/signal?start=2026-01-01T00:00:00Z&end=2026-01-02T00:00:00Z'
```

### GET /api/metrics/network/client_count

<span class="api-tag api-tag--auth">session required</span>

Returns the number of connected clients over time: the total, and the wireless and wired counts. All three count the same per-device connection series, so `total` is always at least `wireless` plus `wired`; it also counts devices whose connection type is unknown. Without `network_id`, the counts cover every network together.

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
| `start` | string | Yes | none | Range start. See [time ranges](#time-ranges-and-query-results). |
| `end` | string | Yes | none | Range end. |
| `step` | string | No | `5m` | Resolution step. |
| `network_id` | string | No | none | Limit the counts to one network. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `total` | object | Connected clients, as a [query result](#time-ranges-and-query-results). |
| `wireless` | object | Connected wireless clients. |
| `wired` | object | Connected wired clients. |
| `client_count` | object | The same value as `total`, kept for older clients. |

```json
{
  "total": {"status": "success", "data": {"resultType": "matrix", "result": []}},
  "wireless": {"status": "success", "data": {"resultType": "matrix", "result": []}},
  "wired": {"status": "success", "data": {"resultType": "matrix", "result": []}},
  "client_count": {"status": "success", "data": {"resultType": "matrix", "result": []}}
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.` |
| `401` | `Not authenticated. Please log in first.` |
| `422` | `start` or `end` is missing (FastAPI validation error). |
| `500` | `Internal server error` when VictoriaMetrics rejects the query. |
| `503` | `Metrics service unavailable` |

**Example**

```bash
curl 'http://localhost:8000/api/metrics/network/client_count?start=2026-01-01T00:00:00Z&end=2026-01-02T00:00:00Z&network_id=YOUR-NETWORK-ID'
```

### GET /api/metrics/roaming

<span class="api-tag api-tag--auth">session required</span>

Returns the roaming timeline for a network: when devices moved between eeros, disconnected, or reconnected, derived from the stored connection history.

The handler validates the parameters, then lists the account's networks from the eero cloud and returns `404` if `network_id` is not one of them. The window always ends now and covers `range`; the resolution is the collector's interval, or coarser for long ranges. If more than 2,000 device series match, the request fails with `422`; narrow the range or pass `device_id`.

Events are sorted newest first and capped at 500 (`truncated` is then `true`; `total_events` still counts all of them). Device and eero names are looked up from the eero cloud on a best-effort basis: if that lookup fails, names fall back to the stored labels and the request still succeeds.

How to read the events:

- `move`: the device was connected to `from_node` and is now connected to `to_node`.
- `disconnect`: the device went offline; `to_node` is `null`.
- `reconnect`: the device came back; `from_node` is `null`.
- A node named `Unknown node` with `eero_id: null` means the device was connected but the eero was not recorded. `eero_id` is also `null` when the eero is no longer on the network, or when more than one eero has the same location name.
- Two moves inside one resolution step can show up as one move or none, and a move between two eeros with the same location name is not visible.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | None |
| **Rate limit** | `30/minute` per client IP, scope `metrics_history` |
| **CSRF header** | Not required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `network_id` | string | Yes | none | Network to read. |
| `range` | string | No | `24h` | `1h`, `6h`, `24h`, or `7d`. |
| `device_id` | string | No | none | Limit the events to one device. |

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `network_id` | string | The network ID from the query. |
| `range` | string | The range used. |
| `start` | integer | Window start, Unix seconds. |
| `end` | integer | Window end, Unix seconds. |
| `resolution_seconds` | integer | Query resolution in seconds. |
| `total_events` | integer | Events in the window, before the cap. |
| `truncated` | boolean | Whether `events` was cut to 500. |
| `events` | array | Roaming events (fields below), newest first. |
| `events[].timestamp` | string | When the change was observed, ISO 8601 UTC with a `Z` suffix. |
| `events[].previous_seen` | string | The previous observation of the device, same format. |
| `events[].device_id` | string | Device ID. |
| `events[].device_name` | string | Current display name, else the stored name, else the MAC, else the device ID. |
| `events[].mac` | string or null | MAC address. |
| `events[].event_type` | string | `move`, `disconnect`, or `reconnect`. |
| `events[].from_node` | object or null | `{name, eero_id}` of the eero before the change. |
| `events[].to_node` | object or null | `{name, eero_id}` of the eero after the change. |
| `top_roamers` | array | Up to five devices with the most moves, each `{device_id, device_name, moves}`. Disconnects and reconnects do not count. |

```json
{
  "network_id": "YOUR-NETWORK-ID",
  "range": "24h",
  "start": 1767139200,
  "end": 1767225600,
  "resolution_seconds": 60,
  "total_events": 1,
  "truncated": false,
  "events": [
    {
      "timestamp": "2026-01-01T00:00:00Z",
      "previous_seen": "2025-12-31T23:59:00Z",
      "device_id": "YOUR-DEVICE-ID",
      "device_name": "Laptop",
      "mac": "00:00:5e:00:53:10",
      "event_type": "move",
      "from_node": {"name": "Living Room", "eero_id": "YOUR-EERO-ID"},
      "to_node": {"name": "Office", "eero_id": null}
    }
  ],
  "top_roamers": [
    {"device_id": "YOUR-DEVICE-ID", "device_name": "Laptop", "moves": 1}
  ]
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `400` | `Invalid network_id.`; `Invalid device_id.`; `Invalid range` |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` (with `reason: expired`) from the network lookup. |
| `404` | `Network not found` |
| `422` | `Too many device series in this range; narrow the range or filter a device`; or a FastAPI validation error when `network_id` is missing. |
| `429` | `Rate limit exceeded: 30 per 1 minute` (eero-ui's limiter, `error` key). |
| `503` | `Metrics service unavailable` |
| `402` `403` `429` `502` `503` | Errors from the eero cloud during the network lookup. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/metrics/roaming?network_id=YOUR-NETWORK-ID&range=6h'
```
