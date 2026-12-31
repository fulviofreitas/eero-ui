---
title: Contributing
description: Report a problem with eero-ui, propose a change, and open a pull request that passes review, including the issue form fields, commit message rules enforced by commitlint, the sign-off checklist, the checks to run, and how to edit these docs.
---

eero-ui is developed in the open on [GitHub](https://github.com/fulviofreitas/eero-ui). This page explains how to report a problem, how to prepare a pull request, and which rules the CI pipeline enforces.

## Report a problem

Open an issue with the **🖥️ Issue Report** form:

1. Go to the repository's [issues](https://github.com/fulviofreitas/eero-ui/issues) and click **New issue**.
2. Select **🖥️ Issue Report**. The issue gets the `status:needs-triage` label.
3. Replace the title placeholder, `[<TYPE>]: <short description>`, with the type and a short description of the problem.
4. Fill in the form. Required fields are marked; leave the others blank if they don't apply.
5. Remove secrets before you submit: session tokens, cookies, personal IP addresses, MAC addresses, and network IDs.

| Field | Required | What to enter |
|---|---|---|
| **🏷️ What kind of issue is this?** | Yes | One of: Bug / wrong behavior, Visual / layout / theme, Blank page / crash, Authentication / login, API request fails, Performance, Docker / deployment, Question / how-to, or Feature request |
| **📄 Page or view affected** | No | The page, such as Dashboard, Devices, Eeros, Profiles, or the sign-in page |
| **💬 What happened? What did you expect?** | Yes | What you did, what you expected, and what you saw |
| **🔁 How can we reproduce it?** | Yes | Numbered steps |
| **📸 Screenshots or screen recording** | No | Especially useful for visual problems |
| **🌐 Browser console errors** | No | Errors from the browser's developer tools **Console** tab |
| **📋 Backend logs** | No | Output of `docker logs eero-ui` or `docker compose logs eero-ui` |
| **📦 eero-ui version** | Yes | The image tag, release version, or Git commit |
| **🌐 Browser + OS** | Yes | For example, a browser and version on an operating system and version |
| **🚀 How are you running it?** | Yes | Docker, Docker Compose, Kubernetes, Local dev, or Other |
| **🎁 Anything else?** | No | A reverse proxy in front, browser extensions, theme or viewport, workarounds you tried |

To find the information the form asks for:

- **Version:** the image tag you run, from `docker inspect --format '{{.Config.Image}}' eero-ui`. `GET /api/health` reports the installed eero-api version as `eero_client_version`; its `version` field is always `1.0.0`, so don't report that as the eero-ui version.
- **Logs:** see [Read the container logs](/troubleshooting/#read-the-container-logs). Check them for session data before you paste them.
- **API errors:** include the status code and the response body's `detail` and `type`. See [Error types](/reference/errors/).

Before you open an issue, check [Troubleshooting](/troubleshooting/) and the [FAQ](/faq/), and search the existing issues.

## Report a security problem

The repository has no security policy file and documents no private reporting channel. Don't post exploit details, credentials, or session files in a public issue. Open an issue that says you have a security problem to report, without the details, and ask the maintainer how to share them privately.

Before you report, check [Security](/reference/security/): some behavior, such as the absence of dashboard authentication, is documented as part of the threat model.

## Propose a change

For anything larger than a small fix, open an issue first so that the approach can be discussed before you write code. Changes that touch writes need extra care: a write that isn't verified against a live network stays behind `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. See [Write gates](/configuration/write-gates/) and the [Roadmap](/project/roadmap/#write-verification-status).

## Prepare a pull request

1. Fork the repository and create a branch from `master`.
2. Set up the development environment. See [Run the app locally](/project/development/#run-the-app-locally).
3. Make your change. For the frontend, follow the [Frontend conventions](/project/development/#frontend-conventions).
4. Add or update tests for the behavior you changed.
5. Run the checks in [Tests and checks](/project/development/#tests-and-checks).
6. Commit with messages that follow the [commit message rules](#commit-messages), and sign off every commit. See [Sign your commits](#sign-your-commits).
7. Open a pull request against `master` and fill in the template:
   - **Description:** what the pull request changes and why. Link the related issue, for example `Closes #123`.
   - **Checklist:** confirm that every commit is signed off.

The [CI pipeline](/project/ci-cd/#ci-pipeline) runs on every pull request to `master`; its **✅ CI Success** job passes only if every required job passed.

### Run the checks

From `backend/`:

```bash
EERO_DASHBOARD_SESSION_SECRET=test-secret-not-for-production uv run pytest
uv run ruff check app tests
uv run black --check app tests
uv run isort --check-only app tests
```

From `frontend/`:

```bash
npm run test
npm run check
npm run lint
```

If you change a page's layout, also run the page checks. See [Page checks](/project/development/#page-checks).

## Commit messages

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/). The **📝 Commit Lint** job checks every commit in a pull request with commitlint, using `commitlint.config.js`, which extends `@commitlint/config-conventional`.

The header has this form:

```text
<type>(<optional scope>): <subject>
```

| Rule | Requirement |
|---|---|
| Type | Required, lowercase, and one of `feat`, `fix`, `perf`, `refactor`, `docs`, `style`, `test`, `chore`, `ci`, `build`, or `revert` |
| Subject | Required; must not end with a period. Any letter case is allowed, so acronyms such as `API` and `CI/CD` are fine. |
| Header length | At most 100 characters |
| Body and footer | No line length limit |

The type also decides the release. `feat` cuts a minor release; `fix`, `perf`, and `refactor` cut a patch release; a breaking change cuts a major release. See [Release](/project/ci-cd/#release).

Examples:

```text
feat(devices): add a filter for wired devices
fix(dns): show the ISP upstream DNS in every DNS mode
docs: explain the write gates in the README
```

Mark a breaking change with `!` after the type or scope, or with a `BREAKING CHANGE:` footer:

```text
feat(api)!: return 202 from the speed test endpoint

BREAKING CHANGE: read the result from the speed test history instead.
```

:::caution[The pull request description becomes the commit body]
When a pull request is squash-merged, the squashed commit's body is the pull request description, and CI checks the commit again on `master`. Give the pull request a title that is a valid header, and keep the description's last paragraph from looking like a malformed footer. If the commit fails commit lint on `master`, the release is skipped.
:::

## Sign your commits

The pull request template asks you to confirm that all commits are signed off with `git commit -s`, per the [Developer Certificate of Origin](https://developercertificate.org/). The sign-off adds a `Signed-off-by:` line with the name and email address from your Git configuration:

```bash
git commit -s -m "fix(devices): keep the sort order after a refresh"
```

To sign off commits you already made on your branch, rebase with `--signoff`:

```bash
git rebase --signoff master
```

No CI job checks the sign-off; it is part of the pull request checklist.

## Change the documentation

This site is built from Markdown files in the repository:

- To fix a page, click **Edit page** at the bottom of it. GitHub opens the page's source file under `docs/src/content/docs/` for editing.
- To add a page, create a Markdown file under `docs/src/content/docs/` and add it to the sidebar in `docs/astro.config.mjs`.

Build the site locally to check your change; pull requests don't deploy a preview. See [Work on this documentation site](/project/development/#work-on-this-documentation-site).

A change that touches only files under `docs/`, Markdown files in the repository root, or `LICENSE` runs only **Commit Lint** in CI. See [Docs-only changes](/project/ci-cd/#docs-only-changes). After the change merges, the **🌐 Deploy Docs** workflow publishes the site. See [Deploy Docs](/project/ci-cd/#deploy-docs).

When you write or edit a page:

- Describe the behavior of the current code. If the code and an existing page disagree, the code is right; fix the page.
- Use placeholders, never real values: `you@example.com`, `+15555550100`, `YOUR-NETWORK-ID`, MAC addresses `00:00:5e:00:53:xx`, IPv4 addresses `192.0.2.x`, IPv6 addresses `2001:db8::`, and the host `eero-ui.example.com`.
- Write in the second person and the present tense, use sentence-case headings, and quote UI labels exactly, in bold.

## Related pages

- [Development](/project/development/): set up, test, and change the app.
- [CI/CD](/project/ci-cd/): what runs on your pull request.
- [Roadmap](/project/roadmap/): planned work and known limitations.
