---
title: Roadmap
description: See which eero-ui writes are verified and always available, which stay behind the experimental and account identity write gates, what's planned next, what shipped in 6.0 and 7.0, and the known issues and limitations.
---

This page tracks how far each eero-ui write has been verified, what is planned, and the known limitations. For how to turn gated writes on, see [Write gates](/configuration/write-gates/).

## Write verification status

"Verified" means that the write was issued against a live network and the result was read back from the eero cloud and compared, not merely that the API returned `200`. Verified writes are always available. The rest stay behind `EERO_DASHBOARD_EXPERIMENTAL_WRITES`, and the account email and phone changes also behind `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES`.

Verified doesn't mean harmless: the DNS write is verified and restarts every eero.

### Verified, always available

| Area | Writes |
|---|---|
| Networks | Run a speed test (returns `202`; read the result from the history); select the preferred network; guest network on or off (turning it off disconnects guests); set or clear the guest password; DNS servers and caching (restarts every eero); SQM; create, update, and delete power-saving schedules |
| Devices | Block, unblock, rename, set the device type |
| Eeros | Reboot one eero (that eero only); status light on or off; status light brightness |
| Profiles | Create and delete profiles; create, update, delete, and clear all schedules; add a bedtime schedule |
| Auth | Sign in, verify, sign out |
| Metrics | The live usage request behind live WAN throughput, opt-in with `EERO_DASHBOARD_WAN_LIVE_USAGE` for its cost, not its safety |

Notes on recently verified writes:

- **SQM** was verified with eero-api 8.4.3, which fixed a form that silently did nothing. No restart was observed on the network it was tested on, which isn't a guarantee, so eero-ui still marks SQM **Restarts network**, confirms it first, and takes the settings lock. It is rate-limited with the other settings writes.
- **Profile schedules** were verified with eero-api 8.4.4 (create, delete, clear all, bedtime) and 8.5.3 (update). An update is still a read, merge, and write inside eero-api, so a concurrent edit of the same schedule can be overwritten.
- **Profile create and delete** were verified with eero-api 8.5.3.
- **Power-saving schedules** were verified with eero-api 8.5.3. The eero API accepts only capitalized full day names, such as `Monday`. eero-ui accepts full day names in any letter case, plus `mon` through `sun`, and sends and returns capitalized full names. The power-saving on/off switch stays gated.
- **DNS** predates the write gates and isn't behind them. It was observed to restart every eero.

### Gated: not verified

Every write in this group follows the same pattern in the dashboard: the control is marked **Not verified**, the page updates only after the eero cloud accepts the change, the confirmation says the write isn't verified end to end, and nothing retries it.

| Area | Writes |
|---|---|
| Profiles | Rename; pause and resume; assign devices; blocked applications; content categories (needs eero Plus, and `409` `dns_policies_disabled` when the network's DNS policies are off) |
| Eeros | Rename (location); node actions, where `POWER_CYCLE_ALL_PORTS_AND_REBOOT` reboots the eero; port actions |
| Notifications | Change settings; mark read |
| Network services | Dynamic DNS; backup internet on or off; Thread on or off, update, and regenerate credentials |
| Backup access points | Add, update, delete, reorder, discover, check connectivity |
| LAN | Port forwards and DHCP reservations: create, update, delete |
| Content filter | Allow or block a domain, network-wide and per profile |
| Members | Create, update, and delete invites; promote a member; remove an admin; cancel pending admin invites |
| Account | Name; marketing email consent |

### Gated: settings-class

eero-ui treats these as restarting every eero on the network, following the DNS pattern: a check that skips the write when nothing changes, where a current value can be read; the **Restarts network** tag; a confirmation dialog; the per-network settings lock; and no polling afterwards. None of them has been verified yet, so the restart is assumed except where noted.

| Setting | Route | Skips unchanged writes? |
|---|---|---|
| Network name | `PUT /api/networks/{network_id}/name` | Assumed to restart; the rename dialog says so inline |
| DHCP mode and range | `PUT /api/networks/{network_id}/dhcp` | Yes. Confirmed to restart every eero, with an outage of about eight minutes, per the eero-api [network settings guide](https://eero-api-docs.pages.dev/guides/network-settings/) |
| Connection mode | `PUT /api/networks/{network_id}/connection-mode` | Yes |
| NAT port randomization | `PUT /api/networks/{network_id}/nat-port-randomization` | Best effort |
| WPA3 per band | `PUT /api/networks/{network_id}/wpa3` | Yes |
| WPA3, band steering, UPnP, IPv6 | `PUT /api/networks/{network_id}/security`, one field per request | Yes |
| MLO | `PUT /api/networks/{network_id}/mlo` | Best effort; there is no read for it |
| Fast transition | `PUT /api/networks/{network_id}/fast-transition` | Yes |
| Passpoint | `PUT /api/networks/{network_id}/passpoint` | Best effort |
| Proxied nodes | `PUT /api/networks/{network_id}/proxied-nodes` | No; always writes |
| Power saving on/off | `PUT /api/networks/{network_id}/power-saving` | Yes |
| Subnets | `PUT /api/networks/{network_id}/subnets`, `DELETE .../subnets/{subnet_type}` | Yes |
| Multi-static IP, secondary WAN | `PUT /api/networks/{network_id}/multistaticip`, `PUT .../secondary-wan`, `PUT /api/devices/{device_id}/secondary-wan-access` | No for the bulk secondary WAN write; best effort per device |
| Firmware update | `POST /api/networks/{network_id}/updates/apply` | `409` `no_update_available` when nothing is pending. Reboots every eero |

These gated settings don't restart the mesh:

| Setting | Route | Effect |
|---|---|---|
| Wi-Fi password, set or clear | `PUT` and `DELETE /api/networks/{network_id}/password` | Disconnects every client; the API never returns the password |
| Preferred update hour | `PUT /api/networks/{network_id}/updates/preferred-hour` | Nothing restarts |
| Hide 5 GHz, temporarily | `PUT /api/networks/{network_id}/hide-5g` | Disconnects clients |

### Gated twice: account identity

Changing the account email address or phone number, and verifying the change, needs both `EERO_DASHBOARD_EXPERIMENTAL_WRITES` and `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES`. These change how eero identifies and recovers the whole account. See [Account](/guides/account/).

### Not exposed

eero-api's `set_device_labels` returns success without applying anything, according to the project's testing. eero-ui has no route for it.

## Planned

- WebSocket support for real-time updates.
- Multi-account support.
- Custom themes.
- Making the embedded VictoriaMetrics optional when `EERO_DASHBOARD_VICTORIA_METRICS_URL` points elsewhere.
- Live verification of the settings-class write families, one at a time, so that their gates can be opened individually.

## Shipped

**7.0** brought one design system for every page (tokens and global classes in `frontend/src/app.css`, shared components in `frontend/src/lib/components/common/`); a new app shell with the grouped **Monitor**, **Inventory**, and **Configure** sidebar with counts, a drawer on narrow screens, and a top bar with breadcrumbs, the network switcher, and global search; `/` and `g` go-to shortcuts; network settings split into an **Overview** and section pages loaded on demand; **Detailed**, **Compact**, and **List** table views remembered per table; a rebuilt dashboard with stat cards, an eero health table, and device insights; a one-step network rename with the safety notes inline; gated controls shown disabled instead of hidden; and accessibility work towards WCAG 2.2 AA.

**6.0** brought the Svelte 5 runes migration; device export as CSV, JSON, or YAML; shared components and `DataTable`; themed charts; an icon set; skeleton loading; the built-in metrics collector; eero-api 8; read support for entitlements, insights, data usage, events, channel utilization, members and invites, backup internet, security, subnets, WAN, and notifications; the account page; the gated write families above; global search with `⌘K`, the `?` shortcuts help, filters encoded in the URL, bulk block and unblock, a virtualized device table, and self-hosted fonts.

Later 6.x releases added live WAN throughput (6.5, opt-in; without the experimental flag since 6.7), roaming events, and the verified writes listed above as eero-api verified them. For every release, see the [changelog](https://github.com/fulviofreitas/eero-ui/blob/master/CHANGELOG.md).

## Known issues and limitations

- **No dashboard authentication.** One shared eero session serves every client, and sign-in, verification, and sign-out need no session. Anyone who can reach port 8000 controls the account. See [Security](/reference/security/).
- **Required but unused secret.** `EERO_DASHBOARD_SESSION_SECRET` must be set, but nothing uses it.
- **DNS writes have no gate and no rate limit.** Each accepted write restarts every eero. Other writes without a rate limit: guest network on or off, select the preferred network, device rename, eero reboot, status light on or off, and sign-out.
- **Two `429` shapes.** eero-ui's own limiter returns `{"error": ...}` with no `Retry-After`, and the dashboard reports it as an eero rate limit.
- **Rate limits behind a proxy.** Limits count per client address as uvicorn reports it, so users behind a reverse proxy can share one counter.
- **In-process state.** Rate-limit counters, the speed test guard, the firmware update cooldown, and the collector's error counts reset on restart and aren't shared between workers; run one worker.
- **Ignored variables.** `EERO_DASHBOARD_HOST` and `EERO_DASHBOARD_PORT` are set in the image and the Compose file, but the container's uvicorn command ignores them.
- **Startup crash on bad integers.** A non-integer `EERO_DASHBOARD_PORT`, `EERO_DASHBOARD_COLLECTION_INTERVAL`, or `EERO_DASHBOARD_SDK_GET_RETRIES` stops the backend with a traceback. The startup banner prints the collection interval before it's raised to the minimum of 10.
- **One `401` without `reason`.** A devices, eeros, or profiles route called without `network_id` and with no preferred network returns `401` without `reason: "expired"` and without clearing the session when the session has expired.
- **Metrics `500`s.** The metrics history routes pass `start`, `end`, and `step` to VictoriaMetrics unchecked; a value it rejects returns `500` instead of `400`.
- **Fixed health version.** `GET /api/health` reports `version` `1.0.0`, not the release.
- **`/openapi.json` is always public**, even with debug mode off.
- **Image runs as root**, and two base images use unpinned `latest` tags.
- **Removed devices linger** in instant metric queries until VictoriaMetrics' lookback window passes.
- **Renaming a device starts a new metric series**, because the `name` label changes. Charts key on `device_id`, so only the store is affected.
- **The `experimental_writes` rate-limit scope** also covers some writes that aren't gated, such as profile create and delete and the schedules. Don't infer gating from the scope name.

## Contribute

Want to help? See [Contributing](/project/contributing/), the [open issues](https://github.com/fulviofreitas/eero-ui/issues), and the [pull requests](https://github.com/fulviofreitas/eero-ui/pulls).
