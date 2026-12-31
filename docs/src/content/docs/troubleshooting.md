---
title: Troubleshooting
description: Fix common eero-ui problems, including expired sessions, a session that isn't saved, empty charts, 403 and 429 errors, eero cloud 503s, a container that won't start, and reading the container logs, and back up, roll back, and check metric history continuity.
---

Find your symptom below. Each entry says what causes it and what to do. For the exact meaning of every error body, see [Error types](/reference/errors/).

The examples use `http://localhost:8000`. eero-ui sets no cookie, so curl needs none: requests act as whatever account the server is signed in to. Every `POST`, `PUT`, `PATCH`, and `DELETE` needs `-H 'X-Requested-With: eero-ui'`.

## Read the container logs

Start most investigations here:

```bash
docker logs eero-ui
```

With Docker Compose, run `docker compose logs eero-ui`, or `docker compose logs -f` to follow.

The supervisor prefixes each process's output, so you can tell them apart:

| Prefix | Process |
|---|---|
| `[api] ` | The FastAPI backend: requests, the metrics collector, and eero cloud errors |
| `[victoria] ` | VictoriaMetrics; it logs at `WARN` level and above only |
| none | The supervisor itself: the startup banner, `Waiting for VictoriaMetrics`, `Starting FastAPI on port 8000...`, and shutdown messages |

For more detail from the backend, set `EERO_DASHBOARD_DEBUG=true` and restart; the backend then logs at `DEBUG` level. Turn it off again afterwards, because debug mode also opens the interactive API docs and logs eero cloud responses. See [Security](/reference/security/#error-responses).

## Sign-in and session

### "Your eero session expired"

The eero cloud rejected the stored session. The backend cleared it, answered the request with `401` and `"reason": "expired"`, and logged `Session expired or invalid`. `GET /api/auth/status` now reports `authenticated: false` with `reason: "expired"`, and the **Sign in** page shows **Your eero session expired. Sign in again.**

Sign in again; nothing else needs resetting. Because the session is shared, signing in from one browser fixes it for every browser and for the metrics collector.

`reason: "none"` means there was no session at all: a fresh volume, or someone signed out. eero-ui has no session timeout of its own, so if the server is signed out unexpectedly, check whether another browser or script sent `POST /api/auth/logout`; that route needs no session. See [Security](/reference/security/#threat-model-one-server-one-eero-account).

### Signed out after every restart

The session isn't being saved. Check two things:

1. **Is `/data` on a volume?** Without one, the credential file lives in the container and is lost when you recreate it. Mount a volume:

   ```bash
   docker run -d --name eero-ui -p 8000:8000 \
     -v eero-data:/data \
     -e EERO_DASHBOARD_SESSION_SECRET="$(openssl rand -hex 32)" \
     ghcr.io/fulviofreitas/eero-ui:latest
   ```

   The repository's `docker-compose.yml` mounts the `eero-data` volume for you.

2. **Is the credential file writable?** If eero-api can't save the session, sign-in still succeeds, but the verify response carries `"session_persisted": false`, the dashboard shows the warning **Login successful, but the session could not be saved and will not survive a restart.**, and the log asks you to check that the cookie file directory is writable. Make sure the container can write to `/data/session`, or to the directory in `EERO_DASHBOARD_COOKIE_FILE`, then sign in again.

### Sign-in fails

| What you see | Cause | What to do |
|---|---|---|
| `Authentication failed. Please check your credentials.` (`401`) | eero rejected the email address or phone number. | Use the address or number of an eero account that owns or administers the network. |
| **Code not accepted** | eero rejected the code (`401` `Invalid verification code. Please try again.`). | Check the code, or start over with **Use a different account**. |
| `Network error. Please check your connection.` (`503`) | The backend couldn't reach the eero cloud. | Check the container's internet access and DNS resolution. |
| **eero rate limit hit. Try again shortly.** | More than 5 sign-in or verification attempts in a minute from your address. | Wait a minute. |

If your eero account signs in with Amazon, see the eero-api [Authentication](https://eero-api-docs.pages.dev/configuration/authentication/#accounts-that-sign-in-with-amazon) page.

## Disabled controls and 403 errors

### A control shows "Disabled by operator"

The write is gated, and `EERO_DASHBOARD_EXPERIMENTAL_WRITES` isn't on. `GET /api/health` reports the flag as `experimental_writes`:

```bash
curl -s http://localhost:8000/api/health
```

To turn it on, set `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true`, recreate the container, and reload the dashboard. Only the exact string `true`, in any letter case, works; `1` and `yes` leave it off. See [Write gates](/configuration/write-gates/).

### 403 with "type": "experimental_disabled"

Something called a gated write directly, or used one of the few profile controls that stay enabled with the flag off. Same fix as above.

### 403 with "type": "account_identity_disabled"

Changing the account email address or phone number needs `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true` **and** `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true`. See [Account](/guides/account/).

### 403 with "type": "csrf"

A `POST`, `PUT`, `PATCH`, or `DELETE` under `/api/` arrived without `X-Requested-With: eero-ui`. The dashboard always sends it. From a script, add it:

```bash
curl -X POST http://localhost:8000/api/eeros/YOUR-EERO-ID/reboot \
  -H 'X-Requested-With: eero-ui'
```

If the dashboard itself gets this error behind a reverse proxy, the proxy is dropping the header. Configure it to forward request headers unchanged. See [Reverse proxy and TLS](/configuration/reverse-proxy/#keep-one-origin).

### 403 with "Your eero account does not permit this action."

The eero cloud refused the action for the signed-in account, for example because it isn't an admin of that network. Sign in with an account that owns or administers it.

## Rate limits

### "eero rate limit hit. Try again shortly."

The dashboard shows this message for every `429`, whether eero-ui or the eero cloud applied the limit. To find out which, look at the response body:

```bash
curl -s -i -X POST http://localhost:8000/api/networks/YOUR-NETWORK-ID/speedtest \
  -H 'X-Requested-With: eero-ui'
```

- `{"error": "Rate limit exceeded: 2 per 1 minute"}`: eero-ui's own limit for your client address. Wait up to a minute. Behind a reverse proxy, all users may share one counter; see [Rate limits behind a proxy](/configuration/reverse-proxy/#rate-limits-behind-a-proxy).
- `{"detail": "eero rate limit hit. Try again shortly."}` with a `Retry-After` header: the eero cloud is limiting the account. Wait that many seconds. If it happens often, raise `EERO_DASHBOARD_COLLECTION_INTERVAL`, because the metrics collector uses the same account. The log shows `eero cloud rate-limited the metrics collector; next cycle in N seconds` when the collector backs off.

### 409 with "type": "speedtest_in_progress"

A speed test for this network started less than 90 seconds ago. `POST /api/networks/{network_id}/speedtest` returns `202` at once, and the result appears in `GET /api/networks/{network_id}/speedtests` when the eero cloud finishes. Wait and read the history instead of starting another test. Starting a test is also limited to 2 per minute.

## eero cloud errors

### 503 "eero cloud unreachable. Try again."

The backend couldn't reach the eero cloud, or a request to it timed out. Check that the container has internet access and working DNS resolution. Raising `EERO_DASHBOARD_SDK_GET_RETRIES` (up to `3`) makes eero-api retry failed reads more often; writes are never retried.

### 503 "The eero cloud rejected this client version; update eero-ui."

The eero cloud refuses the client version that the bundled eero-api sends. Update to a newer eero-ui image, which brings a newer eero-api. See [Update eero-ui](/installation/#update-eero-ui).

### 502 "eero cloud returned an error."

The eero cloud returned an error with no more specific mapping. The `[api]` log has the eero error code and status. Try again later; if it keeps happening on one route, check the same setting in the eero app.

## Charts are empty

Work through these steps in order.

1. **Ask the collector.**

   ```bash
   curl -s http://localhost:8000/api/metrics/health
   ```

   | Result | Meaning |
   |---|---|
   | `401` `Not authenticated. Please log in first.` | The server is signed out. The collector records nothing about your networks until someone signs in. |
   | `"victoria_metrics": "unavailable"` | VictoriaMetrics doesn't answer. Look for `[victoria]` lines and for `VictoriaMetrics did not become ready within 30s` in the log. |
   | `"last_successful_write": null`, or older than about two collection intervals | The collector isn't completing writes. Look for `Metrics collector` warnings in the `[api]` lines. `null` is normal right after a restart, until the first cycle finishes. |
   | `collector_errors_total.auth` rising | The eero cloud rejects the session. Sign in again. |
   | `collector_errors_total.rate_limit` rising | The eero cloud is limiting the collector. Raise `EERO_DASHBOARD_COLLECTION_INTERVAL`. |
   | `collector_errors_total.network` rising | The container can't reach the eero cloud. |

2. **Check that samples landed.** VictoriaMetrics accepts import requests even when it drops lines, so a recent `last_successful_write` doesn't prove that data arrived. Query it inside the container:

   ```bash
   docker exec eero-ui curl -s 'http://127.0.0.1:8428/api/v1/query?query=eero_up'
   ```

   A result with value `1` means the last cycle collected every network.

3. **Check the read side.** If the collector is healthy, check that the chart asks for the right network, and that `EERO_DASHBOARD_VICTORIA_METRICS_URL` points at the store you expect. It is one setting for both writes and reads.

4. **Check the time range.** A new installation has history only from the moment it started collecting, and data older than `EERO_DASHBOARD_METRICS_RETENTION` is deleted. Charts show **No data available for the selected time range** in both cases.

5. **After an upgrade from 5.x,** run the [history continuity check](#check-metric-history-continuity). A failure means series identities changed at the cutover, which looks exactly like empty charts.

6. **If you also run the exporter,** remember that eero-ui never reads from it. Charts read only eero-ui's own store.

Outside the Docker image, nothing starts VictoriaMetrics for you; every chart request returns `503` `Metrics service unavailable` until something listens at `EERO_DASHBOARD_VICTORIA_METRICS_URL`.

For chart-specific messages, such as **WAN throughput is not enabled on this server.**, see [Why a chart is empty](/guides/metrics-and-charts/#why-a-chart-is-empty).

### /metrics returns 404

By design. 6.0 removed the endpoint, and eero-ui isn't a Prometheus scrape target. If you need one, run the separate exporter; see [The optional exporter](/reference/metrics/#the-optional-exporter).

## A settings change restarted the network

That is expected for DNS and DHCP changes, and the controls marked **Restarts network** warn about it. DNS writes are confirmed to restart every eero a few minutes after the API answers `200`; DHCP writes too, with an outage of about eight minutes. Your own connection drops during the restart, and the dashboard doesn't poll while the mesh is down. Click **Refresh** once Wi-Fi is back.

To see when it happened, query the reboot time:

```bash
docker exec eero-ui curl -s 'http://127.0.0.1:8428/api/v1/query?query=eero_network_last_reboot_timestamp_seconds'
```

If restarts repeat, look for a script or a second browser that sends settings writes: the dashboard's settings lock works only within one browser, and the DNS write has no rate limit. See [Network settings](/guides/network-settings/#make-a-change-safely).

## The container won't start

1. **Read the log.** Run `docker logs eero-ui`. If either process exits, the supervisor stops the other and exits with its status, so the last `[api]` or `[victoria]` lines name the cause:

   ```text
   ERROR: FastAPI/uvicorn exited unexpectedly (status 1).
   ```

2. **Missing session secret.** Without `EERO_DASHBOARD_SESSION_SECRET`, the backend prints the following and exits:

   ```text
   ERROR: EERO_DASHBOARD_SESSION_SECRET environment variable is required.
   Generate a secure secret with: openssl rand -hex 32
   ```

   With the repository's `docker-compose.yml`, Compose itself refuses to start, with `Session secret required - run openssl rand -hex 32`. Set the variable, or put it in `.env` next to the Compose file. `./start.sh` generates one for you.

3. **A value that isn't an integer.** A non-integer value for `EERO_DASHBOARD_COLLECTION_INTERVAL`, `EERO_DASHBOARD_SDK_GET_RETRIES`, or `EERO_DASHBOARD_PORT` stops the backend with a Python `ValueError` traceback in the `[api]` lines. Use a whole number, such as `60`, and quote it in YAML.

4. **Port already in use.** If Docker reports that port 8000 is already allocated, find what uses it, for example with `lsof -i :8000`, or publish another host port with `-p 8080:8000`. `EERO_DASHBOARD_PORT` doesn't change the port in the image.

5. **VictoriaMetrics exits.** `ERROR: victoria-metrics exited unexpectedly (status N).` usually comes with a `[victoria]` line explaining why, such as a retention value it doesn't accept. Check `EERO_DASHBOARD_METRICS_RETENTION`, and that the volume has free space.

A `WARNING: Session secret appears weak.` line doesn't stop startup.

## Local development

### Connection refused in development

Both development servers must run: the backend on port 8000 and the Vite server on port 5173. See [Development](/project/development/#run-the-app-locally).

## Back up and roll back

### Back up the volume

The `eero-data` volume holds the credential file, the preferred-network file, and the metrics history. Back it up before an upgrade with breaking changes.

1. Stop the container, so that VictoriaMetrics isn't writing while you copy its files:

   ```bash
   docker stop eero-ui
   ```

2. Archive the session and the metrics data into the current directory. With Docker Compose, the volume name has the project prefix, such as `eero-ui_eero-data`; check with `docker volume ls`:

   ```bash
   docker run --rm -v eero-data:/data -v "$PWD":/backup alpine \
     sh -c 'tar czf /backup/eero-session-$(date +%F).tgz -C /data session'
   docker run --rm -v eero-data:/data -v "$PWD":/backup alpine \
     sh -c 'tar czf /backup/eero-victoria-metrics-$(date +%F).tgz -C /data victoria-metrics'
   ```

3. Start the container again:

   ```bash
   docker start eero-ui
   ```

The session archive contains a live eero session. Store it like a password.

### Roll back

1. Stop and remove the current container. The volume stays.
2. Start the previous image tag against the same volume. For the tags that are available, see the [package page](https://ghcr.io/fulviofreitas/eero-ui).
3. If the older version doesn't accept the stored session, sign in again, or stop the container and restore the session archive:

   ```bash
   docker run --rm -v eero-data:/data -v "$PWD":/backup alpine \
     sh -c 'tar xzf /backup/eero-session-YYYY-MM-DD.tgz -C /data'
   ```

4. Confirm which image runs. `GET /api/health` always reports `version` `1.0.0`, so use Docker instead:

   ```bash
   docker inspect --format '{{.Config.Image}} {{.Image}}' eero-ui
   curl -fsS http://localhost:8000/api/health
   ```

The metrics data normally needs no rollback, because 6.0 and later keep the metric names and labels of the shared metrics.

## Check metric history continuity

After an upgrade from 5.x, `scripts/check-history-continuity.sh` checks that the history before and after the cutover forms continuous series. It is read-only and needs `bash`, `curl`, `jq`, and `date`. For how to run it against the container's loopback-only VictoriaMetrics, see [Upgrading to 6.0](/project/upgrading-to-6/#check-history-continuity).

## Still stuck

Open an issue with the version, how you run eero-ui, and the relevant log lines, with secrets removed. See [Contributing](/project/contributing/#report-a-problem).
