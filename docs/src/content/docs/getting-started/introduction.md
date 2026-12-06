---
title: Introduction
description: Learn what eero-ui is, how its browser, FastAPI backend, eero cloud, and embedded metrics store fit together, what you can do with it, and the single-account security model to plan around before you install it.
---

eero-ui is an unofficial, self-hosted web dashboard for Eero mesh Wi-Fi networks. You run it as one Docker container on your own machine, sign in with the email address or phone number of your eero account, and manage your networks from a browser: devices, eeros, profiles and schedules, network settings, and a metrics history that stays on your own disk.

eero-ui is not affiliated with or endorsed by Eero.

## What it's built on

- **[eero-api](https://eero-api-docs.pages.dev/)**, an async Python SDK for the eero cloud API. Every call that eero-ui makes to the eero cloud goes through it, and it owns the credential file that holds your eero session. eero-ui requires eero-api `>=8.5.3,<9.0.0`.
- **FastAPI** for the backend, which proxies the eero cloud, serves the dashboard, and collects metrics.
- **Svelte and SvelteKit** for the dashboard itself, built as a single-page app that the backend serves.
- **[VictoriaMetrics](https://victoriametrics.com/)**, a time-series database that runs inside the container and stores the metrics history for the charts.

The [eero-prometheus-exporter](https://github.com/fulviofreitas/eero-prometheus-exporter) is a separate, optional project. eero-ui doesn't depend on it in any way: not as a library, not as a data source, and not as a scrape target. Run it alongside eero-ui only if you want its full metric set in your own Prometheus. For details, see [Metrics and charts](/guides/metrics-and-charts/).

## How it fits together

```text
Browser ──► http://<host>:8000
              │
              ├── /        the dashboard (single-page app)
              └── /api/*   FastAPI backend ──► eero-api SDK ──► eero cloud
                               │
                               ├── metrics collector (every 60 s by default)
                               │       └── writes samples ──► VictoriaMetrics (127.0.0.1:8428)
                               └── chart reads ◄───────────── VictoriaMetrics
```

- **One port.** The container publishes port 8000 only. The dashboard and the REST API under `/api` share that origin.
- **The browser never talks to the eero cloud.** Every eero call goes through the backend, which holds the eero session on the server.
- **Two processes in one container.** A small supervisor script starts VictoriaMetrics on the loopback address `127.0.0.1:8428`, waits for it, and then starts the FastAPI backend. VictoriaMetrics is never published outside the container.
- **A built-in collector.** A background task in the backend reads your networks, eeros, devices, and the latest speed test from the eero cloud on a fixed interval and writes the samples into VictoriaMetrics. The charts read them back. Nothing is scraped, and nothing else needs to be deployed.

For the full component and data-flow description, see [Architecture](/reference/architecture/).

## What you can do

- **Monitor** network health, the internet connection, connected clients over time, eero health, and device insights on the [dashboard](/guides/dashboard/); run speed tests; see the mesh on an interactive topology map.
- **Manage devices**: search, filter, sort, and export the device table; rename, retype, block, and unblock devices; follow signal strength and roaming history. See [Devices](/guides/devices/).
- **Manage eeros**: check status, mesh quality, ports, and connections; turn the status light on or off and set its brightness; reboot a single eero. See [Eeros](/guides/eeros/).
- **Manage profiles**: create and delete profiles, and add schedules and bedtime pauses. See [Profiles and schedules](/guides/profiles-and-schedules/).
- **Change network settings** section by section: Wi-Fi and the guest network, internet and WAN, LAN and DHCP, DNS and filtering, members and notifications, updates and hardware. See [Network settings](/guides/network-settings/).
- **Keep your own history** of client counts, device signal, roaming, and optionally live WAN throughput. See [Metrics and charts](/guides/metrics-and-charts/).
- **Script it** through the same REST API that the dashboard uses. See the [REST API overview](/reference/api/overview/).

Writes that haven't been verified end to end against a live eero network stay disabled until you opt in. Controls that restart every eero say so before you apply them. See [Write gates](/configuration/write-gates/).

## Security model in one paragraph

eero-ui has no login of its own and no per-browser session. When you sign in, the server stores one eero session in its credential file, and every browser and script that can reach port 8000 then acts as that eero account: it can read your networks, change settings that restart every eero, block devices, sign the server out, or sign it in to a different eero account. Treat network access to port 8000 as full control of the eero account.

:::caution[Don't expose eero-ui to the internet]
Keep the dashboard on a trusted network, or put authentication in front of it with a reverse proxy or VPN. The `EERO_DASHBOARD_SESSION_SECRET` variable doesn't protect anything. See [Security](/reference/security/) and [Reverse proxy and TLS](/configuration/reverse-proxy/).
:::

## Next steps

- [Installation](/installation/): run the container with Docker or Docker Compose, or set it up without Docker.
- [Quick start](/getting-started/quick-start/): start the container, sign in, and tour the dashboard.
- [Environment variables](/configuration/environment-variables/): every setting and its default.
