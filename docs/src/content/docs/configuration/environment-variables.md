---
title: Environment variables
description: Configure eero-ui with EERO_DASHBOARD_* environment variables; see each variable's code and image defaults, allowed values and clamping, what it changes, what isn't configurable, and the variables removed in 6.0.
---

eero-ui reads its configuration from environment variables once, when the backend starts. Every supported variable starts with `EERO_DASHBOARD_`. To change a value, set the variable and restart the container.

## All variables

"Code default" is the value when the variable is unset and you run the backend outside Docker. "Image default" is the value that the Docker image (`Dockerfile` `ENV`) or the repository's `docker-compose.yml` sets.

| Variable | Code default | Image default | Allowed values | Effect |
|---|---|---|---|---|
| [`EERO_DASHBOARD_SESSION_SECRET`](#eero_dashboard_session_secret) | none, required | none, required | Any non-empty string; 32 or more characters avoids a warning | Startup requirement only. Not used for anything else. |
| [`EERO_DASHBOARD_EXPERIMENTAL_WRITES`](#eero_dashboard_experimental_writes) | `false` | `false` | `true` or anything else | Turns on the write routes that aren't verified end to end. |
| [`EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES`](#eero_dashboard_account_identity_writes) | `false` | `false` | `true` or anything else | Also needed, with the experimental flag, to change the account email or phone number. |
| [`EERO_DASHBOARD_WAN_LIVE_USAGE`](#eero_dashboard_wan_live_usage) | `false` | `false` | `true` or anything else | Collects live WAN throughput. |
| [`EERO_DASHBOARD_COLLECTION_INTERVAL`](#eero_dashboard_collection_interval) | `60` | `60` | Integer seconds; values below `10` become `10` | Seconds between metrics collection cycles. |
| [`EERO_DASHBOARD_METRICS_RETENTION`](#eero_dashboard_metrics_retention) | `1y` (in `container-start.sh`) | `1y` | A VictoriaMetrics retention period, such as `30d` or `1y` | How long the embedded VictoriaMetrics keeps data. |
| [`EERO_DASHBOARD_VICTORIA_METRICS_URL`](#eero_dashboard_victoria_metrics_url) | `http://127.0.0.1:8428` | not set (code default) | A base URL | VictoriaMetrics instance for collector writes and chart reads. |
| [`EERO_DASHBOARD_COOKIE_FILE`](#eero_dashboard_cookie_file) | `~/.eero-dashboard/session.json` | `/data/session/session.json` | A file path | Location of the eero-api credential file. |
| [`EERO_DASHBOARD_SDK_GET_RETRIES`](#eero_dashboard_sdk_get_retries) | `1` | not set (code default) | Integer; clamped to `0`–`3` | How many times eero-api retries a failed read from the eero cloud. |
| [`EERO_DASHBOARD_SDK_LEGACY_COOKIE`](#eero_dashboard_sdk_legacy_cookie) | `false` | not set (code default) | `true` or anything else | Also sends the eero session to the eero cloud as the legacy cookie. |
| [`EERO_DASHBOARD_DEBUG`](#eero_dashboard_debug) | `false` | `false` | `true` or anything else | Debug logging, API docs pages, and CORS for local development servers. |
| [`EERO_DASHBOARD_HOST`](#eero_dashboard_host-and-eero_dashboard_port) | `0.0.0.0` | `0.0.0.0` (ignored) | An address | Bind address for `python -m app.main` only. |
| [`EERO_DASHBOARD_PORT`](#eero_dashboard_host-and-eero_dashboard_port) | `8000` | `8000` (ignored) | Integer | Port for `python -m app.main` only. |

## How values are parsed

- **Booleans are on only for the exact string `true`**, in any letter case. `true`, `TRUE`, and `True` turn a flag on. `1`, `yes`, `on`, and every other value leave it off, with no warning.
- **Integers must be integers.** A non-integer value for `EERO_DASHBOARD_COLLECTION_INTERVAL`, `EERO_DASHBOARD_SDK_GET_RETRIES`, or `EERO_DASHBOARD_PORT` stops the backend at startup with a Python traceback, and the container exits.
- **Values are read once.** Changing a variable has no effect until the backend restarts.

## Variable details

### `EERO_DASHBOARD_SESSION_SECRET`

Required. If it's unset or empty, the backend prints the following to standard error and exits with status 1:

```text
ERROR: EERO_DASHBOARD_SESSION_SECRET environment variable is required.
Generate a secure secret with: openssl rand -hex 32
```

If the value is shorter than 32 characters, or is one of `change-me-in-production`, `change-me-in-production-use-32-bytes`, `secret`, or `password` in any letter case, the backend logs `WARNING: Session secret appears weak.` and starts anyway.

The secret isn't used for anything after that check: eero-ui sets no cookie and signs or encrypts nothing with it. Changing it doesn't sign anyone out. Generate a value once with `openssl rand -hex 32` and keep it, so the startup check passes. The repository's `docker-compose.yml` refuses to start without it, and `start.sh` generates one and saves it to `./.env`.

:::caution
The session secret doesn't protect the dashboard. Anyone who can reach port 8000 controls the signed-in eero account. See [Security](/reference/security/).
:::

### `EERO_DASHBOARD_EXPERIMENTAL_WRITES`

Off by default. When it's `true`, the write routes that haven't been verified end to end against a live eero network accept requests. When it's off, those routes answer `403` with `"type": "experimental_disabled"`, and the dashboard shows their controls as **Disabled by operator**. `GET /api/health` reports the current value as `experimental_writes`. See [Write gates](/configuration/write-gates/).

### `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES`

Off by default. The four routes that change the account email address or phone number, and verify the change, need this flag **and** `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. With only the experimental flag on, they answer `403` with `"type": "account_identity_disabled"`. Setting this flag alone does nothing. See [Account](/guides/account/).

### `EERO_DASHBOARD_WAN_LIVE_USAGE`

Off by default. When it's `true`, the collector measures live WAN throughput for each network that isn't in bridge mode, and the **WAN throughput** card under **Diagnostics** shows it. It is independent of `EERO_DASHBOARD_EXPERIMENTAL_WRITES`.

It stays off by default because of its cost: once a minute per network, the collector asks the eero cloud to report live usage, which is one extra cloud write, and then waits about 12 seconds for the reading. See [Live WAN throughput](/guides/metrics-and-charts/#live-wan-throughput).

### `EERO_DASHBOARD_COLLECTION_INTERVAL`

Seconds between collection cycles. Values below `10` are raised to `10`. The container's startup banner prints the value as you set it, before that adjustment. The interval also sets the finest step for roaming queries.

The default of `60` is a reasonable floor for the eero cloud's rate limits. If the eero cloud rate-limits the collector and sends a `Retry-After` value, the next cycle waits for the longer of the interval and that value, up to one hour.

### `EERO_DASHBOARD_METRICS_RETENTION`

How long the embedded VictoriaMetrics keeps samples. Only `container-start.sh` reads it, not the Python backend, and it passes the value unchanged to VictoriaMetrics as `-retentionPeriod`. eero-ui doesn't validate it; use a value that VictoriaMetrics accepts, such as `30d` or `1y`. See the VictoriaMetrics [retention documentation](https://docs.victoriametrics.com/victoriametrics/single-server-victoriametrics/#retention).

It has no effect outside the Docker image, or on an external VictoriaMetrics instance.

### `EERO_DASHBOARD_VICTORIA_METRICS_URL`

The base URL of the VictoriaMetrics instance that eero-ui uses for **both** the collector's writes and the chart reads. Point it at another instance to keep the history somewhere else. The embedded VictoriaMetrics still starts inside the container on `127.0.0.1:8428`; it stays idle.

If nothing answers at this URL, chart requests return `503` with `Metrics service unavailable`.

### `EERO_DASHBOARD_COOKIE_FILE`

The path of the credential file that eero-api reads and writes. The name is historical: it holds the eero session, not a browser cookie. eero-ui creates the parent directory if it doesn't exist. The same directory also holds `preferred-network.json`, the selected network. In the image, the file is on the `/data` volume, so the session survives container restarts. See [Authentication and sessions](/configuration/authentication/#what-the-server-stores).

### `EERO_DASHBOARD_SDK_GET_RETRIES`

How many times eero-api retries a failed read (`GET`) against the eero cloud. Values are clamped to `0`–`3`.

### `EERO_DASHBOARD_SDK_LEGACY_COOKIE`

When it's `true`, eero-api also sends the eero session to the **eero cloud** in the legacy cookie form. It has nothing to do with browsers or the dashboard. Leave it off unless you're troubleshooting the eero cloud connection.

### `EERO_DASHBOARD_DEBUG`

When it's `true`:

- The backend logs at `DEBUG` level instead of `INFO`.
- The interactive API docs are served at `/api/docs` (Swagger UI) and `/api/redoc`. The OpenAPI schema at `/openapi.json` is served in every mode.
- CORS is enabled for `http://localhost:5173` and `http://localhost:3000`, with credentials, for local development servers. These origins can't be changed.
- `python -m app.main` starts with auto-reload.

Don't leave debug mode on in production.

### `EERO_DASHBOARD_HOST` and `EERO_DASHBOARD_PORT`

These set the bind address and port only when you start the backend with `python -m app.main`. They have no effect in the Docker image, which always starts uvicorn on `0.0.0.0:8000`, and none when you run `uvicorn` yourself; pass `--host` and `--port` to uvicorn instead.

To serve the container on another port, remap it in Docker, for example `-p 8080:8000`, or `-p 127.0.0.1:8000:8000` for loopback only.

## What you can't configure

- **CORS origins**: fixed to `http://localhost:5173` and `http://localhost:3000`, and only active in debug mode.
- **Rate limits**: fixed per route in the code, for example `5/minute` for sign-in. See the [REST API overview](/reference/api/overview/).
- **The VictoriaMetrics listen address** in the image: always `127.0.0.1:8428`.
- **The uvicorn command** in the image: one worker on `0.0.0.0:8000`, with no extra options.
- **Session lifetime**: eero-ui has no session timeout of its own. The session lasts until you sign out or the eero cloud rejects it.

`container-start.sh` also reads five variables without the `EERO_DASHBOARD_` prefix: `VM_BIN`, `UVICORN_CMD`, `VM_HEALTH_URL`, `VM_HEALTH_TIMEOUT` (default `30` seconds), and `CHILD_STOP_TIMEOUT` (default `10` seconds). They exist so the supervisor can be test-run outside a real container with stand-in processes. They aren't a supported way to configure a deployment; setting `UVICORN_CMD`, for example, replaces the whole backend command.

The backend's settings model also has fields named `session_max_age`, `rate_limit_requests`, and `rate_limit_window`. No environment variable sets them, and nothing uses them.

## Removed in 6.0

Setting either of these has no effect since 6.0:

- `EERO_EXPORTER_SESSION_PATH`: the exporter is no longer part of the image.
- `EERO_DASHBOARD_METRICS_ENDPOINT_ENABLED`: the `/metrics` endpoint was removed.

Remove them from your configuration. See [Upgrading to 6.0](/project/upgrading-to-6/).

## Examples

With `docker run`:

```bash
docker run -d --name eero-ui \
  -p 127.0.0.1:8000:8000 \
  -v eero-data:/data \
  -e EERO_DASHBOARD_SESSION_SECRET="$(openssl rand -hex 32)" \
  -e EERO_DASHBOARD_COLLECTION_INTERVAL=120 \
  -e EERO_DASHBOARD_METRICS_RETENTION=90d \
  -e EERO_DASHBOARD_WAN_LIVE_USAGE=true \
  ghcr.io/fulviofreitas/eero-ui:latest
```

With Docker Compose, in the service's `environment` block:

```yaml title="compose.yaml"
services:
  eero-ui:
    image: ghcr.io/fulviofreitas/eero-ui:latest
    ports:
      - "127.0.0.1:8000:8000"
    volumes:
      - eero-data:/data
    environment:
      EERO_DASHBOARD_SESSION_SECRET: "${EERO_DASHBOARD_SESSION_SECRET:?Session secret required}"
      EERO_DASHBOARD_COLLECTION_INTERVAL: "120"
      EERO_DASHBOARD_METRICS_RETENTION: "90d"
      EERO_DASHBOARD_EXPERIMENTAL_WRITES: "true"
    restart: unless-stopped

volumes:
  eero-data:
```

Quote boolean and numeric values in YAML, so Compose passes them as strings.
