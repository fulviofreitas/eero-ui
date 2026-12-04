# 🏗️ Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Svelte Frontend (SPA)                     │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐        │
│  │  Views  │  │Componts │  │ Stores  │  │   API   │        │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘        │
│       └────────────┴────────────┴────────────┘              │
└─────────────────────────────┬───────────────────────────────┘
                              │ HTTP/REST (/api/*)
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    FastAPI Backend                           │
│   routes/ ── deps.py ── EeroClient (eero-api SDK)            │
│   services/collector.py ──write──► VictoriaMetrics ◄──read── │
│                                     services/victoria.py     │
└─────────────────────────────┬───────────────────────────────┘
                              │ HTTPS
                              ▼
                    ┌──────────────────┐
                    │  Eero Cloud API  │
                    └──────────────────┘
```

## Why a Backend Proxy?

| Benefit | Description |
|---------|-------------|
| 🔒 **Security** | Eero session tokens stay server-side, never exposed to browser |
| ♻️ **Reuse** | Leverages existing [eero-api](https://github.com/fulviofreitas/eero-api) Python SDK |
| ⚡ **Caching** | Backend caches API responses (60s TTL) |
| 🛡️ **Rate Limiting** | Protects against accidental API abuse |

## Container Shape

The Docker image runs **two** processes, supervised by `container-start.sh` as PID 1:

```
[FastAPI :8000, published] ──writes──► [VictoriaMetrics :8428, loopback only, storage only]
        ▲                                        │
        └──────────────── reads ─────────────────┘
```

- **VictoriaMetrics** is started with a storage path, retention and `-httpListenAddr=127.0.0.1:8428` only. It has no `-promscrape.config`; nothing is scraped.
- **FastAPI** hosts the REST API, serves the built SPA, and runs the metrics collector.
- `container-start.sh` waits up to 30 s for VictoriaMetrics to answer `/health` (a timeout is a warning, not fatal), forwards `SIGTERM` to both children on `docker stop`, and exits non-zero if either child dies so Docker's restart policy applies.

The `eero-prometheus-exporter` is **not** part of the image, the Python environment or the runtime. See [[Metrics]] for running it as an optional, wholly separate container.

## Metrics Pipeline

```
MetricsCollector (asyncio task in the FastAPI lifespan)
   │  every EERO_DASHBOARD_COLLECTION_INTERVAL seconds
   │  reads through the shared EeroClient + transformers.py
   ▼
VictoriaMetricsClient.write()  ──POST /api/v1/import (NDJSON)──►  VictoriaMetrics
                                                                        │
routes/metrics.py  ◄── VictoriaMetricsClient.query_range() ◄────────────┘
   │
   ▼
SpeedtestChart / ClientCountChart / signal history
```

The collector reads every network on the account, normalises with the same `transformers.py` the routes use, and writes one batch per cycle with a single timestamp. `VictoriaMetricsClient` holds one shared `httpx.AsyncClient` that is closed on shutdown. Failures are logged, counted into `eero_collector_errors_total{reason}` and reported by `GET /api/metrics/health`; they never reach the request path.

The **metric contract** — eight metric names with exact label sets, preserved from the exporter so history stays continuous — is documented in [[Metrics]].

## Authentication

```mermaid
sequenceDiagram
    participant User
    participant Dashboard
    participant Backend
    participant Eero Cloud

    User->>Dashboard: Enter email/phone
    Dashboard->>Backend: POST /api/auth/login
    Backend->>Eero Cloud: Request OTP
    Eero Cloud-->>User: Send OTP via SMS/email
    User->>Dashboard: Enter OTP
    Dashboard->>Backend: POST /api/auth/verify
    Backend->>Eero Cloud: Validate OTP
    Eero Cloud-->>Backend: Session token
    Backend-->>Backend: SDK writes credential file (schema 2, 0600, atomic)
    Backend-->>Dashboard: Set httpOnly cookie
```

- The eero session token is sent to the eero cloud as the `X-User-Token` request header by the SDK. The legacy `s=` cookie transport is off unless `EERO_DASHBOARD_SDK_LEGACY_COOKIE=true`.
- One `EeroClient` singleton (`deps.py`) is shared by every route and the collector. It is built with `use_keyring=False` (pinned: single-file storage, no keyring fallback chain), `send_legacy_cookie` and `get_retries` from settings.
- `require_auth` is the cheap gate: "a token exists on disk". `GET /api/auth/status` is the truthful one: it probes `get_account()` and reports `reason: "expired"` (clearing the token) when the cloud rejects the session.

## Exception Layer

`main.py` registers one FastAPI handler per `eero-api` exception class, so routes no longer wrap SDK errors into a blanket 500. The SDK message is never surfaced; `detail` is a static string.

| SDK exception | HTTP | Body extras |
|---|---|---|
| `EeroAuthenticationException` | 401 | `reason: "expired"`, token cleared, `WWW-Authenticate: Bearer` |
| `EeroNotFoundException` | 404 | |
| `EeroAccessDeniedException` | 403 | |
| `EeroPremiumRequiredException` | 402 | `type: "premium_required"` |
| `EeroFeatureUnavailableException` | 409 | `type: "feature_unavailable"`, `error_code` |
| `EeroClientBlockedException` | 503 | |
| `EeroRateLimitException` | 429 | `Retry-After: 60` |
| `EeroValidationException` | 422 | `detail: {field, message}` |
| `EeroNetworkException`, `EeroTimeoutException` | 503 | |
| `EeroAPIException` | 502 | `error_code`/`status_code` logged; envelope only at DEBUG |
| `EeroException` | 500 | generic |

Two eero-ui-specific exceptions use the same shape: `ExperimentalWriteDisabledError` → `403 {"type": "experimental_disabled"}` and `AccountIdentityWriteDisabledError` → `403 {"type": "account_identity_disabled"}`.

## Request Guards

- **CSRF** — a middleware rejects every `POST`/`PUT`/`PATCH`/`DELETE` under `/api/` that does not carry `X-Requested-With: eero-ui` with `403 {"type": "csrf"}`. A cross-site form or `no-cors` fetch cannot set that header. `GET`/`HEAD`/`OPTIONS` are exempt.
- **Path identifiers** — every `{network_id}`, `{eero_id}`, `{profile_id}` and `{device_id}` is validated by a router-level dependency (`validate_request_path_ids`) against the SDK's identifier grammar before any SDK call or PromQL selector is built; a bad value is a static `400`.
- **Write gates** — `require_experimental_writes` and `require_account_identity_writes` (`deps.py`) implement `EERO_DASHBOARD_EXPERIMENTAL_WRITES` and `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES`. Settings-class routes in `networks.py` each depend on their own module-level gate constant (`_SQM_GATE`, `_DHCP_GATE`, …) so a family can be opened independently once it is live-verified.
- **Rate limits** — slowapi, keyed by remote address: `5/minute` on login and verify; shared scopes such as `settings_writes` (2/minute), `experimental_writes` (10/minute), `speedtest` (2/minute). Shared scopes are used deliberately: a per-path limit is bypassable by varying the path parameter.
- **Passthrough hygiene** — routes that return an undocumented raw payload from the SDK pass it through `strip_sensitive_keys`, which removes any key that looks like a password, PSK, token, secret, PIN or verification code.

## Frontend

The frontend is a SvelteKit SPA (adapter-static, Svelte 5 runes). It never talks to the eero cloud: every request goes through `lib/api/client.ts`, which refuses any URL that does not resolve to the page's own origin under `/api/`, adds `X-Requested-With: eero-ui` to every request, retries transient failures on `GET` only and never retries a write.

### App shell

`routes/+layout.svelte` renders the shell from `lib/components/shell/`:

| Piece | What it does |
|---|---|
| `Sidebar.svelte` | Grouped navigation — **Monitor** (Dashboard, Topology, Diagnostics, Roaming), **Inventory** (Devices, Eeros, Profiles, with counts) and **Configure** (Network settings, Account). Persistent from 1024 px; below that it is a drawer, `inert` while closed |
| `TopBar.svelte` | Breadcrumbs, the network switcher (a native `<select>`), global search, theme toggle and the user menu. While a settings-class write is in flight for the selected network, the switcher's status reads **Applying…** |
| `nav.ts` | The one list of destinations; the sidebar, breadcrumbs, command palette and `g` go-to shortcuts all read from it |
| `inventory.ts` | A small read-only eero/profile cache for the selected network, used for sidebar counts, breadcrumb names and the palette; pages refresh it after an eero or profile write |
| `settings-index.ts` | Setting names (Wi-Fi password, DHCP, UPnP, …) the palette maps to the section that holds them |

Global search is `common/CommandPalette.svelte`, opened by `⌘K` / `Ctrl+K`, `/` or the top-bar search button. It groups results into Devices, Eeros, Profiles, Networks, Pages and Settings, remembers recent picks, and only ever navigates — nothing in the palette runs a write. The palette and the shortcuts sheet are loaded on first use. Keyboard shortcuts are defined once in `lib/shortcuts.ts`.

### Routes

| Route | Page |
|---|---|
| `/` | Dashboard: Internet, Devices, Eeros and Profiles stat cards, speed test, connected clients, eero health table, device insights |
| `/devices`, `/devices/[id]` | Device table (URL-encoded filters, bulk block/unblock, virtualized rows) and device detail |
| `/eeros`, `/eeros/[id]` | Eero grid/list and eero detail |
| `/profiles`, `/profiles/[id]` | Profile grid/list and profile detail |
| `/topology` | Interactive mesh map (`@xyflow/svelte`) |
| `/network/[id]` | Network settings **Overview** |
| `/network/[id]/[section]` | One network settings section (below) |
| `/account` | Account details |
| `/login` | Sign-in |

The dashboard's Profiles card counts each known device once, however many profiles list it.

### Network settings sections

`routes/network/[id]/+layout.svelte` owns what every section shares: the network fetch, the page header (name, status, Refresh, Rename) and the section rail (a list from 1024 px, a select below). `routes/network/[id]/[section]/+page.svelte` imports the section component from `lib/components/network/sections/` only when it is opened, so one section never pulls in another, and moving between sections does not refetch the network. The list of sections lives in `sections/network-sections.ts`.

| Section | Path | Contents |
|---|---|---|
| Overview | `/network/<id>` | Overview, hardware and features, location, subscription, system, insights, data usage, technical details |
| Wi-Fi & security | `wifi` | Wi-Fi password, guest network and its password, WPA3 (overall and per band), band steering, fast transition, MLO, hide 5 GHz, Passpoint, proxied nodes |
| Internet & WAN | `internet` | WAN type (DHCP, Static IP or PPPoE; shown, not yet writable through eero-api) and WAN IP, IPv6, SQM, UPnP, NAT, multi-static IP, dynamic DNS, secondary WAN access, backup internet |
| LAN & DHCP | `lan` | DHCP & NAT (Automatic, Manual IP or Bridge, with the range and lease), subnets, DHCP reservations, port forwards |
| DNS & filtering | `dns` | DNS servers and caching, premium DNS, content filter |
| Members & notifications | `access` | Members and invites, notifications |
| Updates & hardware | `system` | Firmware and preferred update hour, power saving and its schedules, Thread |
| Diagnostics | `diagnostics` | Speed test, network health, WAN throughput, speed test history, network scan, events, channel utilisation |
| Roaming | `roaming` | Devices moving between eeros (also in the sidebar's Monitor group) |

Network rename is one step: the rename dialog states inline that the change is **Not verified** and **Restarts network**, and Save performs the write. It stays behind `EERO_DASHBOARD_EXPERIMENTAL_WRITES` and the per-network settings lock.

### Design system

- **Tokens and global classes** — `frontend/src/app.css` defines the tokens (type scale, 4 px spacing grid, radii, control and row sizes, colours for both themes, elevation, z-index, motion) and the global classes for page frame, layout grids, cards, buttons, segmented controls, tabs and section rail, badges and safety tags, setting rows, form controls, tables and their views, states, overlays and data-viz helpers.
- **Shared components** — `frontend/src/lib/components/common/` renders through those classes: `Button`, `Card`, `StatusBadge`, `SegmentedControl`, `SafetyTag`, `SettingRow`, `PageHeader`, `DetailHeader`, `Breadcrumbs`, `DataTable` and `TableViewSwitch`, `EmptyState`, `ErrorState`, `Skeleton`, `ConfirmDialog`, `RenameModal`, `ExperimentalGate`, `PremiumGroup` and others. Feature components live next to them (`dashboard/`, `device/`, `eero/`, `network/`, `profile/`, `topology/`, `account/`, `charts/`).
- **Tables** — `DataTable` is the one data table: keyboard-accessible sorting, column visibility, and three views from `TableViewSwitch` — Detailed, Compact and List. The view is remembered per table in local storage (`datatable:<id>:view`); without a stored choice, List is the default below 768 px. The switch shows only from four rows (`VIEW_SWITCH_MIN_ROWS`), since smaller tables look the same in every view. Row actions (edit, delete, reorder) live in one kebab row menu. Eeros and Profiles use these table views as their only view control.
- **Write safety on the control** — `SafetyTag` marks settings that restart every eero (**Restarts network**) and writes not verified end-to-end (**Not verified**). A tag sits on the control it describes, never on a card header; a control that is both shows only **Restarts network** and its confirm dialog says the write is unverified. Each settings section with restarting controls opens with one restart banner. `ExperimentalGate` and the gated controls keep unverified writes visible but disabled with "Disabled by operator" when `EERO_DASHBOARD_EXPERIMENTAL_WRITES` is off. `stores/settingsLock.ts` holds the per-network applying lock that drives the top bar's **Applying…** badge.
- **Accessibility** — the UI targets WCAG 2.2 AA: 4.5:1 text contrast, visible focus rings, pages that reflow without horizontal scrolling down to 320 px, polite live regions for toasts and search results, and no chart or transition animation under `prefers-reduced-motion`.

## Code Structure

```
eero-ui/
├── backend/
│   ├── app/
│   │   ├── main.py         # FastAPI app, lifespan, exception handlers, CSRF guard
│   │   ├── config.py       # Settings (EERO_DASHBOARD_*)
│   │   ├── deps.py         # EeroClient singleton, auth and write gates
│   │   ├── transformers.py # Raw API → normalised models, identifier validation
│   │   ├── routes/         # auth, networks, devices, eeros, profiles, metrics, account
│   │   └── services/
│   │       ├── collector.py   # MetricsCollector
│   │       └── victoria.py    # VictoriaMetricsClient (write + read)
│   └── pyproject.toml
├── container-start.sh      # two-process supervisor
├── scripts/
│   ├── smoke-test-image.sh          # image smoke test
│   ├── check-history-continuity.sh  # metric continuity across the upgrade
│   └── live-verify.py               # read-only snapshot/diff for live verification
└── frontend/
    ├── src/
    │   ├── lib/
    │   │   ├── api/        # API client (same-origin /api/ only; writes use retries: 0)
    │   │   ├── stores/     # Svelte stores; settingsLock.ts holds the per-network applying lock
    │   │   ├── charts/     # shared Chart.js defaults and theming
    │   │   ├── shortcuts.ts # keyboard shortcut table
    │   │   └── components/
    │   │       ├── common/   # shared design-system components
    │   │       ├── shell/    # sidebar, top bar, user menu, nav model
    │   │       ├── network/sections/ # one component per network settings section
    │   │       └── …         # feature components (dashboard, device, eero, profile, topology, …)
    │   ├── routes/         # Pages; network/[id]/[section] holds the settings sections
    │   └── app.css         # design-system tokens and global classes
    └── package.json
```
