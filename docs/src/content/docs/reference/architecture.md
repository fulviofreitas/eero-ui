---
title: Architecture
description: See how eero-ui is built, from the two-process container (start order, health wait, shutdown, and exit behavior) and the image build stages to the request flow to the eero cloud, the metrics pipeline, error mapping, the SvelteKit frontend shell, and the data on disk.
---

eero-ui is one Docker image that runs two processes: a FastAPI backend and an embedded VictoriaMetrics store. The backend serves the dashboard, proxies every eero cloud call through the eero-api SDK, and collects metrics. This page describes how the pieces fit together.

```text
                     ┌──────────────────────── container ────────────────────────┐
Browser ──HTTP──►    │ :8000  FastAPI (uvicorn, one worker)                      │
  /       app files  │   ├── SvelteKit app (frontend/build)                      │
  /api/*  REST API   │   ├── /api routes ──► EeroClient (eero-api) ──HTTPS──────────► eero cloud
                     │   └── metrics collector ──► EeroClient (same instance)    │
                     │            │ writes                    ▲ reads (charts)   │
                     │            ▼                           │                  │
                     │ 127.0.0.1:8428  VictoriaMetrics (storage only)            │
                     │                                                           │
                     │ /data  (volume)  session/  victoria-metrics/              │
                     └───────────────────────────────────────────────────────────┘
```

## Container processes

`container-start.sh` runs as PID 1 and supervises two child processes. It stays running for the life of the container so that it can stop both children in order.

### Start order

1. Prints a banner with the collection interval and the retention period, and exports `EERO_DASHBOARD_COLLECTION_INTERVAL` for the backend. The banner shows the interval as set, before the backend raises values below 10 to 10.
2. Starts VictoriaMetrics in the background with `-storageDataPath=/data/victoria-metrics`, `-retentionPeriod` from `EERO_DASHBOARD_METRICS_RETENTION` (default `1y`), and `-httpListenAddr=127.0.0.1:8428`. Its output is prefixed with `[victoria] `.
3. Polls `http://127.0.0.1:8428/health` once a second for up to 30 seconds. If VictoriaMetrics isn't ready by then, it logs `WARNING: VictoriaMetrics did not become ready within 30s; continuing anyway.` and goes on; chart requests then fail at request time instead of the container hanging.
4. Starts the backend in the background with `python -m uvicorn app.main:app --host 0.0.0.0 --port 8000`: one worker, on port 8000. Its output is prefixed with `[api] `. `EERO_DASHBOARD_HOST` and `EERO_DASHBOARD_PORT` don't change this command.

### Exit behavior

If either child exits on its own, the supervisor logs `ERROR: victoria-metrics exited unexpectedly (status N).` or `ERROR: FastAPI/uvicorn exited unexpectedly (status N).`, stops the other child (`SIGTERM`, then `SIGKILL` after 10 seconds), and exits with the failed child's status, so Docker's restart policy applies. In a crash loop, the last `[api]` or `[victoria]` lines in the log name the cause.

### Shutdown order

On `SIGTERM` (`docker stop`) or `SIGINT`, the supervisor stops the children one at a time:

1. Sends `SIGTERM` to uvicorn, so that in-flight requests and the collector's current cycle can finish, and waits up to 10 seconds before sending `SIGKILL`.
2. Does the same for VictoriaMetrics.
3. Exits with status `0`.

The two waits add up to 20 seconds at most. Docker's default stop timeout is 10 seconds, so a slow shutdown can be cut short by Docker; raise it with `docker stop -t` or `stop_grace_period` in Compose if you need the full sequence.

## Image build

The `Dockerfile` has three stages:

| Stage | Base image | What it does |
|---|---|---|
| `frontend-builder` | `node:24-alpine` | Runs `npm ci` and `npm run build` in `frontend/`. |
| `vm-downloader` | `alpine:latest` | Downloads the VictoriaMetrics `v1.157.0` release for the target architecture: `arm64`, or `amd64` for anything else. |
| `runtime` | `python:3.14-slim` | Copies `uv`, installs `curl` and `procps`, installs exactly the Python versions in `backend/uv.lock`, copies `backend/app`, the built frontend, and `container-start.sh`, and creates `/data/session` and `/data/victoria-metrics`. |

The runtime image sets `EERO_DASHBOARD_COOKIE_FILE=/data/session/session.json`, `EERO_DASHBOARD_COLLECTION_INTERVAL=60`, `EERO_DASHBOARD_METRICS_RETENTION=1y`, `EERO_DASHBOARD_DEBUG=false`, and the unused `EERO_DASHBOARD_HOST` and `EERO_DASHBOARD_PORT`. It exposes port 8000 and runs `/app/container-start.sh`. It has no `USER` instruction and no `HEALTHCHECK`; the repository's `docker-compose.yml` adds the health check.

## Request flow

Every eero call goes through the backend; the browser never contacts the eero cloud.

1. The dashboard calls a same-origin `/api/...` URL through its API client, which adds `X-Requested-With: eero-ui` to every request and times out after 30 seconds.
2. The CSRF middleware rejects a `POST`, `PUT`, `PATCH`, or `DELETE` without that header with `403` `csrf`.
3. Router-level and route-level dependencies run: path-ID validation, write gates, and the session check. For the order, see [Order of checks](/reference/api/overview/#order-of-checks).
4. Rate limits apply to the routes that have one.
5. The handler calls the shared `EeroClient`. eero-api caches reads for 60 seconds, retries failed reads up to `EERO_DASHBOARD_SDK_GET_RETRIES` times (default `1`, at most `3`), and never retries writes.
6. The backend normalizes the eero cloud's response into a stable shape and returns JSON.

### One client per process

The backend builds one `EeroClient` per process, the first time a request or the collector needs it, and shares it among every route, every browser, and the metrics collector. It holds the session from the credential file; that is why one sign-in signs in every client. See [Authentication and sessions](/configuration/authentication/#no-per-browser-session).

In-process state lives with it: rate-limit counters, the 90-second speed test guard, the 30-minute firmware update cooldown, and the collector's error counts. All of it resets on restart, and none of it would be shared between workers, which is why the backend must run as one worker.

### Error mapping

The backend maps each eero-api exception to a fixed HTTP response, so a client can tell an expired session (`401`), a missing subscription (`402`), a denied action (`403`), an unavailable feature (`409`), a rejected value (`422`), an eero rate limit (`429`), an eero cloud error (`502`), and an unreachable cloud or a blocked client version (`503`) apart. The eero cloud's own message never reaches `detail`. For every body and what to do about it, see [Errors](/reference/errors/).

## Metrics pipeline

```text
MetricsCollector (asyncio task started with the backend)
  every EERO_DASHBOARD_COLLECTION_INTERVAL seconds
  reads through the shared EeroClient, normalizes the results
        │
        ▼  POST /api/v1/import  (newline-delimited JSON)
VictoriaMetrics  127.0.0.1:8428  ──or── EERO_DASHBOARD_VICTORIA_METRICS_URL
        │
        ▼  /api/v1/query_range, /api/v1/query
/api/metrics/* routes  ──►  dashboard charts
```

- The collector starts when the backend starts and is canceled when it stops, before the eero client and the VictoriaMetrics client close.
- One HTTP client talks to VictoriaMetrics for both the collector's writes and the chart reads, at `EERO_DASHBOARD_VICTORIA_METRICS_URL`.
- Collector failures are logged and counted, and reported by `GET /api/metrics/health`; they never affect API requests.

For metric names, labels, and collection details, see the [Metrics reference](/reference/metrics/).

## Serving the dashboard

When `frontend/build` exists, the backend serves the dashboard itself:

- `/_app/...` is served as static files.
- Any other path that matches a file in the build is served as that file. Every other path returns `index.html`, so the app's client-side routes, such as `/devices` or `/network/YOUR-NETWORK-ID/dns`, work on reload.
- `/metrics` and unknown `/api/...` paths return `404` `{"detail": "Not Found"}` instead of the app.
- A path that resolves outside the build directory returns `index.html` and logs `Path traversal attempt blocked`.

## Frontend

The frontend is a SvelteKit single-page app built with the static adapter and Svelte 5 runes, with Chart.js for charts and `@xyflow/svelte` for the topology map.

### API client

`frontend/src/lib/api/client.ts` is the only way the app calls the backend. It refuses any URL outside the page's own origin and `/api/`, sends `X-Requested-With: eero-ui` on every request, retries reads up to twice on server and network errors, and never retries a write. On a `401`, it signals the app to return to the **Sign in** page, passing `reason: "expired"` when the session expired.

### App shell

The root layout renders the shell from `frontend/src/lib/components/shell/`, and every page renders inside its one main area:

| Part | What it does |
|---|---|
| Sidebar | Grouped navigation: **Monitor** (**Dashboard**, **Topology**, **Diagnostics**, **Roaming**), **Inventory** (**Devices**, **Eeros**, **Profiles**, with counts), and **Configure** (**Network settings**, **Account**). A drawer below 1024 px. |
| Top bar | Breadcrumbs, the network switcher, global search, the theme button, and the user menu. The switcher reads **Applying…** while a settings write is in flight for the selected network. |
| `nav.ts` | The one list of destinations. The sidebar, breadcrumbs, global search, and the `g` go-to shortcuts read from it. |

### Network settings sections

`/network/YOUR-NETWORK-ID` opens the **Overview**; each section is its own page at `/network/YOUR-NETWORK-ID/<section>`. The shared layout loads the network once and renders the page header and the section rail, and each section's component is loaded only when you open it, so moving between sections doesn't reload the network. The list lives in `frontend/src/lib/components/network/sections/network-sections.ts`:

| Section | Path segment |
|---|---|
| **Overview** | none |
| **Wi-Fi & security** | `wifi` |
| **Internet & WAN** | `internet` |
| **LAN & DHCP** | `lan` |
| **DNS & filtering** | `dns` |
| **Members & notifications** | `access` |
| **Updates & hardware** | `system` |
| **Diagnostics** | `diagnostics` (also in the **Monitor** group) |
| **Roaming** | `roaming` (also in the **Monitor** group) |

For what each section holds, see [Network settings](/guides/network-settings/).

### Design system

- **Tokens and global classes** are defined in `frontend/src/app.css`: type scale, spacing, radii, control sizes, colors for both themes, elevation, z-index, and motion, plus the classes for cards, buttons, badges, setting rows, form controls, tables, and states.
- **Shared components** live in `frontend/src/lib/components/common/`, including `Button`, `Card`, `StatusBadge`, `SegmentedControl`, `SafetyTag`, `SettingRow`, `PageHeader`, `DetailHeader`, `DataTable`, `TableViewSwitch`, `EmptyState`, `ErrorState`, `Skeleton`, `ConfirmDialog`, and `ExperimentalGate`.
- **Tables** render through `DataTable`, which offers **Detailed**, **Compact**, and **List** views, remembered per table in local storage. Without a stored choice, List is the default below 768 px; the view switch appears from four rows.
- **Write safety** is shown on the control: `SafetyTag` renders **Restarts network** or **Not verified**, gated controls stay visible but disabled with **Disabled by operator**, and a per-network lock in the browser drives **Applying…**.

For the rules that contributors follow, see [Development](/project/development/#frontend-conventions).

## Data on disk

Everything that persists lives under `/data`, one volume:

| Path | Written by | Contents |
|---|---|---|
| `/data/session/session.json` | eero-api | The credential file with the eero session. Set by `EERO_DASHBOARD_COOKIE_FILE`. |
| `/data/session/preferred-network.json` | eero-ui | `{"network_id": "..."}`, the selected network, mode `0600`. Deleted on sign-out. |
| `/data/victoria-metrics/` | VictoriaMetrics | The metrics history, kept for `EERO_DASHBOARD_METRICS_RETENTION`. |

Nothing else is stored on the server: the backend has no database. The browser keeps only interface state in local storage, such as the theme, the selected network, table views, and recent searches. To back up the volume, see [Back up the data volume](/installation/#back-up-the-data-volume).

## Source layout

| Path | Contents |
|---|---|
| `backend/app/main.py` | FastAPI app, startup and shutdown, exception handlers, CSRF middleware, health route, dashboard serving |
| `backend/app/config.py` | Environment variable parsing |
| `backend/app/deps.py` | The shared eero client, session check, write gates, path-ID validation, network selection |
| `backend/app/transformers.py` | Response normalization, identifier validation, `strip_sensitive_keys` |
| `backend/app/mesh_topology.py` | Resolves each eero's upstream and downstream eeros from the eero list |
| `backend/app/routes/` | `auth`, `networks`, `devices`, `eeros`, `profiles`, `metrics`, `account` |
| `backend/app/services/` | `collector.py` (metrics collector), `victoria.py` (VictoriaMetrics client), `wan.py` (live WAN throughput), `roaming.py` (roaming derivation) |
| `frontend/src/routes/` | Pages, including `network/[id]/[section]` for the settings sections |
| `frontend/src/lib/` | API client, stores, shell, shared and feature components |
| `container-start.sh` | The two-process supervisor |
| `scripts/` | Image smoke test, history continuity check, screenshot and page-check renderer, read-only live verification tool |

## Related pages

- [Security](/reference/security/): the threat model behind the single shared session.
- [Metrics reference](/reference/metrics/): the metric contract.
- [Errors](/reference/errors/): every error body.
- [Installation](/installation/): ports, volumes, and image tags.
