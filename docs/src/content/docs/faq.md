---
title: FAQ
description: Get short answers to common questions about eero-ui, such as whether it's official, whether it needs the Prometheus exporter, why there's no per-user login, why a control is disabled or the network restarted, where data is stored, and how to change the port, update, or script the API.
---

## General

### Is eero-ui an official Eero product?

No. eero-ui is an unofficial, self-hosted project. It isn't affiliated with or endorsed by Eero. It talks to the eero cloud through [eero-api](https://eero-api-docs.pages.dev/), an unofficial Python SDK.

### Does eero-ui need the Prometheus exporter?

No. Since 6.0, eero-ui collects its own metrics and stores them in the VictoriaMetrics instance inside its container; every chart works without anything else. The [eero-prometheus-exporter](https://github.com/fulviofreitas/eero-prometheus-exporter) is a separate, optional project for your own Prometheus, with its own sign-in. See [The optional exporter](/reference/metrics/#the-optional-exporter).

### Which eero accounts work?

An account that owns or administers the network, and that can receive a one-time code by email or text message. eero-ui signs in with the same one-time-code login as the eero app.

### Does it work with an eero account that signs in with Amazon?

eero-ui signs in only with the email address or phone number of the eero account. The project doesn't document a way to sign in with an Amazon login. See the eero-api [Authentication](https://eero-api-docs.pages.dev/configuration/authentication/#accounts-that-sign-in-with-amazon) page for accounts that sign in with Amazon.

## Access and security

### Can several people use one eero-ui?

Yes, but they all act as the same eero account. eero-ui has one server-side eero session that every browser shares: signing in from one browser signs in every browser, and signing out from any browser signs everyone out. Selecting a network also changes the server's preferred network for every client that doesn't pass a network ID.

### Why is there no per-user login?

eero-ui has no user accounts of its own. It holds one eero session on the server and sets no cookie, so it can't tell users apart. Anyone who can reach port 8000 controls the signed-in eero account, and can even sign the server out or in to another account. Control access in front of eero-ui instead: an authenticating reverse proxy, a VPN, or a trusted network. See [Security](/reference/security/) and [Reverse proxy and TLS](/configuration/reverse-proxy/).

### Does EERO_DASHBOARD_SESSION_SECRET protect the dashboard?

No. The backend refuses to start without it, but uses it for nothing else: it signs no cookie and encrypts nothing. Generate it once with `openssl rand -hex 32` so the startup check passes. See [Environment variables](/configuration/environment-variables/#eero_dashboard_session_secret).

### Can I expose eero-ui to the internet?

Not without authentication in front of it. A dashboard reachable from the internet without authentication gives anyone full control of your eero account. See [Reverse proxy and TLS](/configuration/reverse-proxy/).

## Using the dashboard

### Why is a control disabled with "Disabled by operator"?

The write behind it isn't verified end to end against a live eero network, so it stays off until the operator sets `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true`. Changing the account email address or phone number also needs `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true`. See [Write gates](/configuration/write-gates/).

### Why did my network restart after I changed a setting?

Some settings restart every eero on the network when you change them. DNS and DHCP changes are confirmed to do so, and other settings-class changes are treated the same way. Each such control is marked **Restarts network** and asks for confirmation first. The restart starts a few minutes after the request succeeds, and every device loses its connection meanwhile. See [Network settings](/guides/network-settings/).

### Why are my charts empty?

The most common causes are a new installation with no history yet, a server that is signed out (the collector then records nothing about your networks), and VictoriaMetrics not running, which returns `Metrics service unavailable`. `GET /api/metrics/health` tells you which. See [Charts are empty](/troubleshooting/#charts-are-empty).

### Why does the dashboard say "eero rate limit hit" when I didn't hit an eero limit?

The dashboard shows that message for every `429`, including eero-ui's own limits, such as 2 settings writes per minute. A `429` body with an `error` field comes from eero-ui; one with a `detail` field comes from the eero cloud. See [Error types](/reference/errors/#429-too-many-requests).

## Running eero-ui

### Where is my data stored?

In the `/data` volume inside the container:

- `/data/session/session.json`: the credential file with your eero session, written by eero-api.
- `/data/session/preferred-network.json`: the selected network.
- `/data/victoria-metrics/`: the metrics history, kept for `EERO_DASHBOARD_METRICS_RETENTION` (default `1y`).

Back up the volume like a password. See [Back up the data volume](/installation/#back-up-the-data-volume).

### How do I change the port?

Remap it on the Docker side, for example `-p 8080:8000`, or `-p 127.0.0.1:8080:8000` for loopback only. The app always listens on port 8000 inside the container; `EERO_DASHBOARD_HOST` and `EERO_DASHBOARD_PORT` have no effect in the image. See [Environment variables](/configuration/environment-variables/#eero_dashboard_host-and-eero_dashboard_port).

### How do I update eero-ui?

Pull the new image and recreate the container against the same volume; you stay signed in and the history stays continuous. With the repository's Compose file, run `git pull` and `docker compose up -d --build`. See [Update eero-ui](/installation/#update-eero-ui). Upgrading from 5.x? Read [Upgrading to 6.0](/project/upgrading-to-6/) first.

### Which version am I running?

The sidebar footer shows the eero-ui and eero-api versions. From the command line, inspect the container with `docker inspect --format '{{.Config.Image}} {{.Image}}' eero-ui`. `GET /api/health` reports the eero-api version as `eero_client_version`, but its `version` field is always `1.0.0` and doesn't identify the release.

### Can I run several backend workers?

No. Run one uvicorn worker, as the image does. Each worker would build its own eero client and metrics collector, multiplying eero cloud calls and samples, and the rate limits and the speed test and firmware update guards are held in memory per process.

## The REST API

### How do I use the API from a script?

Call the same REST API that the dashboard uses, under `/api`. There is no API token: requests act as the account the server is signed in to. Every `POST`, `PUT`, `PATCH`, and `DELETE` needs the header `X-Requested-With: eero-ui`, or it fails with `403` `csrf`.

```bash
# Read
curl http://localhost:8000/api/networks

# Write
curl -X PUT 'http://localhost:8000/api/networks/YOUR-NETWORK-ID/guest-network?enabled=true' \
  -H 'X-Requested-With: eero-ui'
```

Read the current value before a settings write, write only when it differs, and never retry a write automatically: DNS and DHCP writes restart every eero. See the [REST API overview](/reference/api/overview/).

### Where are the API docs?

The [REST API reference](/reference/api/overview/) on this site documents every endpoint. The running server also serves its OpenAPI description at `/openapi.json` in every mode, and interactive docs at `/api/docs` and `/api/redoc` when `EERO_DASHBOARD_DEBUG=true`.

### Can an AI assistant use these docs?

Yes. This site publishes plain-text versions for AI agents, such as `/llms-full.txt`. See [Use with AI agents](/project/ai-agents/).
