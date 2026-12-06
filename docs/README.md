# eero-ui documentation site

Source of [eero-ui-docs.pages.dev](https://eero-ui-docs.pages.dev/), built with
[Astro](https://astro.build/) and [Starlight](https://starlight.astro.build/), and deployed to
Cloudflare Pages by [`.github/workflows/deploy-docs.yml`](../.github/workflows/deploy-docs.yml)
on every push to `master` that changes `docs/`.

## Develop

Requires Node `>=22.23.4` (see `engines` in `package.json`).

```bash
cd docs
npm ci
npm run dev       # http://localhost:4321
npm run build     # static output in docs/dist/ (includes the Pagefind index and llms*.txt)
npm run preview   # serve docs/dist/ locally
```

## Layout

| Path | Contents |
|------|----------|
| `astro.config.mjs` | Site config, the explicit sidebar, and the `starlight-llms-txt` sets |
| `src/content/docs/` | Pages (Markdown and MDX); the file path is the URL |
| `src/content/docs/reference/api/` | REST API reference, one page per resource group |
| `src/components/` | Home-page hero, install strip, feature grid, and the `MarkdownContent` override |
| `src/styles/` | Design tokens (`theme.css`), site polish (`site.css`), tables and API tags (`reference.css`) |
| `public/` | Static files copied as-is (favicon) |
| `screenshots/` | App screenshots; the README and some pages use `screenshots/readme/` |
| `DOCS-SITE-SUMMARY.md` | How the site was built and how to maintain it (not published) |

## Writing rules

- Every documented environment variable, endpoint, status code, write gate, and UI label must
  exist in the code (`backend/app/`, `frontend/src/`). When the code and a page disagree, fix
  the page.
- Use placeholders only: `you@example.com`, `+15555550100`, `YOUR-NETWORK-ID`, MACs
  `00:00:5e:00:53:xx`, IPs `192.0.2.x` and `2001:db8::`, host `eero-ui.example.com`.
- Use screenshots generated from synthetic data only (`scripts/render-readme-screenshots.py`).
- Internal links are root-relative with a trailing slash, for example `/guides/devices/`.
- When a route changes in `backend/app/routes/`, update the matching page under
  `src/content/docs/reference/api/`. See `DOCS-SITE-SUMMARY.md` for the procedure.
