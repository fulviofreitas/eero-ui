---
title: CI/CD
description: Learn which GitHub Actions workflows run on eero-ui pull requests and pushes (CI, semantic release, Docker publishing, docs deployment, Renovate, auto-merge, repository metrics, zizmor), what each job checks, and how Conventional Commits decide the next release.
---

eero-ui uses GitHub Actions for testing, releasing, publishing the image, and deploying this site. Most workflows call reusable actions and workflows from `fulviofreitas/workflow-arsenal`, pinned to a commit.

```text
push to master ──► 🧪 CI Pipeline ──success──► 🚀 Release ──success──► 🐳 Docker Build & Publish
                                               (semantic-release)       (ghcr.io/fulviofreitas/eero-ui)

push to master touching docs/ ──► 🌐 Deploy Docs ──► Cloudflare Pages (eero-ui-docs)
```

## Workflows

| Workflow | File | Runs on | Purpose |
|---|---|---|---|
| 🧪 CI Pipeline | `ci.yml` | Pull requests to `master`, pushes to `master`, manual | Commit lint, lint and type checks, tests, page checks, security scan, Docker build and smoke test |
| 🚀 Release | `release.yml` | A successful CI run for a push to `master`, manual | Creates the release with semantic-release |
| 🐳 Docker Build & Publish | `docker-publish.yml` | A successful Release run, manual | Builds and pushes the image to `ghcr.io` |
| 🌐 Deploy Docs | `deploy-docs.yml` | Pushes to `master` that change `docs/`, manual | Builds this site and deploys it to Cloudflare Pages |
| 🔄 Renovate | `renovate.yml` | Every 6 hours, an eero-api or exporter release, manual | Opens dependency update pull requests |
| 🤖 Auto-Merge | `auto-merge.yml` | Pull request events, check suites, statuses | Merges authorized pull requests labeled `automerge` |
| 📊 Repository Metrics | `metrics.yml` | Daily, changes to the workflow file, manual | Regenerates the repository metrics image in the README |
| 🌈 zizmor | `zizmor.yml` | Changes under `.github/`, weekly, manual | Audits the workflows for security problems |

## CI Pipeline

`ci.yml` runs on every pull request to `master` (opened, updated, reopened, or marked ready for review), on every push to `master`, and on demand. A newer run for the same branch cancels the older one.

| Stage | Job | Checks |
|---|---|---|
| 0 | 🔎 Detect Changes | Decides whether the change touches code. See [Docs-only changes](#docs-only-changes). |
| 1 | 📝 Commit Lint | Every commit message follows the [commit rules](/project/contributing/#commit-messages). Always runs. |
| 2 | 🐍 Backend Lint | Python lint and format checks on `backend/app/` and `backend/tests/`. |
| 2 | ⚛️ Frontend Lint | Type check and lint in `frontend/`, on Node.js 22: Prettier, ESLint, and `svelte-check`. |
| 3 | 🐍 Backend Tests | `uv sync --extra dev` and pytest on Python 3.12, with coverage uploaded to Codecov. |
| 3 | ⚛️ Frontend Tests | The Vitest suite, including the design rules test. |
| 3 | 🎨 Page Checks | Builds the frontend and runs `scripts/render-readme-screenshots.py check`: axe accessibility checks in both themes, reflow at 320 px, and the rendered design rules. See [Page checks](/project/development/#page-checks). |
| 3 | 🔐 Security Scan | Semgrep with the `p/python` and `p/javascript` rules and the repository's own `security-rules`. Findings fail the job and are uploaded to code scanning. |
| 3 | 🐳 Docker Build Test | Builds the image, starts it, and requires `GET /api/health` to answer `200` within about two minutes. |
| 4 | ✅ CI Success | Passes only if every required job passed. |

Backend and frontend tests wait for their lint job; the Docker build waits for both lint jobs. The backend tests run with a fixed test value for `EERO_DASHBOARD_SESSION_SECRET`.

### Docs-only changes

The **Detect Changes** job compares the change with its base. If every changed path matches the following pattern, the change is docs-only:

```text
^[^/]+\.md$|^\.github/.+\.md$|^\.github/ISSUE_TEMPLATE/|^docs/|^LICENSE$
```

That covers Markdown files in the repository root, Markdown files and issue templates under `.github/`, everything under `docs/`, and `LICENSE`. For a docs-only change, only **Commit Lint** runs, the lint, test, security, and build jobs are skipped, and **CI Success** passes if Commit Lint passed. Manual runs, new branches, and runs where the base can't be found always run the full pipeline.

## Release

`release.yml` runs semantic-release after a successful CI run for a push to `master` of this repository. It skips commits whose message contains `[skip ci]` or `chore(release)`. You can also run it by hand, with a dry-run option. Only one release runs at a time.

semantic-release reads the commit messages since the last tag and decides the version, using the Conventional Commits preset from `.releaserc.json`:

| Commit | Release |
|---|---|
| A breaking change: `!` after the type, or a `BREAKING CHANGE`, `BREAKING CHANGES`, or `BREAKING` footer | Major |
| `feat` | Minor |
| `fix`, `perf`, `refactor` | Patch |
| `docs` with the scope `README`, such as `docs(README): ...` | Patch |
| `style`, `chore`, `test`, `ci`, and other `docs` commits | None |

`.releaserc.json` lists no rule for `build` and `revert`, the other types that commit lint allows; semantic-release's default rules decide for those.

When it releases, semantic-release does the following:

1. Writes the release notes, grouped into **Features**, **Bug Fixes**, **Performance**, **Refactoring**, and **Documentation**.
2. Updates `CHANGELOG.md`, writes the version to `VERSION`, and sets it in `frontend/package.json` and `backend/pyproject.toml`.
3. Commits those files as `chore(release): X.Y.Z [skip ci]`, tags the commit `vX.Y.Z`, and creates the GitHub release.

It uses a GitHub App token for the commit, tag, and release, so the workflow's own token stays read-only.

:::caution[A failed commit lint on master skips the release]
The release runs only after a successful CI run. If a squash-merged commit fails commit lint on `master`, CI fails and that change isn't released until a later commit releases it.
:::

## Docker Build & Publish

`docker-publish.yml` runs when a Release run completes successfully for this repository, and on demand. Release succeeds even when it cuts no release, so a **🔎 Detect Changes** job first compares the commit with the latest `v*` tag: if only paths matching the [docs-only pattern](#docs-only-changes) changed since that tag, the image isn't rebuilt. Manual runs always build. The workflow then calls the shared `docker-build.yml` workflow from `workflow-arsenal`, which builds the image and pushes it to `ghcr.io/fulviofreitas/eero-ui` with the GitHub token. The workflow sets the OCI annotations (title, description, source URL, and the MIT license) and grants the shared workflow permission to write packages and attestations.

The Dockerfile supports `linux/amd64` and `linux/arm64`. The tags that the shared workflow pushes are defined in that workflow, not in this repository; these docs use `latest`. For the available tags, see the [package page](https://ghcr.io/fulviofreitas/eero-ui).

## Deploy Docs

`deploy-docs.yml`, named **🌐 Deploy Docs**, publishes this site.

| Setting | Value |
|---|---|
| Triggers | Pushes to `master` that change `docs/**` or the workflow file itself; manual runs |
| Build | `npm ci` and `npm run build` in `docs/`, on Node.js 24, with no dependency cache |
| Deploy | Uploads `docs/dist` to the Cloudflare Pages project `eero-ui-docs` with `cloudflare/wrangler-action`, production branch `master` |
| Secrets | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` |
| Concurrency | Group `${{ github.workflow }}-production`; a new run waits for the running one instead of canceling it |

The site is served at `https://eero-ui-docs.pages.dev`. Pull requests don't deploy; build the site locally to check a change. See [Work on this documentation site](/project/development/#work-on-this-documentation-site).

## Renovate and auto-merge

`renovate.yml` runs Renovate every 6 hours, on demand, and within minutes of an eero-api or eero-prometheus-exporter release. `auto-merge.yml` merges the pull requests that are allowed to merge on their own. See [Dependency updates](/project/dependency-updates/).

## Repository Metrics

`metrics.yml` runs daily at 00:00 UTC, when its own file changes on `master`, and on demand. It calls a shared workflow that regenerates `metrics.repository.svg` and commits it with a GitHub App token to the `metrics` branch, which keeps the daily commits off `master` (the README links the image from there); those commits are `chore: update repository metrics [skip ci]`.

## zizmor

`zizmor.yml` audits the workflows for template injection, dangerous triggers, persisted credentials, and unpinned actions. It runs on pushes and pull requests that change `.github/`, weekly on Mondays, and on demand. Findings go to the repository's code scanning, and new findings on changed lines fail the pull request's **zizmor** check.

Workflows that use the `workflow_run` or `pull_request_target` triggers carry a comment explaining why the trigger is safe there: they check out `master`, never the triggering code.

## Related pages

- [Contributing](/project/contributing/): commit messages and pull requests.
- [Development](/project/development/): run the same checks locally.
- [Dependency updates](/project/dependency-updates/): Renovate and auto-merge in detail.
