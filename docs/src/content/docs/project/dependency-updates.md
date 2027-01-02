---
title: Dependency updates
description: Learn how Renovate keeps eero-ui's Python, npm, GitHub Actions, and VictoriaMetrics dependencies current, which updates merge on their own and which wait for review, how eero-api releases trigger an update within minutes, and how to run Renovate by hand.
---

eero-ui uses [Renovate](https://docs.renovatebot.com/), run from a GitHub Actions workflow with a GitHub App, to open dependency update pull requests. The configuration is `.github/renovate.json5`; the workflow is `.github/workflows/renovate.yml`.

## What Renovate tracks

The configuration enables four managers:

| Manager | Files | Dependencies |
|---|---|---|
| `pep621` | `backend/pyproject.toml` | Python dependencies, including `eero-api` |
| `npm` | `frontend/package.json` and this site's `docs/package.json`, with their lockfiles | npm dependencies |
| `github-actions` | `.github/workflows/*.yml` | Actions, pinned to commit digests |
| `custom.regex` | `Dockerfile` | The VictoriaMetrics binary, `ARG VM_VERSION`, from GitHub releases of `VictoriaMetrics/VictoriaMetrics` |

The configuration has no `ignorePaths` or `includePaths` setting, so nothing excludes `docs/package.json`; its dependencies follow the same npm rules as the frontend's.

Two things are deliberately **not** tracked:

- The `eero-prometheus-exporter` image tag in the commented-out service in `docker-compose.yml`. A package rule disables it: eero-ui doesn't depend on the exporter, and the tag is only a pointer for operators.
- The unpinned base images `alpine:latest` and `ghcr.io/astral-sh/uv:latest` in the `Dockerfile`; Docker isn't among the enabled managers.

## Base settings

| Setting | Value |
|---|---|
| Presets | `config:recommended`, `:semanticCommits`, `helpers:pinGitHubActionDigests` |
| Schedule | `at any time`, in the `America/Los_Angeles` time zone; pull requests open as soon as Renovate finds an update |
| Limits | No hourly or concurrent pull request limit |
| Branch prefix | `deps/` |
| Commit message | `chore(deps): update <dependency> to <version>`, unless a rule below changes the prefix; no commit body, so commit lint passes |
| Labels on every pull request | `dependencies`, `renovate`, `automerge` |
| Dependency dashboard | An issue titled **📦 Renovate Dependency Dashboard**, closed automatically when nothing is pending; no approval needed before a pull request opens |
| Closed pull requests | Recreated automatically when a new version appears |

## Package rules

| Rule | Matches | Merges on its own? | Commit prefix | Extra labels |
|---|---|---|---|---|
| Python minor and patch | Python minor and patch updates, except `eero-api`; grouped as `python-minor-patch` | Yes, squash | `chore(deps-python):` | none |
| npm minor and patch | npm minor and patch updates; grouped as `npm-minor-patch` | Yes, squash | `chore(deps-npm):` | none |
| GitHub Actions | Actions minor and patch updates; grouped as `github-actions` | Yes, squash | `chore(deps-actions):` | none |
| Major updates | Every major update except `eero-api` | No; review requested from the maintainer | `chore(deps-major):` | `major-update`, `needs-review` |
| Patch priority | Every patch update | Unchanged; raises the pull request priority to `20` | Unchanged | none |
| `eero-api` | `eero-api`, capped below `9.0.0` | No; review requested from the maintainer | `feat(deps):` | `eero-packages`, `feature`, `critical`, `needs-review` |
| VictoriaMetrics binary | Minor and patch updates of the `Dockerfile` version; grouped as `victoria-metrics-minor-patch` | Yes, squash | `chore(deps-vm):` | `victoria-metrics` |
| Exporter image | `ghcr.io/fulviofreitas/eero-prometheus-exporter` | Disabled | none | none |
| `typescript` | npm `typescript`, capped below `7` until `typescript-eslint` supports it | Unchanged | Unchanged | none |

Security alerts: Renovate's vulnerability alerts are on, labeled `security`, `critical`, and `automerge`, and set to merge on their own.

### eero-api updates

`eero-api` is the SDK that every eero cloud call goes through, so its updates get their own rule:

- **Capped below 9.0.0.** eero-api releases breaking majors, so a v9 needs a deliberate cap change and a migration review, not a Renovate pull request.
- **Range bumped.** The requirement is a range, `>=8.5.6,<9.0.0`. With `rangeStrategy: "bump"`, each release raises the floor, so every release becomes a pull request that also refreshes `backend/uv.lock`, the file the image installs from.
- **Released as a feature.** The `feat(deps):` prefix means that merging an eero-api update makes semantic-release cut a minor release. See [Release](/project/ci-cd/#release).
- **Reviewed by hand.** The `needs-review` label stops the auto-merge workflow, and the pull request body explains the cap and links to eero-api on PyPI and GitHub.

### VictoriaMetrics updates

The VictoriaMetrics binary has no package manager, so a regex manager reads `ARG VM_VERSION=v1.157.0` from the `Dockerfile` and compares it with the v-prefixed release tags. Minor and patch updates merge on their own; majors fall under the major-update rule. The pull request body asks you to run the image smoke test before merging:

```bash
./scripts/smoke-test-image.sh --session-file /path/to/seeded-session.json --build
```

See [Smoke-test the image](/project/upgrading-to-6/#smoke-test-the-image).

## When Renovate runs

| Trigger | When | What happens |
|---|---|---|
| `schedule` | Every 6 hours: 00:00, 06:00, 12:00, and 18:00 UTC | Checks every dependency. |
| `repository_dispatch` | eero-api sends `eero-api-dependency-update-available`, or eero-prometheus-exporter sends `eero-prometheus-exporter-dependency-update-available`, after a release | Waits until the version named in the event is available on PyPI, then runs Renovate. A release becomes a pull request within minutes instead of at the next scheduled run. |
| `workflow_dispatch` | You run it by hand | See [Run Renovate by hand](#run-renovate-by-hand). |

Only one Renovate run happens at a time; a new run waits for the current one. The values in a `repository_dispatch` event reach the workflow's shell only through environment variables, never by template expansion. Every trigger runs Renovate with the same configuration, so each run checks every tracked dependency.

## Run Renovate by hand

1. In the repository, open **Actions** and select **🔄 Renovate**.
2. Click **Run workflow**.
3. Choose the options:
   - **🧪 Dry-run mode (no PRs created)**: preview without opening pull requests.
   - **📝 Log level**: `debug`, `info`, or `warn`.
   - **🗑️ Reset repository cache**: start without Renovate's cached data from earlier runs.
4. Click **Run workflow** again to start it.

## Auto-merge

Renovate marks its minor and patch rules to merge on their own, and every Renovate pull request carries the `automerge` label. The **🤖 Auto-Merge** workflow (`auto-merge.yml`) does the merging:

1. It runs on pull request events, on completed check suites, and on status updates.
2. An authorization gate checks every pull request that the event concerns. A pull request labeled `automerge` may merge only if one of these is true:
   - The repository owner opened it.
   - A trusted bot opened it: `ff-renovate[bot]` or `dependabot[bot]`.
   - The repository owner's latest review approves it.

   If any labeled pull request in scope fails the gate, nothing is merged, and the run summary names it.
3. The merge step, which runs only if the gate passed, merges with the squash method once a pull request is ready: approved (it is configured for one required approval), with all required checks passing, and up to date. It skips pull requests labeled `wip`, `do-not-merge`, or `needs-review`.

Because `eero-api` updates and major updates carry `needs-review`, they never merge on their own, even though they also carry `automerge`. To merge one, review it, remove `needs-review`, or merge it by hand.

The workflow uses `pull_request_target`, so the version that runs is always the one on `master`; a pull request that edits the workflow can't bypass the gate. After you approve a pull request from someone else, toggle the `automerge` label to run the workflow again.

## Related pages

- [CI/CD](/project/ci-cd/): the checks every update must pass.
- [Development](/project/development/#dependencies): lockfiles and the eero-api dependency.
