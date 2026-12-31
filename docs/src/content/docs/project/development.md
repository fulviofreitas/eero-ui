---
title: Development
description: Set up an eero-ui development environment, run the backend and frontend locally, run the tests, linters, and page checks, follow the frontend design-system conventions, regenerate the README screenshots, and work on this documentation site.
---

This page is for people who change eero-ui itself. To run eero-ui, see [Installation](/installation/).

## Requirements

- Python 3.12 or later (`requires-python = ">=3.12"`). CI uses 3.12; the image runs 3.14.
- [uv](https://docs.astral.sh/uv/), which installs the locked backend dependencies the same way CI does.
- Node.js 22 and npm. CI uses Node.js 22; the image builds the frontend with Node.js 24.
- For the page checks and screenshots: Python Playwright and a Chromium browser.

## Run the app locally

1. Install the backend from `backend/`. `uv sync` installs the exact versions from `backend/uv.lock` into `backend/.venv`; `--extra dev` adds pytest and the other test tools:

   ```bash
   cd backend
   uv sync --extra dev
   ```

   `pip install -e ".[dev]"` in a virtual environment also works, but resolves unpinned versions, so you can get different dependency versions than CI.

2. Install the frontend from `frontend/`:

   ```bash
   cd frontend
   npm ci
   ```

3. Start the backend with debug mode on, in one terminal:

   ```bash
   cd backend
   EERO_DASHBOARD_SESSION_SECRET="$(openssl rand -hex 32)" \
   EERO_DASHBOARD_DEBUG=true \
   uv run uvicorn app.main:app --reload --port 8000
   ```

   Debug mode logs at `DEBUG` level, serves the interactive API docs at `/api/docs` and `/api/redoc`, and allows CORS from `http://localhost:5173` and `http://localhost:3000`. Outside Docker, the credential file defaults to `~/.eero-dashboard/session.json`.

4. Start the Vite development server, in a second terminal:

   ```bash
   cd frontend
   npm run dev
   ```

5. Open `http://localhost:5173` and sign in with your eero account.

The charts need a VictoriaMetrics instance at `EERO_DASHBOARD_VICTORIA_METRICS_URL` (default `http://127.0.0.1:8428`). Without one, the metrics routes return `503` `Metrics service unavailable`, and the collector logs failed writes. Running the Docker image is the easiest way to get the full stack.

:::caution
A local development server signs in to your real eero account, and its writes change your real network. Leave the write gates off unless you're testing a gated write, and remember that DNS and DHCP writes restart every eero.
:::

## Tests and checks

Run these before you open a pull request. CI runs the same checks; see [CI/CD](/project/ci-cd/).

### Backend

```bash
cd backend
EERO_DASHBOARD_SESSION_SECRET=test-secret-not-for-production uv run pytest
```

The backend reads `EERO_DASHBOARD_SESSION_SECRET` when it's imported, so the tests need it set, as CI does. Useful variants:

```bash
uv run pytest -k "dns"                          # tests matching a pattern
uv run pytest --cov=app --cov-report=html       # with a coverage report
```

Tests live in `backend/tests/` and use pytest with pytest-asyncio; the fixtures in `conftest.py` mock the eero client.

The backend's dev dependency group also installs ruff, black, and isort, which the CI lint job runs on `backend/app/` and `backend/tests/`:

```bash
uv run ruff check app tests
uv run black --check app tests
uv run isort --check-only app tests
```

### Frontend

| Command | What it does |
|---|---|
| `npm run test` | Runs the Vitest suite once, including the design rules test |
| `npm run test:watch` | Runs Vitest in watch mode |
| `npm run test:coverage` | Runs Vitest with a coverage report |
| `npm run check` | Type-checks with `svelte-check` |
| `npm run lint` | Checks formatting with Prettier and runs ESLint |
| `npm run format` | Formats the code with Prettier |
| `npm run build` | Builds the production app into `frontend/build` |

Frontend tests use Vitest, Testing Library, and MSW to mock the API. Store and component tests sit next to the code as `src/lib/**/*.test.ts`, and page tests as `src/routes/**/*.test.ts`. The MSW handlers are in `frontend/tests/mocks/handlers.ts`, and `frontend/tests/utils/RouteHarness.svelte` mounts a page inside its layout.

### Page checks

The page checks build on the synthetic fixtures in `scripts/render-readme-screenshots.py`. They open every page in the dark and light themes at 1440 px and in the dark theme at 320 px, and fail on any of the following:

- An axe accessibility violation of the WCAG 2.0 and 2.1 A and AA rules, or the WCAG 2.2 AA rules.
- Sideways scrolling at 320 px.
- A page that shows `undefined`, `NaN`, or `[object Object]`.
- A safety tag in a card header that isn't next to a control, or more than one restart callout in a section.
- A button without a variant class.
- An `/api` request with no fixture, or a browser console error.

Run them locally after a build:

```bash
cd frontend && npm ci && npm run build && cd ..
uv run --no-project --with playwright scripts/render-readme-screenshots.py check --build-dir frontend/build
```

The script uses Chromium at `/usr/bin/chromium` by default. Set `SCREENSHOT_CHROMIUM` to another path, or to an empty value to use Playwright's own browser. A page that makes a new API read needs a fixture in the script, or the checks fail on the unhandled request.

## Frontend conventions

The dashboard is built on one design system. Before you add markup or styles, use what exists.

| What | Where |
|---|---|
| Design tokens (type, spacing, radii, sizes, colors for both themes, elevation, z-index, motion) and global classes (cards, buttons, badges, setting rows, form controls, tables, states) | `frontend/src/app.css` |
| Shared components, such as `Button`, `Card`, `StatusBadge`, `SegmentedControl`, `SafetyTag`, `SettingRow`, `PageHeader`, `DetailHeader`, `Breadcrumbs`, `DataTable`, `TableViewSwitch`, `EmptyState`, `ErrorState`, `Skeleton`, `ConfirmDialog`, `RenameModal`, `ExperimentalGate`, and `PremiumGroup` | `frontend/src/lib/components/common/` |
| App shell: sidebar, top bar, navigation model, breadcrumbs | `frontend/src/lib/components/shell/` |
| Network settings sections and their list | `frontend/src/lib/components/network/sections/` |
| API client | `frontend/src/lib/api/client.ts` |

### Rules the tests enforce

`frontend/src/design-rules.test.ts` checks every Svelte component and fails with the file and the rule. It requires the following:

- **Color tokens**, never color literals such as `#fff` or `rgb(...)`, in component styles.
- **Type tokens** for font size and weight, **radius tokens** for border radius, and **space tokens** for margin, padding, and gap. Topology map nodes are exempt from the size rules.
- **No inline styles** in markup; use classes. Only the virtual-scroll spacer and the icon sprite are exempt.
- **Tables only through `DataTable`**. A raw `<table>` is allowed only in the table components themselves and in `ConfirmDialog`.
- **`PageHeader` or `DetailHeader`** instead of a hand-written `<header>`.
- **An explicit `variant`** on every `Button`.
- **Rates formatted through `format-rate`** (`formatMbps`, `formatMbpsValue`), never built by hand, so every page reads "5482 Mbps".

An exemption must name the file and say why. Add one only when a rule can't apply.

### Rules to follow

- **Use the shared components and tokens.** Start a list page with `PageHeader` and a detail page with `DetailHeader`, put content in `Card`, and use `EmptyState`, `ErrorState`, and `Skeleton` for the empty, failed, and loading states. Don't restyle a shared component locally; add a variant to the component or to `app.css` instead.
- **Render tables with `DataTable` and a stable `id`.** The `id` keys the remembered view (`datatable:<id>:view`) and column choices in local storage. `DataTable` brings sorting, column visibility, and the **Detailed**, **Compact**, and **List** views; List is the default below 768 px, and the view switch appears from four rows. Put row actions in the row menu.
- **Say what a write does, on the control.** Mark a control whose change restarts every eero with `SafetyTag kind="restarts"` (**Restarts network**) and a write that isn't verified with `kind="unverified"` (**Not verified**), or use the `safety` prop of `SettingRow`. Tag the control, never the card header. When a control is both, show only **Restarts network** and say in its confirmation dialog that the write isn't verified.
- **Keep gated controls visible.** Wrap them in `ExperimentalGate`, or pass a "Disabled by operator" reason, so they render disabled when `EERO_DASHBOARD_EXPERIMENTAL_WRITES` is off. Settings-class writes take the per-network lock in `stores/settingsLock.ts`, which drives **Applying…** in the top bar.
- **Add a destination once.** A new page goes in `shell/nav.ts`, and a new network section in `sections/network-sections.ts`; the sidebar, breadcrumbs, search, and section rail read from there. Setting names that search should find go in `shell/settings-index.ts`.
- **Call the backend only through `lib/api/client.ts`.** It refuses URLs outside the same-origin `/api/` prefix, adds the CSRF header, and never retries a write.
- **Meet WCAG 2.2 AA.** The dashboard targets 4.5:1 text contrast, visible focus rings, pages that reflow without horizontal scrolling down to 320 px, polite live regions for notifications and search results, and no chart or transition animation when the system asks for reduced motion. The page checks run axe against these rules.

### Change the UI

1. **Read the data first.** Check the eero-api method and the API field before you name or place a setting, and use eero's own name for it. A setting that the eero app can change but eero-api can't write stays visible, with its control disabled and the reason.
2. **Put it where eero puts it.** **Internet & WAN** holds the ISP side, **LAN & DHCP** the local network services, and **DNS & filtering** DNS and the content filter.
3. **Build it from the shared components and tokens**, and follow the write-safety rules.
4. **Check it** with `npm run check`, `npm run lint`, `npm run test`, `npm run build`, and the page checks. Look at the page in both themes at desktop width and at 320 px.
5. **Update the docs.** Refresh the README screenshot if the page appears there, and update the page in this site that describes it.

## Regenerate the README screenshots

The images in `docs/screenshots/readme/` are rendered from synthetic data: a fictional four-eero network. No backend, session, or eero network is involved. The script answers every `/api` request from its own fixtures and fails if a request has no fixture or the page logs an error. Rerunning it produces identical images.

```bash
cd frontend && npm run build && cd ..
python3 scripts/render-readme-screenshots.py shots \
  --build-dir frontend/build --out docs/screenshots/readme
```

`python3 scripts/render-readme-screenshots.py all` builds the frontend and captures in one step. `fixtures` prints the fixtures as JSON. The script needs Python Playwright and Chromium; see [Page checks](#page-checks) for the browser path.

## Other scripts

| Script | Purpose |
|---|---|
| `scripts/smoke-test-image.sh` | Starts a throwaway container from an image and checks its processes and metrics. See [Upgrading to 6.0](/project/upgrading-to-6/#smoke-test-the-image). |
| `scripts/check-history-continuity.sh` | Checks metric history across the 5.x to 6.0 cutover. See [Upgrading to 6.0](/project/upgrading-to-6/#check-history-continuity). |
| `scripts/live-verify.py` | A read-only snapshot and diff tool for checking a write by hand against a live network: take a snapshot, make the change in the dashboard, take another snapshot, and compare. It never writes. |

## Dependencies

eero-ui depends on the published [eero-api](https://eero-api-docs.pages.dev/) package, `eero-api>=8.5.3,<9.0.0` in `backend/pyproject.toml`, locked in `backend/uv.lock`. Don't copy eero-api code into this repository. Renovate proposes updates; see [Dependency updates](/project/dependency-updates/).

Lockfiles matter: the image installs exactly what `backend/uv.lock` and `frontend/package-lock.json` contain, and CI runs `npm ci`, which fails if `package-lock.json` doesn't match `package.json`. Commit lockfile changes together with the manifest change.

## Work on this documentation site

This site replaces the GitHub wiki. It is a [Starlight](https://starlight.astro.build/) site built with Astro, in the `docs/` directory of the repository.

| What | Where |
|---|---|
| Pages | `docs/src/content/docs/`, one Markdown or MDX file per page; the file path is the URL |
| Sidebar | `docs/astro.config.mjs` |
| Styles and components | `docs/src/styles/`, `docs/src/components/` |
| Screenshots | `docs/screenshots/readme/`, referenced from pages with relative paths |

The site needs Node.js `>=22.23.4`.

1. Install the dependencies:

   ```bash
   cd docs
   npm ci
   ```

2. Start the development server, which reloads as you edit:

   ```bash
   npm run dev
   ```

   Open the local URL that it prints.

3. Build the site the way the deployment does, to catch broken pages:

   ```bash
   npm run build
   ```

   The output goes to `docs/dist`, including the plain-text files for AI agents. See [Use with AI agents](/project/ai-agents/).

To add a page, create the file under `docs/src/content/docs/` with a `title` and a one- or two-sentence `description` in its frontmatter, and add it to the sidebar in `docs/astro.config.mjs`. Pages under `reference/api/` appear in the sidebar automatically.

Every page has an **Edit page** link that opens the file on GitHub. A push to `master` that changes `docs/` deploys the site; see [Deploy Docs](/project/ci-cd/#deploy-docs). Changes that touch only `docs/` skip the code jobs in CI.

## Related pages

- [Contributing](/project/contributing/): issues, pull requests, and commit messages.
- [CI/CD](/project/ci-cd/): what runs on every pull request.
- [Architecture](/reference/architecture/): how the code is organized.
