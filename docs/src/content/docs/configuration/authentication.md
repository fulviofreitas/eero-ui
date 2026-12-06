---
title: Authentication and sessions
description: Understand how eero-ui signs in to the eero cloud with a one-time code, what the server stores and where, why there is no per-browser session, how expired sessions and sign-out work, and what the required session secret does and doesn't do.
---

eero-ui signs in to the eero cloud with the same one-time-code login as the eero app. The server keeps the resulting eero session; browsers keep nothing. This page explains the sign-in flow, what the server stores, and the consequences of that design.

## Sign-in flow

1. On the **Sign in** page, you enter the email address or phone number of your eero account in **E-mail or phone** and click **Send code**. The dashboard sends `POST /api/auth/login` with that identifier, and eero sends a one-time code.
2. On the **Enter your code** page, you enter the code in **Verification code** and click **Verify and sign in**. The dashboard sends `POST /api/auth/verify`, and eero-api exchanges the code for an eero session.
3. eero-api saves the session in the credential file, and the dashboard opens.

Both requests are rate-limited to `5/minute` per client address, each with its own counter. Over the limit, the backend answers `429`.

| Response | Meaning |
|---|---|
| `Verification code sent. Check your email or phone.` | Step 1 succeeded. |
| `Login successful!` | Step 2 succeeded and the session was saved. |
| `Invalid verification code. Please try again.` (`401`) | eero rejected the code. The dashboard shows **Code not accepted** under the field. |
| `Network error. Please check your connection.` (`503`) | The backend couldn't reach the eero cloud. |

For the request and response shapes, see the [Auth API reference](/reference/api/auth/).

### Accounts that sign in with Amazon

eero-ui signs in with the email address or phone number of the eero account only, through the one-time-code flow above. The project doesn't document a way to sign in with an Amazon login. If your eero account uses Amazon to sign in, see the eero-api [Authentication](https://eero-api-docs.pages.dev/configuration/authentication/) page.

## What the server stores

| File | Written by | Contents |
|---|---|---|
| The credential file: `/data/session/session.json` in Docker, `~/.eero-dashboard/session.json` otherwise | eero-api | The eero session. Set the path with `EERO_DASHBOARD_COOKIE_FILE`. |
| `preferred-network.json`, in the same directory | eero-ui | `{"network_id": "..."}`, the network the dashboard last selected. Written with mode `0600`. |

- eero-ui creates the credential file's directory if it doesn't exist, and passes the path to eero-api. eero-api owns the file format and permissions; see the eero-api [Session persistence](https://eero-api-docs.pages.dev/configuration/session-persistence/) page.
- eero-ui always tells eero-api to store the session in the file, never in an OS keyring, so the session lives on the volume in a container.
- eero-api caches reads from the eero cloud for 60 seconds. The dashboard and the metrics collector share that cache.
- The dashboard sends `POST /api/networks/{network_id}/set-preferred` whenever you select a network, and again each time it loads the network list. The server persists the choice to `preferred-network.json` and reloads it on restart. Routes that take no network ID, such as the device and eero lists, use that network.
- At startup, eero-ui deletes a leftover `exporter-session.json` from the same directory, if a 5.x volume still has one, and logs `Removed legacy exporter session file`.

Both files contain account data. Back them up like a password; see [Back up the data volume](/installation/#back-up-the-data-volume).

## No per-browser session

eero-ui sets no cookie and has no dashboard login. The backend runs one eero client per process, backed by the credential file, and every request uses it. A protected route checks only that the server holds an eero session; it doesn't check who is asking.

:::danger[Whoever can reach port 8000 is signed in as your eero account]
When the server holds a session, every browser, script, or device that can reach port 8000 can read your networks and devices, block devices, and change settings that restart every eero. Sign-in, verification, and sign-out need no session either, so anyone who can reach the dashboard can sign the server out or sign it in to a different eero account. Keep eero-ui on a trusted network or behind an authenticating reverse proxy. See [Security](/reference/security/) and [Reverse proxy and TLS](/configuration/reverse-proxy/).
:::

What this means in practice:

- Signing in from one browser signs in every browser.
- Signing out from one browser signs out every browser, and stops the metrics collector from reading the eero cloud.
- Selecting a network in one browser changes the server's preferred network for every client that doesn't pass a network ID.
- The browser holds no credential. Requests carry only the `X-Requested-With: eero-ui` header, which the backend requires on every write to block cross-site requests; it isn't authentication. See the [REST API overview](/reference/api/overview/).

## Session expiry

eero-ui doesn't expire sessions on its own. The session lasts until you sign out or the eero cloud rejects it.

When the eero cloud rejects the stored session during any request, the backend does the following:

1. Clears the stored session, so later requests also see that the server is signed out.
2. Answers the request with `401` and this body:

   ```json
   {"detail": "Session expired. Please log in again.", "reason": "expired"}
   ```

3. The dashboard returns to the **Sign in** page, which shows **Your eero session expired. Sign in again.**

Sign in again; nothing else needs resetting. `GET /api/auth/status` reports `authenticated: false` with `reason: "expired"` in the same situation, and `reason: "none"` when there was no session at all, such as on a fresh volume or after sign-out.

The metrics collector uses the same eero client. While the server is signed out, it records `eero_up 0` and nothing about your networks, so the charts show a gap until you sign in again.

## Session not saved

If eero-api can't write the credential file, sign-in still succeeds, but the session lasts only until the backend restarts. The verification response then carries `"session_persisted": false` with the message `Login successful, but the session could not be saved and will not survive a restart.`, the dashboard shows that message as a warning, and the server log asks you to check that the credential file directory is writable.

To fix it, make sure the volume is mounted at `/data` and that the container can write to `/data/session`, or that the directory in `EERO_DASHBOARD_COOKIE_FILE` is writable. Then sign in again.

## Sign out

Choose **Sign out** in the user menu at the right of the top bar. The dashboard sends `POST /api/auth/logout`, and the server does the following:

- Deletes `preferred-network.json`.
- Resets the selected network in memory.
- Calls eero-api's `logout()`, which ends the session on the eero cloud and deletes it from the credential file.

If the eero sign-out fails, the server still answers `{"success": true, "message": "Logged out locally."}`. The dashboard also clears its cached devices, networks, and search history in that browser.

## The session secret

`EERO_DASHBOARD_SESSION_SECRET` is required: the backend exits at startup without it and warns if it is shorter than 32 characters or a known weak value. It isn't used for anything else. It signs no cookie, encrypts nothing, and has no effect on the eero session. Changing it signs no one out.

Set it once, for example with `openssl rand -hex 32`, so the startup check passes. For the exact messages, see [Environment variables](/configuration/environment-variables/#eero_dashboard_session_secret).

## Related pages

- [Write gates](/configuration/write-gates/): limit which writes the signed-in session can make.
- [Account](/guides/account/): the account page, and why email and phone changes are gated twice.
- [Auth API reference](/reference/api/auth/): the four authentication routes.
