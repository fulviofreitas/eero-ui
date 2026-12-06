---
title: Use these docs with AI agents
description: Give an AI coding assistant the eero-ui documentation as plain text through llms.txt and its companion files, and a prompt with the rules that keep scripts against the eero-ui REST API correct and safe for your network.
---

Give an AI coding assistant the eero-ui documentation in a form it can read, plus a short set of rules, so that the scripts it writes call real endpoints and don't restart your network by accident.

This site publishes the documentation as plain-text files that follow the [llms.txt convention](https://llmstxt.org/). Large language models (LLMs) and the agents built on them read these files more reliably than HTML pages. The files are generated from the same pages that you're reading, so they describe the same version of eero-ui.

## The files

| File | Contents | Use it when |
|---|---|---|
| [`/llms.txt`](/llms.txt) | A short index: what eero-ui is, three key rules, and links to the other files. It doesn't contain the pages. | An agent supports llms.txt discovery, or you want it to choose which file to load. |
| [`/llms-full.txt`](/llms-full.txt) | Every page on the site, in full. | The agent has a large context window, or you need complete detail. |
| [`/llms-small.txt`](/llms-small.txt) | Every page, shortened. | The context window is limited, but the agent needs the whole site. |
| [`/_llms-txt/guides.txt`](/_llms-txt/guides.txt) | Start here, Configure, and Use the dashboard: getting started, installation, configuration, and the dashboard guides, shortened. | The agent helps you deploy, configure, or operate eero-ui. |
| [`/_llms-txt/rest-api-reference.txt`](/_llms-txt/rest-api-reference.txt) | Every REST API reference page, shortened: each `/api` endpoint with its method, path, auth, write gates, rate limits, parameters, request and response shapes, and status codes. | The agent writes or reviews a script that calls the eero-ui REST API. |

The full URLs are:

- `https://eero-ui-docs.pages.dev/llms.txt`
- `https://eero-ui-docs.pages.dev/llms-full.txt`
- `https://eero-ui-docs.pages.dev/llms-small.txt`
- `https://eero-ui-docs.pages.dev/_llms-txt/guides.txt`
- `https://eero-ui-docs.pages.dev/_llms-txt/rest-api-reference.txt`

### What the shortened files leave out

`llms-small.txt` and the two files under `/_llms-txt/` are shortened in the same way:

- Note and tip asides are removed. Caution and danger asides, including every warning about writes that restart the mesh, are kept.
- Collapsible `<details>` sections are removed.
- Whitespace in prose is collapsed. Code blocks are kept unchanged.

In every file, each page starts with its title as a heading and its one-line description. `llms-full.txt` and `llms-small.txt` list the home page, the getting-started pages, and the installation page first, and the project pages, such as this one, last.

Some pages appear only in `llms-full.txt` and `llms-small.txt`: the [FAQ](/faq/), [Troubleshooting](/troubleshooting/), the [Metrics](/reference/metrics/), [Security](/reference/security/), [Architecture](/reference/architecture/), and [Error types](/reference/errors/) references, and the project pages, including [Upgrading to 6.0](/project/upgrading-to-6/).

## Choose a file

- **Writing a script against the REST API:** load `/_llms-txt/rest-api-reference.txt`. If the script must handle errors in detail, also give the agent the [Error types](/reference/errors/) page, which is in `llms-full.txt` and `llms-small.txt`.
- **Deploying or configuring eero-ui:** load `/_llms-txt/guides.txt`.
- **Debugging a problem or upgrading from 5.x:** load `llms-full.txt` or `llms-small.txt`. Only these two files contain [Troubleshooting](/troubleshooting/), [Error types](/reference/errors/), and [Upgrading to 6.0](/project/upgrading-to-6/).
- **Not sure:** load `llms-small.txt` if it fits in the agent's context. If it doesn't, load the custom file that matches the task.

## Give an agent the documentation

1. Choose a file from the table.
2. Give the agent the file. Depending on the tool, do one of the following:
   - Paste the file's URL and ask the agent to read it.
   - Download the file and add it to the project or the conversation as context.
   - Add the URL to the tool's list of documentation sources, if the tool has one.
3. Add the rules in [Prompt snippet](#prompt-snippet) to your prompt or to your project's instructions for the agent.
4. Review the generated script before you run it, especially any request that changes a setting.

## Prompt snippet

Copy the following rules into your prompt, or into the instructions file that your agent reads for every request. Replace the base URL with your deployment's address.

```text
You are writing code that calls the REST API of an eero-ui server.
Base URL: http://localhost:8000/api
Documentation: https://eero-ui-docs.pages.dev/_llms-txt/rest-api-reference.txt

Rules:
1. Only call endpoints, methods, parameters, and fields that exist in the documentation.
2. Send the header "X-Requested-With: eero-ui" on every POST, PUT, PATCH, and DELETE.
   Without it, the server answers 403 with "type": "csrf".
3. There is no API token and no per-client login. The server holds one shared eero session,
   and every request uses it. Don't send cookies or Authorization headers. A 401 means the
   server has no valid eero session; a person must sign in through the dashboard.
4. Never retry a write, in a loop or automatically. Retry only reads.
5. DNS and DHCP writes restart every eero on the network, and other settings writes might too.
   Before any write, read the current value, compare it with the desired value,
   and write only when they differ. Write once.
6. A 200 response means the eero cloud accepted a write, not that it applied it.
   Verify every write by reading the value back.
7. Writes that are not verified are gated. A 403 with "type": "experimental_disabled" or
   "account_identity_disabled" means the operator turned that write off. Don't work around it.
8. Handle both 429 shapes:
   - {"error": "Rate limit exceeded: ..."} with no Retry-After header: eero-ui's own limiter.
     The message names the limit, such as "2 per 1 minute"; wait out that period.
   - {"detail": "eero rate limit hit. Try again shortly."} with a Retry-After header:
     the eero cloud's limit. Wait Retry-After seconds.
   Other errors have a "detail" string and sometimes a "type" string.
9. Use placeholders in examples: YOUR-NETWORK-ID, you@example.com, +15555550100,
   MAC 00:00:5e:00:53:01, IP addresses 192.0.2.x and 2001:db8::, host eero-ui.example.com.
```

Rules 4 through 6 matter most. A script that an agent writes with a retry loop or a schedule, without a read before the write, can restart your network again and again. For how the dashboard itself handles these writes, see [Make a change safely](/guides/network-settings/#make-a-change-safely) and [Writes that restart the mesh](/reference/api/overview/#writes-that-restart-the-mesh).

## Keep the agent on the right version

The files describe the current `master` branch of eero-ui, which is what the latest release is built from. If you run an older image, tell the agent which version you run and ask it to check the [changelog](https://github.com/fulviofreitas/eero-ui/blob/master/CHANGELOG.md) for differences.

To find the version you run:

- Check the image tag: `docker inspect --format '{{.Config.Image}}' eero-ui`.
- Call `GET /api/health`. Its `eero_client_version` field is the installed eero-api version. Its `version` field is always `1.0.0` and doesn't identify the eero-ui release.

## Related pages

- [REST API overview](/reference/api/overview/): the session model, the CSRF header, the write gates, the order of checks, and rate limits.
- [Error types](/reference/errors/): every status code and `type` value.
- [Write gates](/configuration/write-gates/): which writes are gated, and how to turn them on.
- [Security](/reference/security/): what anyone who can reach the API can do.
