---
title: Upgrading to 6.0
description: "Upgrade an eero-ui 5.x deployment to 6.0 or later: review the breaking changes (exporter and /metrics removed, removed variables, CSRF header, error mapping, speed test 202), back up the volume, smoke-test the image, check history continuity, and roll back if needed."
---

eero-ui 6.0 is a breaking release. It removed the bundled Prometheus exporter, added its own metrics collector, and changed parts of the REST API. This page lists what changed for a 5.x deployment and walks you through the upgrade. Later releases, up to the current one, build on 6.0, so the same steps apply when you jump from 5.x straight to the latest image.

## What changed

### Metrics

:::caution[The exporter and /metrics are gone]
The image no longer contains the eero-prometheus-exporter, and `GET /metrics` returns `404`. eero-ui isn't a Prometheus scrape target anymore, and nothing inside the container is scraped. If your Prometheus scraped eero-ui, it gets nothing after the upgrade.
:::

- eero-ui collects its own metrics with a task inside the backend, and writes them to the embedded VictoriaMetrics. See the [Metrics reference](/reference/metrics/).
- The collector writes the eight metrics that the dashboard uses, with the exporter's names and label sets, plus a few new ones. The exporter's larger metric set is no longer collected. If you need it, run `ghcr.io/fulviofreitas/eero-prometheus-exporter:4.0.0` alongside eero-ui, with its own sign-in, and point your own Prometheus at it. See [The optional exporter](/reference/metrics/#the-optional-exporter).
- Existing history stays continuous, because the shared metrics keep their names and labels.
- `/api/metrics/*` needs the server to be signed in to eero, and returns `401` otherwise. The raw PromQL passthrough routes, `/api/metrics/query` and `/api/metrics/query_range`, and two unused metrics routes were removed.
- At startup, eero-ui deletes the `exporter-session.json` file that 5.x wrote next to the credential file for the exporter, and logs `Removed legacy exporter session file`.

### Configuration

:::caution[Removed environment variables]
`EERO_EXPORTER_SESSION_PATH` and `EERO_DASHBOARD_METRICS_ENDPOINT_ENABLED` were removed. Setting them has no effect; remove them from your configuration.
:::

- New write gates, both off by default: `EERO_DASHBOARD_EXPERIMENTAL_WRITES` turns on writes that aren't verified end to end, and `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES`, together with it, turns on account email and phone changes. See [Write gates](/configuration/write-gates/).
- Live WAN throughput, added in 6.5, is opt-in with `EERO_DASHBOARD_WAN_LIVE_USAGE`. Since 6.7 it doesn't need `EERO_DASHBOARD_EXPERIMENTAL_WRITES`.
- The breaking change in 7.0 is the dashboard redesign: one design system and app shell for every page. See the [changelog](https://github.com/fulviofreitas/eero-ui/blob/master/CHANGELOG.md).
- `EERO_DASHBOARD_SESSION_SECRET` is still required, and still isn't used for anything beyond the startup check.

For every variable, see [Environment variables](/configuration/environment-variables/).

### REST API

:::caution[Scripts that write through the API need a new header]
Every `POST`, `PUT`, `PATCH`, and `DELETE` under `/api/` needs the header `X-Requested-With: eero-ui`, or it fails with `403` and `"type": "csrf"`. The bundled dashboard sends it; your own scripts and tools must add it.
:::

- **Speed test:** `POST /api/networks/{network_id}/speedtest` returns `202` at once. Read the result from `GET /api/networks/{network_id}/speedtests`. Speed test results have one normalized shape.
- **Block and unblock:** the backend looks up the device's MAC address itself. A device with no known MAC address is refused with `422` `Device has no known MAC address.`
- **Error mapping:** eero cloud errors map to `401`, `402`, `403`, `409`, `422`, `429`, `502`, and `503` instead of a blanket `500`, with fixed messages and, where useful, a `type`. See [Error types](/reference/errors/).
- **Session status:** `GET /api/auth/status` reports `reason`: `"expired"` when the eero cloud rejected the session, `"none"` when there is no session.
- **Write gates:** gated writes return `403` with `experimental_disabled` or `account_identity_disabled` until the operator turns them on.

### Behavior

- Settings that restart the network ask for confirmation and are marked **Restarts network**. Writes that aren't verified are disabled unless `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true`.
- eero-ui needs eero-api 8. The current requirement is `eero-api>=8.5.3,<9.0.0`, installed in the image. eero-api 8 changed how the eero session is sent and stored. If the new version doesn't accept your stored session, sign in again.

## Before you begin

- Read the list above and decide whether you need either write gate.
- Find your volume name with `docker volume ls`. With `docker run` it's usually `eero-data`; with Docker Compose it has the project prefix, such as `eero-ui_eero-data`.
- Write down the image tag you run now, so you can roll back: `docker inspect --format '{{.Config.Image}} {{.Image}}' eero-ui`.

## Upgrade

1. **Back up the volume.** Stop the container and archive the session and the metrics data:

   ```bash
   docker stop eero-ui
   docker run --rm -v eero-data:/data -v "$PWD":/backup alpine \
     sh -c 'tar czf /backup/eero-session-$(date +%F).tgz -C /data session'
   docker run --rm -v eero-data:/data -v "$PWD":/backup alpine \
     sh -c 'tar czf /backup/eero-victoria-metrics-$(date +%F).tgz -C /data victoria-metrics'
   ```

   The session archive contains a live eero session; store it like a password.

2. **Update your configuration.** Remove `EERO_EXPORTER_SESSION_PATH` and `EERO_DASHBOARD_METRICS_ENDPOINT_ENABLED` from your Compose file or manifest. Add `EERO_DASHBOARD_EXPERIMENTAL_WRITES` or `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES` only if you need them. If your Prometheus scraped eero-ui's `/metrics`, remove that scrape job, or point it at a separately run exporter.

3. **Optionally, smoke-test the new image** before you switch. See [Smoke-test the image](#smoke-test-the-image).

4. **Note the cutover time** in UTC, for example `date -u +%Y-%m-%dT%H:%M:%SZ`. You need it for the continuity check.

5. **Start the new image against the same volume.** With `docker run`, remove the old container and start a new one:

   ```bash
   docker rm eero-ui
   docker pull ghcr.io/fulviofreitas/eero-ui:latest
   docker run -d --name eero-ui --restart unless-stopped \
     -p 8000:8000 \
     -v eero-data:/data \
     -e EERO_DASHBOARD_SESSION_SECRET="$(openssl rand -hex 32)" \
     ghcr.io/fulviofreitas/eero-ui:latest
   ```

   With Docker Compose from a clone, run `git pull` and `docker compose up -d --build`.

6. **Check that it runs:**

   ```bash
   curl -fsS http://localhost:8000/api/health
   ```

   The response contains `"status": "healthy"`. Its `version` is always `1.0.0`; `eero_client_version` shows the eero-api version.

7. **Open the dashboard.** If it shows the **Sign in** page, sign in again.

8. **Update your scripts.** Add `-H 'X-Requested-With: eero-ui'` to every write, read speed test results from the history, and handle the new error codes.

9. **After a few collection intervals, check the history.** See [Check history continuity](#check-history-continuity).

## Smoke-test the image

`scripts/smoke-test-image.sh` starts a throwaway container from an image, waits for one collection cycle, and checks the container's shape and metrics. It doesn't touch your running deployment.

**Requirements:** `docker`, `curl`, and `jq` on the host, and a copy of a signed-in credential file, for example `session.json` extracted from the session archive you made in step 1. The script mounts it read-only into the test container, and the test container contacts the eero cloud with it.

```bash
./scripts/smoke-test-image.sh \
  --session-file /path/to/session.json \
  --image ghcr.io/fulviofreitas/eero-ui:latest
```

| Option | Default | Meaning |
|---|---|---|
| `--session-file FILE` | required | Credential file to mount at `/data/session/session.json` |
| `--image TAG` | `eero-ui:smoke-test` | Image to run |
| `--build` | off | Build the image from the repository first |
| `--interval N` | `70` | Seconds to wait for one collection cycle |

The test container publishes port 8000 on host port `18000`. The script checks the following, prints `PASS` or `FAIL` for each, and exits non-zero if any check fails:

1. `/data/session` holds exactly one file.
2. Exactly two service processes run, VictoriaMetrics and uvicorn, and no exporter.
3. There is no `prometheus.yml` in the container.
4. `eero_up` is `1` in VictoriaMetrics.
5. Each of the eight shared metrics has at least one sample with the expected label names.
6. `GET /metrics` returns `404`, not the dashboard's HTML.
7. `GET /api/metrics/health` returns `401`.

:::note[Check 7 fails on a signed-in image]
eero-ui has no per-browser session: any request to a server that holds a valid session is authenticated. The smoke test signs the server in with your credential file, so `GET /api/metrics/health` answers `200` and check 7 reports `FAIL` even when checks 1 through 6 pass. Judge the image by checks 1 through 6.
:::

The script prints the last 100 lines of the container log at the end.

## Check history continuity

`scripts/check-history-continuity.sh` checks that the metric history before and after the cutover forms continuous series. For each of the eight shared metrics, it queries a window before the cutover and a window after it, then checks two things:

- Every set of label names seen before the cutover still appears after it.
- At least some identities (`network_id` with `device_id` or `eero_id`) carry over. Devices that come and go are reported as a note; zero overlap is a `FAIL`, and means the collector derived different identities.

A metric with no data before the cutover is reported as `SKIP`. The script is read-only and exits non-zero if any metric fails.

| Option | Default | Meaning |
|---|---|---|
| `--url URL` | required | VictoriaMetrics base URL |
| `--boundary TIMESTAMP` | required | The cutover time, in RFC 3339, for example `2026-01-01T12:00:00Z` |
| `--window-hours N` | `2` | Hours before and after the cutover to query |
| `--step DURATION` | `60s` | Query step |

It needs `bash`, `curl`, `jq`, and `date`. VictoriaMetrics listens only on `127.0.0.1:8428` inside the eero-ui container, and the image doesn't include `jq`, so run the script from a place that shares the container's network namespace, such as a temporary helper container started with `--network container:eero-ui` that has those tools:

```bash
./scripts/check-history-continuity.sh \
  --url http://127.0.0.1:8428 \
  --boundary 2026-01-01T12:00:00Z \
  --window-hours 2 --step 60s
```

Run it once the new version has collected for at least the window length after the cutover. If it fails, see [Charts are empty](/troubleshooting/#charts-are-empty).

## Roll back

1. Stop and remove the new container. Keep the volume.
2. Start the image tag you wrote down before the upgrade, against the same volume.
3. If the old version doesn't accept the stored session, stop the container, restore the session archive, and start it again:

   ```bash
   docker run --rm -v eero-data:/data -v "$PWD":/backup alpine \
     sh -c 'rm -rf /data/session && tar xzf /backup/eero-session-YYYY-MM-DD.tgz -C /data'
   ```

4. Restore the metrics archive the same way only if you need the data exactly as it was before the upgrade; the shared metrics keep the same names and labels in both versions.
5. Put back the removed variables if your old configuration needs them.

## Related pages

- [Installation](/installation/): update and back up a running deployment.
- [Metrics reference](/reference/metrics/): the metric contract and the optional exporter.
- [Error types](/reference/errors/): the new error responses.
- [Troubleshooting](/troubleshooting/): empty charts and startup problems.
