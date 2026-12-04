# 🛠️ Development

## Frontend Scripts

```bash
npm run dev           # Start dev server
npm run build         # Production build
npm run check         # TypeScript check
npm run lint          # Lint code
npm run format        # Format code
npm run test          # Run tests
npm run test:watch    # Run tests in watch mode
npm run test:coverage # Run tests with coverage
```

## Backend Scripts

```bash
uvicorn app.main:app --reload     # Dev server with hot reload
pytest                             # Run tests
pytest --cov=app --cov-report=html # Run tests with coverage
pytest -k "login"                  # Run tests matching pattern
```

## Frontend Conventions

The UI is built on one design system. Before adding markup or CSS, reach for what already exists:

| What | Where |
|------|-------|
| Design tokens (type, spacing, radii, sizes, colours for both themes, z-index, motion) and global classes (`.card`, `.btn`, `.badge`, `.setting-row`, tables and their views, states, overlays, …) | `frontend/src/app.css` |
| Shared components: `Button`, `Card`, `StatusBadge`, `SegmentedControl`, `SafetyTag`, `SettingRow`, `PageHeader`, `DetailHeader`, `Breadcrumbs`, `DataTable`, `TableViewSwitch`, `EmptyState`, `ErrorState`, `Skeleton`, `ConfirmDialog`, `RenameModal`, `ExperimentalGate`, `PremiumGroup`, … | `frontend/src/lib/components/common/` (import as `$components/common/…`) |
| App shell: sidebar, top bar, user menu, navigation model, breadcrumbs | `frontend/src/lib/components/shell/` |
| Network settings sections (one component per section) and the section list | `frontend/src/lib/components/network/sections/` |
| Keyboard shortcuts | `frontend/src/lib/shortcuts.ts` |

- **Use the shared components and tokens.** Start a page with `PageHeader` (detail pages use `DetailHeader`), put content in `Card`, render tabular data with `DataTable` (it brings sorting, column visibility and the Detailed/Compact/List views), and use `EmptyState`, `ErrorState` and `Skeleton` for the empty, failed and loading states. Style with the tokens (`var(--space-4)`, `var(--color-…)`) rather than literal values, and do not restyle a shared component locally; if it needs a new variant, add it to the component or to `app.css`.
- **Say what a write does on the control.** Mark the control whose change restarts every eero with `SafetyTag kind="restarts"` and unverified writes with `kind="unverified"` (or through `SettingRow`'s `safety` prop). Tag the control, never the card header; when a control is both, show only `restarts` and say it is unverified in its confirm dialog. Wrap gated controls in `ExperimentalGate`, or pass a "Disabled by operator" `disabledReason`, so they stay visible but disabled when `EERO_DASHBOARD_EXPERIMENTAL_WRITES` is off.
- **Keep pages alike.** Print every rate with `formatMbps` / `formatMbpsValue` from `lib/utils/format-rate.ts` ("5482 Mbps", never "5482.0" or Gbps), give every `Button` an explicit variant, put table row actions in the kebab row menu, and lay cards side by side in `.grid` so a row shares one height (`.grid.align-start` opts out). Cap long lists (a `DataTable`, or a "Show all" disclosure) so one card never stretches a row.
- **Add a destination once.** A new page or network section goes into `shell/nav.ts` or `sections/network-sections.ts`; the sidebar, breadcrumbs, command palette and section rail read from there. Setting names the palette should find go into `shell/settings-index.ts`.
- **Call the backend only through `lib/api/client.ts`.** It refuses URLs outside the same-origin `/api/` prefix and adds the CSRF header.

### Changing the UI

Before changing a page or a setting:

1. **Read the data first.** Check the eero-api method and the API field before naming or placing a setting, and use eero's own name for it. A setting the eero app can change but eero-api cannot write stays visible with its control disabled and the reason; it is not "Read-only".
2. **Put it where eero puts it.** Internet & WAN holds the ISP side (WAN type, WAN IP, IPv6, SQM, UPnP, dynamic DNS). LAN & DHCP holds the network services side (DHCP & NAT, subnets, reservations, port forwards). DNS & filtering holds DNS and the content filter.
3. **Build from the shared components and tokens** listed above, and follow the write-safety rules.
4. **Check it** with `npm run check`, `npm run lint`, `npx vitest run` (it includes the design rules test) and `npm run build`, then run the page checks (`scripts/render-readme-screenshots.py check`, see [CI-CD](CI-CD)). Look at the page in both themes at desktop width and at 320 px, refresh the README screenshot if the page appears there, and update the section table in [Architecture](Architecture) if a section's contents change.

## README Screenshots

The README images in `docs/screenshots/readme/` are rendered against synthetic data by `scripts/render-readme-screenshots.py`; no backend, session or eero network is involved. Rebuild the frontend, then capture:

```bash
cd frontend && npm run build && cd ..
python3 scripts/render-readme-screenshots.py shots \
  --build-dir frontend/build --out docs/screenshots/readme
```

It needs Python Playwright and a Chromium binary (`/usr/bin/chromium` by default, or set `SCREENSHOT_CHROMIUM`). The script fails if the UI makes an `/api` request it has no fixture for, so a new read needs a fixture in the script.

## Testing

### Backend Testing

Uses pytest with pytest-asyncio for async test support:

- Tests in `backend/tests/`
- Fixtures in `conftest.py` mock the EeroClient
- Install dev deps: `pip install -e ".[dev]"`

### Frontend Testing

Uses Vitest with Testing Library and MSW for API mocking:

- Store and component tests in `src/lib/**/*.test.ts`; page and layout tests in `src/routes/**/*.test.ts`
- MSW handlers in `tests/mocks/handlers.ts`; `tests/utils/RouteHarness.svelte` mounts a page inside its layout

## Dependencies

This project depends on [eero-api](https://github.com/fulviofreitas/eero-api), a modern async Python client for the Eero API.

The dependency is installed from PyPI (`eero-api>=8.5.3,<9.0.0`, pinned in `backend/pyproject.toml`) when you install the backend.

> ⚠️ Do not copy eero-api code locally. Always depend on the published package.
