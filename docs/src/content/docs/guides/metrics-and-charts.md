---
title: Metrics and charts
description: Learn what the eero-ui collector records in its embedded VictoriaMetrics store, where each chart appears and which ranges it offers, why a chart can be empty, how to turn on live WAN throughput, and how the optional Prometheus exporter relates to eero-ui.
---

eero-ui keeps its own history. A collector inside the backend polls the eero cloud on a fixed interval and writes the results to an embedded VictoriaMetrics store. The connected clients, signal strength, roaming, and WAN throughput charts read that store. Nothing else needs to be installed, and no external Prometheus is involved.

## How data is collected

- The collector starts with the backend and runs one cycle every `EERO_DASHBOARD_COLLECTION_INTERVAL` seconds: 60 by default, 10 at the least.
- It uses the server's eero session; it never signs in by itself. Until someone signs in, it records only its own health.
- Each cycle reads every network, then each network's eeros, latest speed test, DNS settings, and devices.
- A failed read is logged and counted, and the rest of the cycle continues; whatever succeeded is still written.
- If the eero cloud rate-limits the collector, the next cycle waits as long as the cloud asks, up to one hour. The log shows `eero cloud rate-limited the metrics collector; next cycle in N seconds`.
- VictoriaMetrics listens on `127.0.0.1:8428` inside the container and is never published. It keeps data for `EERO_DASHBOARD_METRICS_RETENTION`, `1y` by default, in `/data/victoria-metrics`.

A shorter interval gives finer charts but sends more requests to the eero cloud. For every setting, see [Environment variables](/configuration/environment-variables/).

For the full list of metric names and labels, see the [Metrics reference](/reference/metrics/).

## Where charts appear

| Chart | Where | Ranges | Source |
|---|---|---|---|
| **Connected clients** | Dashboard | **1h**, **6h**, **24h** (default), **7d**, **30d** | eero-ui history |
| **Signal strength history** | Device page | **1h**, **6h**, **24h** | eero-ui history |
| **Roaming events** | Device page, and **Roaming** in the network settings | **1h**, **6h**, **24h**, **7d** | eero-ui history |
| **WAN throughput** | **Diagnostics** in the network settings | **1h**, **6h**, **24h**, **7d** | eero-ui history; opt-in |
| **Speed test history** | **Diagnostics** in the network settings | Last 10, 25, or 50 results | The eero cloud |

![The Diagnostics section with the speed test and network health cards, the WAN throughput chart, and the speed test history](../../../../screenshots/readme/network-diagnostics--dark--1440.png)

### Connected clients

The dashboard chart plots **Total**, **Wireless**, and **Wired** counts: the number of devices reported as connected at each sample. If your account has more than one network, the chart counts clients across all of them. See [Dashboard and networks](/guides/dashboard/#connected-clients-chart).

### Signal strength history

The device page charts a connected device's Wi-Fi signal strength, in dBm, over time. It appears for connected devices with a known MAC address. Wired devices report no signal. See [Devices](/guides/devices/#connectivity).

### Roaming events

eero-ui derives roaming from the connection history of each device; it doesn't record anything extra. Each event is one of these:

- A move: the device's connected eero changed.
- A disconnect: the device went offline.
- A reconnect: the device came back online.

The network-wide **Roaming events** card lists **Most roaming devices**, the five devices with the most moves, and the events newest first, 50 at a time with **Show N more**. A request returns at most 500 events; when there are more, the card shows **Showing the newest N of M events.**

Roaming has some limits:

- Two moves within one sample interval show as one.
- A move between two eeros with the same location name isn't visible, because events compare eero locations.
- A gap in the data isn't treated as offline.

### Speed test history

This card reads the speed test results stored by the eero cloud, not eero-ui's history, so it has data from the first sign-in. eero-ui also records the latest download and upload speed each cycle; see the [Metrics reference](/reference/metrics/).

## Why a chart is empty

| What you see | Cause | What to do |
|---|---|---|
| A chart is empty on a new installation | eero-ui records history only from the moment it starts collecting. | Wait a few collection intervals. Longer ranges fill in over time. |
| Charts stop at the time the server signed out | The collector records nothing for your networks while the server has no eero session. | Sign in again. The gap stays in the history. |
| Older data is missing | Data older than `EERO_DASHBOARD_METRICS_RETENTION` is deleted. | Increase the retention. Deleted data doesn't come back. |
| **Could not load the chart:** with `Metrics service unavailable` | The backend can't reach VictoriaMetrics, or it returned a malformed result. The metrics API answers `503`. | Check that VictoriaMetrics is running. Outside the image, you have to run it yourself; see [Installation](/installation/). |
| **No data available for the selected time range** | Nothing was recorded for this device or network in that range, for example because the device was offline. | Choose a longer range. |
| **Signal strength history** is missing on a device page | The device is offline, or has no known MAC address. | Nothing; the chart appears once the device is connected. |
| **WAN throughput is not enabled on this server.** | `EERO_DASHBOARD_WAN_LIVE_USAGE` isn't `true`. | See [Live WAN throughput](#live-wan-throughput). |
| **WAN throughput is unavailable.** | The collector hasn't recorded a total for this network in the range. | Wait a few cycles after turning it on. |
| **WAN throughput is not collected in bridge mode.** | The network runs in bridge mode. | Nothing; the measurement isn't available in bridge mode. |

To check the metrics store, call `GET /api/metrics/health`. It reports whether VictoriaMetrics is reachable, the time of the last write it accepted, and the collector's error counts by reason since the backend started. See the [Metrics API reference](/reference/api/metrics/).

## Live WAN throughput

The **WAN throughput** card shows the network's current download and upload rate to the internet, and a chart over the selected range. It's off by default.

To turn it on, set `EERO_DASHBOARD_WAN_LIVE_USAGE=true` and restart the container. It doesn't need `EERO_DASHBOARD_EXPERIMENTAL_WRITES`.

With it on, for each network that isn't in bridge mode, the collector does this at most once per minute:

1. Asks the eero cloud to start reporting live usage. This is one extra request to the eero cloud per network per minute.
2. Waits 12 seconds, once per cycle for all networks.
3. Reads the devices again and adds up the current internet usage of every connected device.

Each cycle takes about 12 seconds longer. A reading is kept for 90 seconds. If no valid reading exists, eero-ui records nothing rather than zero, so a gap in the chart means unknown, not idle. When the newest reading is more than two minutes old, the card shows it in a muted color with **Last reported**.

The total counts internet traffic of connected devices only. If any connected device reports no usage or a malformed one, that cycle records no value.

## The optional exporter

The [eero-prometheus-exporter](https://github.com/fulviofreitas/eero-prometheus-exporter) is a separate project that exposes a much larger set of eero metrics for your own Prometheus to scrape. eero-ui doesn't use it in any way: not as a dependency, a scrape target, or a data source. Since 6.0, eero-ui has no `/metrics` endpoint; the path returns `404`.

`docker-compose.yml` contains a commented-out exporter service that uses `ghcr.io/fulviofreitas/eero-prometheus-exporter:4.0.0`. If you enable it:

- The exporter needs its own sign-in and its own credential file and volume. It doesn't share eero-ui's session.
- Its `/metrics` endpoint has no authentication and exposes device names, MAC addresses, and network topology. Keep it bound to loopback, as in the example, or behind your own firewall.

See [Upgrading to 6.0](/project/upgrading-to-6/) if you used the exporter that older versions bundled.

## Related pages

- [Metrics reference](/reference/metrics/): every metric name and label.
- [Metrics API reference](/reference/api/metrics/): the history and health routes.
- [Environment variables](/configuration/environment-variables/): collection interval, retention, VictoriaMetrics URL, and live WAN throughput.
