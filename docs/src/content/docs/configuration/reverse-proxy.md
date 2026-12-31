---
title: Reverse proxy and TLS
description: Put eero-ui behind a reverse proxy that adds authentication and TLS, keep the dashboard and API on one origin so the CSRF header check works, and understand how rate limits behave behind a proxy.
---

eero-ui has no login of its own and serves plain HTTP. If anyone other than you can reach the machine it runs on, put a reverse proxy in front of it that adds authentication and TLS. This page covers what eero-ui expects from such a proxy. The repository ships no proxy configuration.

## What eero-ui serves

- One HTTP listener on port 8000 inside the container. It serves the dashboard at `/` and the REST API under `/api`, from the same origin.
- No TLS. The backend never terminates HTTPS itself.
- No authentication. Whoever reaches port 8000 acts as the signed-in eero account. See [Authentication and sessions](/configuration/authentication/#no-per-browser-session).

VictoriaMetrics listens on `127.0.0.1:8428` inside the container and is never published, so the proxy only needs to reach port 8000.

## What the proxy needs to do

### Authenticate every request

Require authentication at the proxy for every path, including `/api/*`, `/openapi.json`, and the static files. eero-ui itself can't tell users apart, so the proxy is the only place where access control happens. Use whatever your proxy supports, such as single sign-on, client certificates, or basic authentication over TLS, or keep the dashboard reachable only over a VPN.

### Terminate TLS

Serve the dashboard over HTTPS at the proxy, for example at `https://eero-ui.example.com`, and forward to eero-ui over plain HTTP on a private network or loopback.

### Keep one origin

Forward every path to the same eero-ui instance under the same host name, and don't move the API to a different host or port. The dashboard calls the API with relative `/api/...` URLs, and the backend rejects every `POST`, `PUT`, `PATCH`, and `DELETE` under `/api/` that lacks the `X-Requested-With: eero-ui` header, with `403` and `"type": "csrf"`. Browsers don't attach that custom header to cross-origin requests without a CORS approval, which eero-ui grants only in debug mode for local development servers. Keeping the dashboard and the API on one origin is what makes writes work.

Make sure the proxy passes the `X-Requested-With` request header through unchanged. The dashboard uses root-relative paths, such as `/api/...`, `/devices`, and `/_app/...`, so serve it at the root of its own host name rather than under a sub-path such as `/eero/`.

### Don't publish port 8000 directly

Bind the container to loopback or a private network so that clients can't go around the proxy:

```bash
docker run -d --name eero-ui \
  -p 127.0.0.1:8000:8000 \
  -v eero-data:/data \
  -e EERO_DASHBOARD_SESSION_SECRET="$(openssl rand -hex 32)" \
  ghcr.io/fulviofreitas/eero-ui:latest
```

If the proxy runs in another container, put both on the same Docker network and don't publish port 8000 at all.

## Rate limits behind a proxy

eero-ui's own rate limits, such as `5/minute` for sign-in and `2/minute` for settings writes, count requests per client address. The address is the one that uvicorn reports for the connection.

The Docker image starts uvicorn with no forwarded-header options. By uvicorn's [documented defaults](https://uvicorn.dev/settings/), it trusts `X-Forwarded-For` only from `127.0.0.1` inside the container. A proxy that connects from any other address, such as another container, another host, or a proxy on the Docker host that reaches the published port, is therefore the client for every request, and **all users behind the proxy share one rate-limit counter**. One person running several speed tests can use up the limit for everyone. eero-ui doesn't configure or test uvicorn's forwarded-header handling.

Counters live in memory and reset when the container restarts.

## General guidance

Any reverse proxy that forwards all paths on a host name to `http://127.0.0.1:8000`, or to the container on a private Docker network, works with eero-ui. Beyond that, configure it the way your proxy's documentation recommends:

- Forward the request unchanged, including its method, path, query string, body, and headers.
- Allow request timeouts long enough for slow eero cloud responses, which most `/api` requests wait on.
- Don't cache responses under `/api/`.

:::danger[Don't expose eero-ui to the internet without authentication]
A dashboard reachable from the internet without authentication in front of it gives anyone full control of your eero account: they can restart every eero, block devices, read device names and addresses, or sign the server in to their own account.
:::

## Related pages

- [Security](/reference/security/): the threat model and the protections that exist.
- [Installation](/installation/): ports, volumes, and binding to loopback.
- [Environment variables](/configuration/environment-variables/): why `EERO_DASHBOARD_HOST` and `EERO_DASHBOARD_PORT` don't change the container's listener.
