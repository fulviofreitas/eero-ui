---
title: Metrics reference
description: Look up every metric name and label set that the eero-ui collector writes to its embedded VictoriaMetrics store, how a collection cycle works, live WAN throughput and roaming derivation, retention, history continuity across the 6.0 upgrade, and the optional Prometheus exporter.
---

eero-ui collects its own metrics. A collector task inside the FastAPI backend reads the eero cloud through the same eero-api client that the dashboard uses, and writes the samples to the VictoriaMetrics instance embedded in the image. The charts read them back through the [Metrics API](/reference/api/metrics/).

There is no exporter in the image, no `/metrics` endpoint, and nothing is scraped. eero-ui isn't a Prometheus scrape target: `GET /metrics` returns `404` with `{"detail": "Not Found"}`.

For what the charts show and why one can be empty, see [Metrics and charts](/guides/metrics-and-charts/).

## Collection cycle

The collector starts with the backend and runs until the backend stops. One cycle does the following:

1. Reads the account's networks.
2. For each network, reads its eeros, its latest speed test, and its DNS settings.
3. If live WAN throughput is on, measures it for each eligible network. See [Live WAN throughput](#live-wan-throughput).
4. For each network, reads its devices.
5. Writes every sample from the cycle to VictoriaMetrics in one batch, with one shared timestamp. WAN samples keep the timestamp of their own reading.

| Setting | Value |
|---|---|
| Interval | `EERO_DASHBOARD_COLLECTION_INTERVAL` seconds; default `60`, minimum `10`. |
| Write | `POST {EERO_DASHBOARD_VICTORIA_METRICS_URL}/api/v1/import`, newline-delimited JSON. |
| Client | The server's shared eero-api client and its 60-second read cache. The collector never signs in by itself. |
| Scope | Every network on the account, not only the selected one. |

Failures don't stop a cycle:

- A failed read is logged at `WARNING` (`Metrics collector failed to ...`), counted by reason, and skipped. Whatever succeeded is still written.
- If the eero cloud rate-limits a read, the collector skips the remaining reads of that cycle. The next cycle waits for the longer of the interval and the cloud's `Retry-After` value, up to 3,600 seconds, and the log shows `eero cloud rate-limited the metrics collector; next cycle in N seconds`.
- A failed write logs `Metrics collector failed to write to VictoriaMetrics` and counts a `write` error.

### Error reasons

`eero_collector_errors_total` and `GET /api/metrics/health` count collector failures by reason. The set is fixed:

| Reason | Counted when |
|---|---|
| `auth` | The eero cloud rejected the session. |
| `api` | The eero cloud returned another error. |
| `network` | The eero cloud couldn't be reached, or a request timed out. |
| `rate_limit` | The eero cloud rate-limited the collector. |
| `write` | The write to VictoriaMetrics failed. |
| `unknown` | Any other error. |

Counts are cumulative since the backend process started. They are held in memory and reset to zero on restart.

### With no session

While the server holds no eero session, the collector makes no eero cloud calls. Each cycle it still writes `eero_up` with value `0`, `eero_collector_cycle_seconds`, and the six `eero_collector_errors_total` samples, and nothing about your networks. The network charts show a gap until someone signs in again. See [Authentication and sessions](/configuration/authentication/#session-expiry).

### VictoriaMetrics accepts what it drops

VictoriaMetrics answers `204` to an import request even when it drops malformed lines; the dropped lines appear only in its own log. A recent `last_successful_write` in `GET /api/metrics/health` therefore proves that a request was accepted, not that the samples landed. To check the samples themselves, query VictoriaMetrics inside the container:

```bash
docker exec eero-ui curl -s 'http://127.0.0.1:8428/api/v1/query?query=eero_up'
```

## Metric contract

Every metric is a gauge. Label values are strings; a missing value is written as an empty string. `network_id`, `eero_id`, and `device_id` are the same identifiers that the REST API returns.

| Metric | Value | Labels | Written when |
|---|---|---|---|
| `eero_up` | `1` when every network was collected without error, otherwise `0` | none | Every cycle |
| `eero_collector_cycle_seconds` | Duration of the cycle, in seconds | none | Every cycle |
| `eero_collector_errors_total` | Cumulative failures since the process started | `reason` | Every cycle, one sample for each of the six reasons |
| `eero_network_clients_count` | Number of devices reported as connected | `network_id`, `name` | The device read succeeded |
| `eero_network_last_reboot_timestamp_seconds` | Last network reboot, Unix seconds | `network_id` | The network reports a readable last-reboot time |
| `eero_network_dns_mode` | `1` | `network_id`, `mode` | The DNS read succeeded and reports an IPv4 DNS mode |
| `eero_speed_download_mbps` | Latest speed test download, Mbps | `network_id` | The latest speed test has a value |
| `eero_speed_upload_mbps` | Latest speed test upload, Mbps | `network_id` | The latest speed test has a value |
| `eero_eero_mesh_quality_bars` | Mesh quality, in bars | `network_id`, `eero_id`, `location`, `model` | The eero reports mesh quality |
| `eero_eero_client_count` | Clients connected to the eero, or `0` | `network_id`, `eero_id`, `location` | Every eero |
| `eero_eero_last_reboot_timestamp_seconds` | Last eero reboot, Unix seconds | `network_id`, `eero_id` | The eero reports a readable last-reboot time |
| `eero_device_connected` | `1` connected, `0` offline | `network_id`, `device_id`, `name`, `mac`, `manufacturer`, `device_type`, `connection_type`, `source_eero` | Every device that has an ID, including offline devices |
| `eero_device_signal_strength_dbm` | Signal strength, dBm | `network_id`, `device_id`, `name`, `manufacturer`, `band`, `source_eero` | The device reports a signal strength |
| `eero_device_connection_score_bars` | Connection score, in bars | `network_id`, `device_id`, `name`, `manufacturer`, `connection_type`, `source_eero` | The device reports signal bars |
| `eero_network_wan_download_mbps` | Live WAN download, Mbps | `network_id`, `name` | Only with `EERO_DASHBOARD_WAN_LIVE_USAGE=true` and a valid reading |
| `eero_network_wan_upload_mbps` | Live WAN upload, Mbps | `network_id`, `name` | Only with `EERO_DASHBOARD_WAN_LIVE_USAGE=true` and a valid reading |

Label notes:

- `name` on `eero_network_clients_count` and the WAN metrics is the network name. On device metrics, it is the device's display name.
- `band` is the device's reported frequency band.
- `source_eero` is the **location** of the eero that the device is connected to, such as `Living Room`, not an eero ID.
- `mode` on `eero_network_dns_mode` is the IPv4 DNS mode that the eero cloud reports.

### Series behavior

- **Offline devices** stay in the device list and are written as `eero_device_connected 0`, so `count(eero_device_connected == 1)` counts connected devices correctly. The client-count charts use that query.
- **Removed devices** stop receiving samples. Instant queries can still show them until VictoriaMetrics' lookback window passes.
- **Renamed devices** start a new series, because the `name` label changes. The charts filter on `device_id`, never on `name`, so they stay continuous.
- **Cardinality** grows with the number of devices and eeros on the account. No label carries a per-request or time-like value.

The eight metrics that the exporter also wrote before 6.0 (`eero_up`, `eero_network_clients_count`, the two speed test metrics, the three device metrics, and `eero_eero_mesh_quality_bars`) keep exactly the exporter's names and label sets. That is what keeps history continuous across the upgrade; see [History continuity](#history-continuity). A backend test checks that every metric the chart routes query is one the collector writes.

## Live WAN throughput

Live WAN throughput is off by default. Turn it on with `EERO_DASHBOARD_WAN_LIVE_USAGE=true`; it doesn't need `EERO_DASHBOARD_EXPERIMENTAL_WRITES`.

With it on, each cycle does the following for every network that isn't in bridge mode:

1. If the network hasn't been asked in the last 60 seconds, including failed attempts, the collector asks the eero cloud to start a live usage report. That is one extra write to the eero cloud per network per minute.
2. The collector waits 12 seconds, once for all the networks it asked.
3. It reads the devices again, bypassing the eero-api cache, and adds up the current internet download and upload rate of every connected device. Each device counts once, matched by MAC address.

The cycle takes about 12 seconds longer. The resulting values behave as follows:

- A network with no connected devices records a real `0`.
- If any connected device reports no usage, or a malformed one, the cycle records no new reading for that network.
- A reading expires after 90 seconds. An expired reading records nothing, never zero, so a gap in the chart means "unknown", not "idle".
- A failed usage request counts as a collector error, but doesn't set `eero_up` to `0`.

`GET /api/metrics/network/wan` returns `{"enabled": false, "download": null, "upload": null}` without querying VictoriaMetrics while the variable is off.

## Roaming derivation

The roaming view adds no series, labels, or storage. `GET /api/metrics/roaming` derives events from the `eero_device_connected` history of each `device_id`, comparing consecutive samples:

| Before | After | Event |
|---|---|---|
| Connected to eero A | Connected to eero B | `move` |
| Connected | Offline (`0`) | `disconnect` |
| Offline (`0`) | Connected | `reconnect` |

- Events are grouped by `device_id` only, so a device rename or a connection-type change, which starts a new series, doesn't read as a move.
- A missing sample isn't offline. Only an observed `0` is a disconnect. A connected sample with an empty `source_eero` keeps the last known eero.
- The resolution is `max(collection interval, ceil(range in seconds / 2880))` seconds: 60 seconds at the default interval for ranges up to 24 hours, about 3.5 minutes for 7 days.
- Ranges are `1h`, `6h`, `24h`, and `7d`. At most 500 events are returned, newest first, and up to five top roamers ranked by move count. A range that holds more than 2,000 device series is refused with `422`.

Known limits:

- Two moves within one resolution step collapse into one, or into none.
- A move between two eeros that share a location name isn't visible, because `source_eero` holds the location.
- Renaming an eero's location makes every device on it look as if it moved once.

## Retention and storage

| Item | Value |
|---|---|
| Data directory | `/data/victoria-metrics`, on the `/data` volume |
| Retention | `EERO_DASHBOARD_METRICS_RETENTION`, default `1y`, passed unchanged to VictoriaMetrics as `-retentionPeriod` |
| Listen address | `127.0.0.1:8428` inside the container, never published |
| Version | VictoriaMetrics `v1.157.0`, the single-node binary, for `amd64` and `arm64` |
| Other flags | `-search.latencyOffset=0s`, `-loggerLevel=WARN`; no scrape configuration |

eero-ui doesn't validate the retention value; use a period that VictoriaMetrics accepts, such as `30d` or `1y`. See the VictoriaMetrics [retention documentation](https://docs.victoriametrics.com/victoriametrics/single-server-victoriametrics/#retention). Disk use grows with the number of devices on the account and shrinks with a longer collection interval.

The raw PromQL endpoints that older versions had were removed in 6.0. For ad hoc queries, query VictoriaMetrics from inside the container, as in the `docker exec` example above.

## Use an external VictoriaMetrics

`EERO_DASHBOARD_VICTORIA_METRICS_URL`, default `http://127.0.0.1:8428`, is the base URL for **both** the collector's writes and the chart reads. Pointing it at another VictoriaMetrics instance moves collection and charts there together.

- The instance must accept `POST /api/v1/import` and serve `/api/v1/query`, `/api/v1/query_range`, and `/health`.
- The embedded VictoriaMetrics still starts inside the container and stays idle. `EERO_DASHBOARD_METRICS_RETENTION` has no effect on the external instance.
- If nothing answers at the URL, the metrics routes return `503` with `Metrics service unavailable`.

## Metrics API

The `/api/metrics/*` routes read this store. Every one needs the server to be signed in to eero, and only `GET /api/metrics/roaming` is rate-limited (`30/minute`). For parameters and responses, see the [Metrics API reference](/reference/api/metrics/).

| Route | Reads |
|---|---|
| `GET /api/metrics/health` | VictoriaMetrics health, `last_successful_write`, and `collector_errors_total` by reason |
| `GET /api/metrics/speedtest/history` | `eero_speed_download_mbps`, `eero_speed_upload_mbps` |
| `GET /api/metrics/network/wan` | `eero_network_wan_download_mbps`, `eero_network_wan_upload_mbps` |
| `GET /api/metrics/devices/{device_id}/signal` | `eero_device_signal_strength_dbm`, `eero_device_connection_score_bars` |
| `GET /api/metrics/network/client_count` | `eero_device_connected` |
| `GET /api/metrics/roaming` | `eero_device_connected` |

Without `network_id`, the speed test and WAN routes return the series of every network, and the client count route adds up every network.

## History continuity

History written by the exporter before 6.0 and by the built-in collector afterwards forms one continuous series, because the eight shared metrics keep their names and label sets. To check it on your own volume after the upgrade, run `scripts/check-history-continuity.sh` with the time of the cutover. See [Upgrading to 6.0](/project/upgrading-to-6/#check-history-continuity).

## The optional exporter

The [eero-prometheus-exporter](https://github.com/fulviofreitas/eero-prometheus-exporter) is a separate project with a much larger metric set, for your own Prometheus to scrape. eero-ui doesn't ship, start, configure, or read from it, and every dashboard chart works without it.

The repository's `docker-compose.yml` contains a commented-out `eero-exporter` service using `ghcr.io/fulviofreitas/eero-prometheus-exporter:4.0.0`. If you turn it on:

- It needs its own sign-in and its own credential file, set with `EERO_EXPORTER_SESSION_FILE` on its own volume. It doesn't share eero-ui's `/data/session`.
- It listens on port `10052`, and its health check calls `GET /ready`.
- Because the eight shared metric names match, dashboards built on the exporter's names work against either source.

:::danger[The exporter's /metrics endpoint is unauthenticated]
The exporter's `/metrics` endpoint has no authentication and exposes device names, MAC addresses, and network topology. Keep it bound to loopback, as the commented-out service does with `127.0.0.1:10052:10052`, or behind your own firewall. Never publish it on a LAN-wide or public interface.
:::

## Related pages

- [Metrics and charts](/guides/metrics-and-charts/): the charts that read these metrics.
- [Metrics API reference](/reference/api/metrics/): request and response details.
- [Environment variables](/configuration/environment-variables/): collection interval, retention, VictoriaMetrics URL, and live WAN throughput.
- [Architecture](/reference/architecture/#metrics-pipeline): where the collector runs.
