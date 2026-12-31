---
title: Installation
description: Install eero-ui with docker run, Docker Compose, the start.sh script, or a manual Python and Node.js setup; learn the volume layout, ports, and image tags; and update or back up a running deployment.
---

Run eero-ui as a Docker container, which is the supported way to run it, or set it up by hand for development.

## Requirements

- **An eero account** that owns or administers the network. Its email address or phone number must be able to receive a one-time code.
- **For Docker:** Docker Engine with permission to run containers, and `openssl` (or any other way to generate a random string) for the required secret.
- **For a manual setup:** Python 3.12 or later, Node.js 22 or 24, and npm. CI runs Python 3.12 and Node.js 22; the image builds the frontend with Node.js 24 and runs the backend on Python 3.14.

:::caution[Plan access before you start]
Anyone who can reach port 8000 controls the signed-in eero account; eero-ui has no login of its own. Run it on a trusted network, or bind the port to loopback and put an authenticating reverse proxy in front of it. See [Security](/reference/security/).
:::

## Run with Docker

1. Generate a value for the required `EERO_DASHBOARD_SESSION_SECRET` variable:

   ```bash
   export EERO_DASHBOARD_SESSION_SECRET="$(openssl rand -hex 32)"
   ```

   The backend refuses to start without this variable. It isn't used to sign or encrypt anything; it is a startup requirement only. See [Environment variables](/configuration/environment-variables/#eero_dashboard_session_secret).

2. Start the container:

   ```bash
   docker run -d \
     --name eero-ui \
     --restart unless-stopped \
     -p 8000:8000 \
     -v eero-data:/data \
     -e EERO_DASHBOARD_SESSION_SECRET \
     ghcr.io/fulviofreitas/eero-ui:latest
   ```

   - `-p 8000:8000` publishes the dashboard. To reach it only from the Docker host, use `-p 127.0.0.1:8000:8000`. To use another host port, change only the left side, for example `-p 8080:8000`. The app always listens on port 8000 inside the container.
   - `-v eero-data:/data` keeps the eero session and the metrics history across restarts and image updates.

3. Check that the backend is up:

   ```bash
   curl -fsS http://localhost:8000/api/health
   ```

   A healthy container answers with `"status": "healthy"`.

4. Open `http://localhost:8000` and sign in. See [Quick start](/getting-started/quick-start/).

The image defines no Docker health check. To get one with `docker run`, add the same check that the Compose file uses:

```bash
--health-cmd "curl -f http://localhost:8000/api/health" \
--health-interval 30s --health-timeout 10s --health-retries 3 --health-start-period 10s
```

## Run with Docker Compose

The repository's `docker-compose.yml` builds the image from your checkout (`build: .`); it doesn't pull the published image.

1. Clone the repository:

   ```bash
   git clone https://github.com/fulviofreitas/eero-ui.git
   cd eero-ui
   ```

2. Provide the secret. Compose reads it from your shell or from a `.env` file next to `docker-compose.yml`, and refuses to start without it:

   ```bash
   echo "EERO_DASHBOARD_SESSION_SECRET=$(openssl rand -hex 32)" >> .env
   ```

3. Build and start the service:

   ```bash
   docker compose up -d --build
   ```

The Compose service adds what `docker run` doesn't have by default:

- A named volume `eero-data` mounted at `/data`.
- `restart: unless-stopped`.
- A health check: `curl -f http://localhost:8000/api/health` every 30 seconds, with a 10-second timeout, 3 retries, and a 10-second start period.
- Pass-through of `EERO_DASHBOARD_COLLECTION_INTERVAL` (default `60`) and `EERO_DASHBOARD_METRICS_RETENTION` (default `1y`) from your shell or `.env`.

To follow the logs or stop the service, run `docker compose logs -f` or `docker compose down`. `docker compose down` keeps the `eero-data` volume; `docker compose down -v` deletes it, including your session and metrics history.

### Use the published image with Compose

If you'd rather pull the published image than build it, write your own Compose file with `image:` instead of `build:`:

```yaml title="compose.yaml"
services:
  eero-ui:
    image: ghcr.io/fulviofreitas/eero-ui:latest
    container_name: eero-ui
    ports:
      - "8000:8000"
    volumes:
      - eero-data:/data
    environment:
      EERO_DASHBOARD_SESSION_SECRET: "${EERO_DASHBOARD_SESSION_SECRET:?Session secret required}"
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 10s

volumes:
  eero-data:
```

## Run with start.sh

`start.sh`, in the repository root, wraps Docker Compose for a local checkout:

```bash
./start.sh
```

The script does the following:

1. If `EERO_DASHBOARD_SESSION_SECRET` isn't set in your shell, it loads it from `./.env`. If `./.env` doesn't contain it, the script generates one with `openssl rand -hex 32` and appends `EERO_DASHBOARD_SESSION_SECRET=...` to `./.env`, so later runs reuse it.
2. Runs `docker compose up -d`.
3. Polls `http://localhost:8000/api/health` for up to 30 seconds and prints the URL when the backend answers.

`./start.sh --rebuild` (or `-r`) first runs `docker compose down` and `docker compose build --no-cache`, then starts the service. A rebuild doesn't fetch newer dependencies: the image installs the exact Python versions pinned in `backend/uv.lock` and runs `npm ci` against `frontend/package-lock.json`. To update, pull a newer checkout first, then rebuild.

The health poll always uses `localhost:8000`, so it times out if you changed the published port. The service still starts.

## Set up without Docker

Use a manual setup for development, or if you can't run containers.

### Install the backend

From the repository root, install the backend with [uv](https://docs.astral.sh/uv/), the same way CI does. uv installs the locked versions from `backend/uv.lock` into `backend/.venv`:

```bash
cd backend
uv sync --extra dev
```

`--extra dev` adds the test tools; leave it out if you only want to run the app.

As a fallback, pip works but resolves unpinned versions, so you can get different dependency versions than the ones the tests ran against:

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -e ".[dev]"
```

### Install the frontend

```bash
cd frontend
npm ci
```

### Run the development servers

1. In one terminal, start the backend on port 8000 with debug mode on:

   ```bash
   cd backend
   EERO_DASHBOARD_SESSION_SECRET="$(openssl rand -hex 32)" \
   EERO_DASHBOARD_DEBUG=true \
   uv run uvicorn app.main:app --reload --port 8000
   ```

   Debug mode turns on CORS for `http://localhost:5173` and `http://localhost:3000`, serves the interactive API docs at `/api/docs` and `/api/redoc`, and logs at `DEBUG` level. Outside Docker the credential file defaults to `~/.eero-dashboard/session.json`.

2. In a second terminal, start the Vite development server:

   ```bash
   cd frontend
   npm run dev
   ```

3. Open `http://localhost:5173`.

Charts stay empty unless VictoriaMetrics is running; see the next section. For tests, linting, and conventions, see [Development](/project/development/).

### Run in production without Docker

1. Build the frontend. The backend serves `frontend/build` when that directory exists:

   ```bash
   cd frontend
   npm ci
   npm run build
   ```

2. Start VictoriaMetrics yourself, and point eero-ui at it with `EERO_DASHBOARD_VICTORIA_METRICS_URL` (default `http://127.0.0.1:8428`). Without a VictoriaMetrics instance, every chart request returns `503` with `Metrics service unavailable`, and the collector's writes fail.

3. Start the backend with exactly one worker:

   ```bash
   cd backend
   EERO_DASHBOARD_SESSION_SECRET="..." \
   uv run uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```

:::danger[Run one uvicorn worker]
Don't add `--workers`. Each worker process builds its own eero client and its own metrics collector, so samples and eero cloud calls multiply by the worker count. Rate-limit counters, the speed-test guard, and the firmware-update cooldown are held in memory per process, so they stop working as intended across workers.
:::

## Volumes, paths, and ports

| Path in the container | Contents |
|---|---|
| `/data` | The volume mount point. Mount one volume here to keep everything below. |
| `/data/session/session.json` | The credential file, written by eero-api. Set by `EERO_DASHBOARD_COOKIE_FILE`. |
| `/data/session/preferred-network.json` | The network the dashboard last selected. |
| `/data/victoria-metrics` | The VictoriaMetrics time-series data. |

| Port | Where | Published |
|---|---|---|
| `8000` | FastAPI: the dashboard and `/api` | Yes. This is the only port the image exposes. |
| `127.0.0.1:8428` | VictoriaMetrics, inside the container | No. It listens on loopback only. |

`EERO_DASHBOARD_HOST` and `EERO_DASHBOARD_PORT` don't change the address or port in the Docker image. Remap the port on the Docker side with `-p HOST_PORT:8000`. See [Environment variables](/configuration/environment-variables/).

## Image tags and platforms

The image is published to the GitHub Container Registry as `ghcr.io/fulviofreitas/eero-ui`, and these docs use the `latest` tag. A new image is built and pushed each time the Release workflow succeeds on `master`, unless only documentation changed since the last release tag. For the other tags that are available, see the [package page](https://ghcr.io/fulviofreitas/eero-ui). The Dockerfile supports `linux/amd64` and `linux/arm64`; it downloads the matching VictoriaMetrics binary for each.

To find out which build you run, check the sidebar footer in the dashboard, which shows the eero-ui and eero-api versions, or inspect the container:

```bash
docker inspect --format '{{.Config.Image}} {{.Image}}' eero-ui
```

`GET /api/health` returns a fixed `version` of `1.0.0`; it doesn't identify the release.

## Update eero-ui

Back up the volume first if the release notes mention breaking changes; see [Back up the data volume](#back-up-the-data-volume).

**With `docker run`:**

1. Pull the new image:

   ```bash
   docker pull ghcr.io/fulviofreitas/eero-ui:latest
   ```

2. Remove the old container. The `eero-data` volume stays:

   ```bash
   docker stop eero-ui && docker rm eero-ui
   ```

3. Start a new container with the same `docker run` command and the same volume.

**With Docker Compose from a clone:**

```bash
git pull
docker compose up -d --build
```

**With your own Compose file and the published image:**

```bash
docker compose pull
docker compose up -d
```

The eero session and the metrics history live on the volume, so you stay signed in and the charts stay continuous. To roll back, start the previous image against the same volume, or restore the backup.

## Back up the data volume

The `eero-data` volume holds the credential file, the preferred-network file, and the metrics history.

1. Find the volume name. With `docker run`, it is `eero-data`. With Docker Compose, the name has the project prefix, for example `eero-ui_eero-data` for a checkout in a directory named `eero-ui`:

   ```bash
   docker volume ls
   ```

2. Stop the container, so that VictoriaMetrics isn't writing while you copy its files:

   ```bash
   docker stop eero-ui
   ```

3. Archive the session and the metrics data into the current directory. Replace `eero-data` with your volume name:

   ```bash
   docker run --rm -v eero-data:/data -v "$PWD":/backup alpine \
     sh -c 'tar czf /backup/eero-session-$(date +%F).tgz -C /data session'
   docker run --rm -v eero-data:/data -v "$PWD":/backup alpine \
     sh -c 'tar czf /backup/eero-victoria-metrics-$(date +%F).tgz -C /data victoria-metrics'
   ```

4. Start the container again:

   ```bash
   docker start eero-ui
   ```

The session archive contains a live eero credential. Store it like a password.

To restore, stop the container and extract the archives back into the volume, for example `tar xzf /backup/eero-session-YYYY-MM-DD.tgz -C /data` in the same kind of `alpine` helper container.

## Next steps

- [Quick start](/getting-started/quick-start/): sign in and tour the dashboard.
- [Environment variables](/configuration/environment-variables/): change the collection interval, retention, and write gates.
- [Reverse proxy and TLS](/configuration/reverse-proxy/): put authentication and TLS in front of the dashboard.
