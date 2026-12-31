# Documentation site: summary of changes

The eero-ui documentation is a Starlight site in `docs/`, deployed to Cloudflare Pages at
<https://eero-ui-docs.pages.dev/>. This file lives in the docs project root, outside
`src/content/docs/`, so the site doesn't publish it.

The site replaces the GitHub wiki. The `wiki/` directory and the workflow that synced it are
removed.

## What changed

### Added

- `docs/` Astro project: `package.json` (`eero-ui-docs`, private, `engines.node >=22.23.4`),
  `package-lock.json` (generated with npm 11, the version that ships with the Node 24 used in
  CI), `astro.config.mjs`, `tsconfig.json`, `src/content.config.ts`, `.gitignore`, and
  `README.md`.
- Dependencies that match the eero-api docs site: Astro 7 (7.4.14 installed), Starlight 0.43
  (0.43.2), `starlight-llms-txt` 0.12 (0.12.0), `sharp`, and the Fontsource packages for Space
  Grotesk, Inter, and JetBrains Mono.
- 43 pages (about 99,000 words) under `src/content/docs/`.
- Design files ported from eero-api: `src/styles/theme.css`, `site.css`, and `reference.css`,
  and `src/components/Hero.astro`, `MarkdownContent.astro`, `InstallStrip.astro`, and
  `FeatureGrid.astro`.
- `src/assets/logo.png` (128 px) and `public/favicon.png` (64 px), resized from the app's
  `frontend/static/logo.png`, so the docs carry the same mark as the dashboard.
- `.github/workflows/deploy-docs.yml` (**🌐 Deploy Docs**).

### Changed

| File | Change |
|---|---|
| `README.md` | Header **Documentation** link and the docs table now point at the site (Installation, Configuration, Using the dashboard, REST API, Security, Troubleshooting, Upgrading to 6.0, `llms.txt`). Inline wiki links now point at the matching site pages. |
| `.github/workflows/ci.yml` | Docs-only filter changed from `^(docs\|wiki)/` to `^docs/`. |
| `.github/workflows/docker-publish.yml` | Image documentation label set to `https://eero-ui-docs.pages.dev/`. New **Detect Changes** job, described in [Docker image rebuilds](#docker-image-rebuilds). |
| `Dockerfile` | `org.opencontainers.image.documentation` label set to `https://eero-ui-docs.pages.dev/`. |
| `.dockerignore` | Excludes `docs/` from the build context. `docs/node_modules` and `docs/dist` were previously uploaded with the context, although the `Dockerfile` never copied them. |
| `.codacy.yml` | `docs/screenshots/**` widened to `docs/**`, which also covers `docs/package-lock.json`. |
| `.gitignore` | Ignores knowledge-graph tool output folders at any depth. |
| `frontend/src/lib/components/network/WanThroughputCard.svelte` | The **Configuration** help link now opens the `EERO_DASHBOARD_WAN_LIVE_USAGE` section of the site's environment variables page instead of the wiki. No test asserts on the link. |
| `frontend/src/design-rules.test.ts`, `backend/app/services/roaming.py` | Comments that cited wiki pages now cite the matching site pages. |

### Removed

- `wiki/` (12 pages) and `.github/workflows/sync-wiki.yml`.

The backend Python tools (ruff, black, isort, and pytest run from `backend/` with explicit
paths) and the frontend ESLint and Prettier configs (run from `frontend/`) can't reach `docs/`,
so their configs are unchanged.

## Structure

| Sidebar group | Pages |
|---|---|
| Start here | Introduction, Installation, Quick start |
| Configure | Environment variables, Authentication and sessions, Write gates, Reverse proxy and TLS |
| Use the dashboard | Dashboard and networks, Devices, Eeros, Profiles and schedules, Network settings, Metrics and charts, Account |
| Reference | REST API (collapsed: Overview plus 14 resource pages), Metrics, Security, Architecture, Error types |
| Help (collapsed) | FAQ, Troubleshooting |
| Project (collapsed) | Upgrading to 6.0, Development, CI/CD, Dependency updates, Roadmap, Contributing, Use with AI agents, Changelog (external link, opens in a new tab) |

The REST API pages are `auth`, `networks`, `wifi-and-security`, `dns-and-filtering`,
`lan-and-dhcp`, `internet-and-wan`, `members-and-notifications`, `updates-and-power`,
`insights-and-usage`, `devices`, `eeros`, `profiles`, `metrics`, and `account`. The sidebar
generates the group from `src/content/docs/reference/api/` and orders it by each page's
`sidebar.order`.

### Wiki migration

| Wiki page | Site page or pages |
|---|---|
| Home | Home page, Introduction |
| Installation | Installation, Quick start |
| Configuration | Environment variables, Authentication and sessions, Write gates, Upgrading to 6.0 |
| Architecture | Architecture |
| Metrics | Metrics reference, Metrics and charts |
| API-Reference | REST API overview and resource pages, Error types |
| Security | Security, Authentication and sessions |
| Troubleshooting | Troubleshooting, FAQ |
| Development | Project > Development |
| CI-CD | Project > CI/CD |
| Dependency-Updates | Project > Dependency updates |
| Roadmap | Project > Roadmap |

## Design

- Tokens, fonts, and components match the eero-api site: dark background `#0a0d12`, accent
  `#2ee59d` (dark) and `#047857` (light), cyan secondary `#22c8ee`, and an opaque header
  (`--sl-color-bg-nav` at 0.98 alpha in both themes). Fonts are bundled through Fontsource, so
  pages make no third-party font requests.
- The home hero shows the synthetic-data dashboard screenshot in a window frame, with the dark
  or light capture chosen by the theme. The install strip shows `docker run`, Docker Compose,
  and `./start.sh`, each with a copy button.
- API tags use the eero-api `api-tag` pills: `write`, `restarts mesh` (`reboot`),
  `experimental write` (`unverified`), `deprecated`, and a new `session required` (`auth`)
  variant in indigo, with a square marker so it doesn't rely on color. Its text contrast is
  10.27:1 (dark) and 8.33:1 (light).
- The eero-ui logo (navy shield, mint "e") matches the accent hue. In dark mode the shield
  outline has low contrast against the header; the mint "e" stays legible.

## Verification

| Check | Result |
|---|---|
| `npm run build` | Exit 0; 44 HTML files; Pagefind index in `dist/pagefind/`; `llms.txt`, `llms-full.txt`, `llms-small.txt`, `_llms-txt/guides.txt`, and `_llms-txt/rest-api-reference.txt` present |
| Internal links and anchors (custom parser over every HTML file in `dist/`) | 5,032 links and 2,391 `#anchors` checked, 0 broken |
| Sidebar spot-check (served `dist/` from its root) | All 42 sidebar pages and 9 other files (home, `llms*.txt`, Pagefind, favicon, sitemap) return 200 |
| REST API coverage (accuracy reviewer's script versus the live app) | 149 of 149 `/api` operations documented, each exactly once |
| Accuracy review (two independent reviewers, no access to the writers' notes) | 25 fixes applied; about 394 bold UI labels matched against the Svelte source; all 13 environment variables that the code reads are documented |
| Hard-constraint grep (docs source, `dist/` including `llms*.txt`, README, workflows, diff) | Clean |
| PII grep (emails, MACs, IPv4, IPv6, phone numbers outside the placeholder ranges) | Clean; the only matches are CSS `::before` selectors |
| Backend: ruff, black, isort (latest, as CI runs them) | Pass |
| Backend: pytest | 1,080 passed |
| Frontend: `npm run lint`, `npm run check`, `vitest` | Pass; svelte-check 0 errors in 1,112 files |
| Docker image build and `scripts/smoke-test-image.sh` | Not run locally: the pod has no Docker, and the smoke test needs a pre-authenticated eero session file. CI's **Docker Build Test** job builds the image. |
| `zizmor` and `actionlint` on `deploy-docs.yml` and `docker-publish.yml` | Clean. The findings in `ci.yml` existed before this change and are unchanged. |
| Visual check (home, guide, and API pages in light and dark at 1440 px; home and two content pages at 375 px) | No horizontal scroll at 375 px; header stays opaque when scrolled |

### Screenshots

Approved after a visual check (synthetic data from `scripts/render-readme-screenshots.py`):
`dashboard--dark--1440`, `dashboard--light--1440`, `devices--dark--1440`,
`device-detail--dark--1440`, `eeros--dark--1440`, `eero-detail--dark--1440`,
`network-overview--dark--1440`, `network-internet--dark--1440`,
`network-diagnostics--dark--1440`, and `topology--dark--1440`, all in `docs/screenshots/readme/`.
They show the fictional "Maple Street" network, `@example.com` addresses, documentation-range
public IPs (`203.0.113.x`), locally administered MACs (`02:00:00:…`), and private LAN addresses
(`192.168.4.x`).

Rejected or not used:

| Image | Reason |
|---|---|
| `docs/screenshots/roaming/network-tab-dark.png`, `device-section-dark.png` | No PII (placeholder MACs such as `aa:bb:cc:dd:ee:01`), but they show the pre-7.0 app shell, so they misrepresent the current UI. |
| `docs/screenshots/6.0/*` (100 files) | Historical before-and-after record of the 6.0 UI, which predates the 7.0 design system. Not inspected one by one and not used. |
| The other `docs/screenshots/readme/*` captures (light variants of inner pages, `dashboard--dark--390`) | Not needed, so not inspected and not used. |

## Deployment decisions

- **Static output only:** no `@astrojs/cloudflare` adapter, no SSR, and no committed wrangler
  config or `.env` file. `site` is `https://eero-ui-docs.pages.dev` with no `base`.
- **Pages project:** `eero-ui-docs`, created through the Cloudflare API as a Direct Upload
  project (production branch `master`, subdomain `eero-ui-docs.pages.dev`, no Git source).
  There is no Cloudflare Git integration.
- **Secrets:** `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets, set
  through stdin with `gh secret set`. No `CLOUDFLARE_*` secrets existed before.
- **Workflow:** `deploy-docs.yml`, copied from eero-api's `deploy.yml`, with the same action
  SHAs: `actions/checkout@3d3c42e…` (v7), `actions/setup-node@8fccf15…` (v7), and
  `cloudflare/wrangler-action@953926a…` (v4) with wrangler 4.171.0. It runs on pushes to `master`
  that touch `docs/**` or the workflow file, and on `workflow_dispatch`. It has one production
  concurrency group with no cancellation, `permissions: {}` at the top level and
  `contents: read` plus `deployments: write` on the job, `persist-credentials: false`, and
  Node 24 with no dependency cache, which avoids zizmor's cache-poisoning finding. The file is
  named `deploy-docs.yml` so it isn't confused with the Docker publish workflow.
- **Commit type:** `docs:` doesn't trigger a semantic-release version (only `docs(README)`
  does), so publishing the site cuts no release.

### Docker image rebuilds

Before this change, every push to `master` that passed CI rebuilt and pushed the Docker image,
docs-only pushes included. `docker-publish.yml` runs on `workflow_run` after **Release**, and
`workflow_run` triggers don't support `paths` filters. The new **Detect Changes** job diffs the
built commit against the latest `v*` tag, using the same docs-only regex as `ci.yml`:

- A release commit is the tag itself, so the diff is empty and the image builds.
- Manual runs, pull requests, and a missing tag always build.
- Any non-docs change since the last release builds.

After an unreleased code change, for example a `chore(deps)` commit, later docs-only pushes
still rebuild until the next release.

### Not done

Pull requests don't build the docs site. A Renovate update to `docs/package.json` that breaks
the Astro build shows up only as a failed **Deploy Docs** run after the merge. Renovate manages
`docs/package.json` through `config:recommended`, and the docs minor and patch updates join the
auto-merged npm group. A docs build job on pull requests would close this gap.

## Wiki and code discrepancies

The code wins in every case below, and the site states the corrected behavior.

### Security and sessions

- The wiki described an httpOnly dashboard session cookie signed with
  `EERO_DASHBOARD_SESSION_SECRET`. No cookie and no per-browser session exist: the server holds
  one eero token that every browser shares.
- The wiki called the session secret a "session encryption key". It's required at startup and
  then unused.

### Configuration and deployment

- `EERO_DASHBOARD_HOST` and `EERO_DASHBOARD_PORT` are ignored by the image, because
  `container-start.sh` hard-codes `--host 0.0.0.0 --port 8000`.
- Boolean variables are on only for the exact string `true`, in any case. `1` and `yes` count as
  off.
- Debug mode enables CORS for both `http://localhost:5173` and `http://localhost:3000`, and
  serves `/api/redoc` as well as `/api/docs`. `/openapi.json` is public in every mode.
- The wiki's production example ran uvicorn with `--workers 4`. Each worker runs its own eero
  client, collector, and rate-limit counters, so the docs say to run one worker. Running without
  Docker also requires your own VictoriaMetrics instance.
- The wiki listed Node.js 18+. CI uses Node 22 and the image builds with Node 24.
- The wiki recommended `pip install -e .`. CI and the image use the locked `uv` install.
- `./start.sh --rebuild` reinstalls the lockfile versions; it doesn't fetch the latest
  dependencies.
- The image pins VictoriaMetrics v1.157.0, not v1.96.0.
- The `Dockerfile` has no `HEALTHCHECK`; only `docker-compose.yml` defines one.
- `docker-publish.yml` runs after every successful **Release** run, not on version tags.

### API behavior

- `set-preferred` is persisted to `preferred-network.json` and survives restarts; it isn't
  in-memory only.
- The eero 429 forwards the cloud's `Retry-After` value, with 60 only as a fallback. eero-ui's own
  limiter returns a different body, `{"error": ...}`, with no `Retry-After`.
- `VerifyResponse` also has `session_persisted`.
- An out-of-range `limit` (speed tests) or `page_size` (events) returns 422, not 400.
- A malformed DNS server list returns 400, not 422.
- Device unblock is rate-limited (10/minute, shared with block).
- LED on/off and brightness take query parameters, not a JSON body.
- Device secondary WAN access takes `{deny}`, not `{denied}`.
- Profile schedule deletes return `{success, deleted_count}` and `{success, schedule_id}`.
- The WAN chart route checks only `EERO_DASHBOARD_WAN_LIVE_USAGE`, not the experimental flag.
- The `client_count` route also takes `network_id`.
- Deleting the main subnet returns 409 `subnet_protected`.

### Metrics, roadmap, and project pages

- `_SQM_GATE` doesn't exist; SQM is ungated.
- `pause_device` has no route, so it's removed from the roadmap.
- The collector has a sixth error reason, `rate_limit`. With no session it also writes cycle-time
  and error-counter samples, not only `eero_up 0`.
- Shutdown is sequential: uvicorn stops first, then VictoriaMetrics, each with a 10-second
  timeout.
- The release rules table omitted `perf`, `refactor`, and `docs(README)`.
- Renovate's eero-api rule uses `feat(deps):`, not `chore(deps-critical):`.
- `.env.example` isn't tracked by git, so the site doesn't document it. `start.sh` writes
  `./.env`.

The wiki's claims about the credential file's mode, atomic writes, and schema migration, and
about `X-User-Token` transport, describe eero-api behavior. The site attributes them to eero-api
instead of stating them as eero-ui facts.

## Backend and frontend findings not fixed

These are documented as current behavior. None was changed.

1. **No dashboard authentication.** Anyone who can reach port 8000 controls the eero account and
   can sign the server out or into another account. Login, verify, and logout need no
   authentication.
2. **Session secret unused.** `EERO_DASHBOARD_SESSION_SECRET` is required, and Compose refuses
   to start without it, but nothing uses it. `session_max_age`, `rate_limit_requests`, and
   `rate_limit_window` are dead settings.
3. **DNS write unprotected.** `PUT /api/networks/{network_id}/dns` restarts every eero but has
   no write gate and no rate limit.
4. **Other writes with no rate limit:** eero reboot, LED on/off, the guest network toggle,
   device nickname, set-preferred, and logout.
5. **Misreported 429s.** The frontend shows every 429 as "eero rate limit hit", including
   eero-ui's own limiter responses.
6. **Shared rate-limit bucket behind a proxy.** Rate limits key on the client address, and the
   image starts uvicorn with no forwarded-header options, so all users behind a reverse proxy
   share one bucket.
7. **Expired session without `reason`.** `get_network_id` returns 401 without
   `reason: "expired"` and without clearing the dead token.
8. **Metrics errors become 500.** A VictoriaMetrics HTTP error on the metrics range routes
   returns 500 instead of 503.
9. **Logout stores `"None"`.** Logout stores the string `"None"` as the preferred network ID,
   because the SDK stringifies `None`.
10. **`null` network fields.** `NetworkDetail.premium_status`, `network_customer_type`, and
    `gateway` are always `null`.
11. **Insights timestamps.** Mixing a timestamp that has a UTC offset with one that doesn't
    returns 500 on the insights routes.
12. **Unvalidated IDs.** `forward_id`, `reservation_id`, `ap_id`, `invite_id`, `member_id`,
    `user_id`, and `schedule_id` aren't validated by eero-ui.
13. **Hard-coded health version.** `/api/health` always reports `version: "1.0.0"`.
14. **Startup crash on bad numbers.** Non-integer values for `EERO_DASHBOARD_PORT`,
    `EERO_DASHBOARD_COLLECTION_INTERVAL`, or `EERO_DASHBOARD_SDK_GET_RETRIES` crash startup.
15. **Image hardening.** The image runs as root, and `alpine:latest` and
    `ghcr.io/astral-sh/uv:latest` are unpinned.
16. **Smoke test check 7.** It expects 401 from `/api/metrics/health`, so it can't pass while
    the image holds the signed-in session that the script requires.
17. **Frontend shows the wrong state:**
    - The account page says the browser holds "a secure cookie".
    - Profile **Rename**, **Pause internet**, and device assignment stay enabled when the
      experimental gate is off.
    - Device block is labeled "not verified", although the backend treats it as verified.
18. **Docker stop timeout.** Shutdown can take up to 20 seconds, but Docker's default stop
    timeout is 10 seconds.

## Maintain the REST API pages

The REST API pages are written by hand from the live app. When a route changes:

1. Regenerate the schema from `backend/` with the locked dependencies:

   ```bash
   cd backend
   uv sync --extra dev
   EERO_DASHBOARD_SESSION_SECRET=$(openssl rand -hex 32) \
     uv run python -c 'import json; from app.main import app; print(json.dumps(app.openapi(), indent=1))' > /tmp/openapi.json
   ```

2. Find the route's dependencies and rate limits in its handler: `require_auth` means
   **session required**, `require_experimental_writes` means **experimental write**,
   `require_account_identity_writes` means both flags, and `@limiter.shared_limit(...)` gives
   the limit and scope.
3. Edit the matching page under `src/content/docs/reference/api/`. Keep the format: the
   `### METHOD /api/path` heading, the tag line, the definition table (**Auth**,
   **Write gate**, **Rate limit**, **CSRF header**, **Success status**), the parameters, the
   request body, the response with a placeholder-only JSON example, the status codes with exact
   `detail` strings, and a curl example.
4. Update the page's summary table and, for a new or removed route, the Overview page's
   resource table.
5. Add `<span class="api-tag api-tag--reboot">restarts mesh</span>` only for writes known to
   restart every eero, such as DNS and DHCP.
6. Run `npm run build` in `docs/`, then check that every `/api` operation in `app.openapi()`
   appears exactly once as a `###` heading across the pages.

FastAPI 0.137 includes routers lazily, so `app.routes` holds `_IncludedRouter` entries. Read
`include_context.prefix` and `include_context.included_router.routes` to list the routes. The
router-level path-ID validation adds optional `network_id`, `eero_id`, `profile_id`, and
`device_id` query parameters to the schema of every route in those routers. Don't document them
unless the handler itself takes the parameter.
