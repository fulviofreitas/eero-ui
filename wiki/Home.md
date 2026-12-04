# 🏠 Eero UI Wiki

Welcome to the **Eero UI** documentation! This wiki contains detailed guides for installation, configuration, development, and more.

## 📚 Documentation

| Page | Description |
|------|-------------|
| [[Installation]] | Docker & manual setup guides |
| [[Configuration]] | Environment variables & settings |
| [[Architecture]] | System design, data flow & frontend shell |
| [[Metrics]] | Built-in metrics, the metric contract, the optional exporter |
| [[API-Reference]] | REST API endpoints |
| [[Security]] | Security considerations & best practices |
| [[Development]] | Local dev setup, frontend conventions & testing |
| [[CI-CD]] | GitHub Actions workflows |
| [[Troubleshooting]] | Common issues & fixes |
| [[Roadmap]] | Future plans & known issues |

## ✨ What 7.0 changes

Every page is rebuilt on one design system: shared tokens and global classes in `frontend/src/app.css` and shared components in `frontend/src/lib/components/common/`. The app shell has a grouped sidebar (**Monitor**, **Inventory**, **Configure**) with device, eero and profile counts, a drawer below 1024 px, and a top bar with breadcrumbs, the network switcher and global search. Network settings are split into an **Overview** (`/network/<id>`) and one page per section (`/network/<id>/<section>`: `wifi`, `internet`, `lan`, `dns`, `access`, `system`, `diagnostics`, `roaming`), each loaded on demand. Every data table offers Detailed, Compact and List views, remembered per table. Gated controls stay visible but disabled ("Disabled by operator"); settings that restart every eero are tagged **Restarts network** and unverified writes **Not verified**. See [[Architecture#frontend]].

## ✨ What 6.0 adds

eero-ui collects its own metrics (no exporter), runs on eero-api v8 and exposes every SDK read family: insights, data usage, events, channel utilisation, members and invites, backup internet, security/WAN and notifications. Writes fall into three classes — verified (always on), unverified (behind `EERO_DASHBOARD_EXPERIMENTAL_WRITES`) and account identity (additionally behind `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES`); see [[Configuration#write-gates]] and [[Roadmap]]. The account page, `⌘K` command palette, `?` shortcuts help, URL-encoded device filters, bulk block and a virtualized device table (`@tanstack/svelte-virtual`, MIT) round out the UI; fonts are self-hosted (OFL). Screenshots of every route, before and after, are indexed in [`docs/screenshots/6.0/README.md`](https://github.com/fulviofreitas/eero-ui/blob/master/docs/screenshots/6.0/README.md); they show the 6.0 UI, before the 7.0 redesign.

**Keyboard shortcuts** (`frontend/src/lib/shortcuts.ts` is the single source of truth):

| Keys | Action |
|---|---|
| `⌘K` / `Ctrl+K` | Open the command palette (global search) |
| `/` | Search devices, settings and pages |
| `?` | Show keyboard shortcuts |
| `Esc` | Close the open dialog, menu or drawer |
| `g` then `d` / `v` / `e` / `p` | Go to Dashboard / Devices / Eeros / Profiles |
| `g` then `n` / `x` / `r` | Go to Network settings / Diagnostics / Roaming |

Shortcuts do not fire while focus is in an input, textarea or contenteditable element.

## 🔗 Quick Links

- 🐙 [GitHub Repository](https://github.com/fulviofreitas/eero-ui)
- 📦 [eero-api SDK](https://github.com/fulviofreitas/eero-api)
- 🐳 [Docker Image](https://ghcr.io/fulviofreitas/eero-ui)

---

*This wiki is auto-generated from the `wiki/` folder in the repository.*
