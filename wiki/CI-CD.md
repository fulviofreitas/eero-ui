# 🔄 CI/CD Pipeline

This project uses chained GitHub Actions workflows:

```
🧪 CI Pipeline  ──→  🚀 Release  ──→  🐳 Docker Build
    (tests)        (semantic)       (multi-platform)
```

## Workflows

| Workflow | Trigger | Purpose |
|----------|---------|---------|
| **CI Pipeline** | Push/PR | Runs commit lint, lint and type checks, backend tests, frontend tests (including the design rules), page checks, security scan and a Docker build |
| **Release** | After CI passes | Creates GitHub releases using semantic-release |
| **Docker Build** | On version tags | Builds and pushes images to `ghcr.io` |
| **Sync Wiki** | Push to `wiki/` | Auto-updates GitHub Wiki |

## Design checks

Two checks keep pull requests in line with the design system (see [Development](Development), "Changing the UI"):

- **Design rules** (`frontend/src/design-rules.test.ts`, part of Frontend Tests): every component uses the colour, type, radius and space tokens, keeps styles out of markup, renders tables through `DataTable`, uses `PageHeader`/`DetailHeader`, gives every `Button` a variant and formats rates through `format-rate`. A failure names the file and the rule.
- **Page checks** (the 🎨 Page Checks job): builds the app and opens every page on the synthetic fixtures from `scripts/render-readme-screenshots.py`. It runs axe (WCAG 2.2 AA) in both themes, checks that nothing scrolls sideways at 320 px, that no page shows `undefined`, `NaN` or `[object Object]`, that safety tags sit on controls rather than card headers, and that a section has at most one restart callout. A new API read needs a fixture in that script, or the job fails on the unhandled request.

Run the page checks locally with:

```bash
cd frontend && npm ci && npm run build && cd ..
uv run --no-project --with playwright scripts/render-readme-screenshots.py check --build-dir frontend/build
```

## Conventional Commits

Use [Conventional Commits](https://conventionalcommits.org) to trigger automatic releases:

| Commit Type | Example | Version Bump |
|-------------|---------|--------------|
| `feat:` | `feat: add device filtering` | Minor (1.x.0) |
| `fix:` | `fix: handle empty device list` | Patch (1.0.x) |
| `feat!:` | `feat!: redesign API` | Major (x.0.0) |

## Docker Image

Images are published to:

```
ghcr.io/fulviofreitas/eero-ui:latest
ghcr.io/fulviofreitas/eero-ui:<version>
```

Multi-platform support: `linux/amd64`, `linux/arm64`
