# 🗺️ Roadmap

## Planned Features

- [ ] WebSocket support for real-time updates
- [ ] Multi-account support
- [ ] Custom themes
- [ ] Making the embedded VictoriaMetrics optional when `EERO_DASHBOARD_VICTORIA_METRICS_URL` points elsewhere
- [ ] Live verification of the settings-class write families, one at a time, so their gates can be opened individually

Shipped in 7.0: one design system for every page (tokens and global classes in `frontend/src/app.css`, shared components in `frontend/src/lib/components/common/`), a new app shell (grouped Monitor / Inventory / Configure sidebar with counts, mobile drawer, top bar with breadcrumbs, network switcher and global search), `/` and `g` go-to shortcuts, network settings split into an Overview and on-demand section pages, Detailed / Compact / List table views remembered per table, a rebuilt dashboard (stat cards, eero health table, device insights), one-step network rename with inline safety notes, gated controls shown disabled rather than hidden, and accessibility work towards WCAG 2.2 AA.

Shipped in 6.0: Svelte 5 runes migration, CSV/JSON/YAML device export, shared component primitives and `DataTable`, themed Chart.js, SVG icon set, skeleton loading, native metrics collector, eero-api v8, the read families (entitlements, insights, data usage, events, channel utilisation, members and invites, backup internet, security, subnets, WAN, notifications), the account page, the gated write families below, and a new shell: `⌘K` command palette, `?` shortcuts help, URL-encoded device filters, bulk block/unblock, a virtualized device table (`@tanstack/svelte-virtual`, MIT — the one new runtime dependency) and self-hosted fonts (OFL). Every route is captured before and after in `docs/screenshots/6.0/README.md`.

## Write verification status

"Verified" means the write was issued and the result was **read back** from the eero cloud and compared — never that the API returned 200. Writes that are not verified sit behind `EERO_DASHBOARD_EXPERIMENTAL_WRITES` (see [[Configuration]]); settings-class writes additionally carry the mesh-reboot confirmation.

### Operations that existed before 6.0

| Operation | Was | Now (eero-api v8) |
|---|---|---|
| Run speed test | untested | **verified** (202; result read from history) |
| Block device | untested | **verified** (form `mac=`; live-verified 2026-10-06, no reboot) |
| Unblock device | untested | **verified** |
| Rename device | untested | **verified** |
| Reboot eero | untested | **verified** (target node only) |
| Pause / unpause profile | untested | unverified (SDK now warns) — gated |
| LED on / off | silently dead in v6/v7 | **verified** |
| Guest network enable / disable | — | **verified**; disconnects guest clients |
| Rename network | — | unverified; settings-class, assumed to reboot the mesh; gated (`_NETWORK_NAME_GATE`, security review 2026-09-24) |
| DNS settings | — | **live-verified to reboot every eero**; settings-class; not gated (predates the flag) |
| Live WAN throughput (burst reporter) | — | **verified** (eero-api 8.4.1, live-verified 2026-10-20, no reboot); opt-in `EERO_DASHBOARD_WAN_LIVE_USAGE` for its cycle-time cost |
| SQM | settings-class, gated | **verified** (eero-api 8.4.3, #212: the old query-string form was a silent no-op, the SDK now sends a JSON body; live-verified upstream 2026-12-01, no node reboot observed on one network — not a guarantee); no longer gated; read-first no-op guard and the reboot-warning confirmation are kept |
| Profile schedules: create, delete, clear all, bedtime | unverified, gated | **verified** upstream (eero-api 8.4.4, #213); no longer gated. Schedules are read from the profile's `schedule` array; days are capitalised (`Monday`…`Sunday`) and the API normalises any case it receives. The UI refreshes the profile after every schedule write |
| Profile schedule update | unverified, gated | **verified** upstream (eero-api 8.5.3, #223); no longer gated. Still a non-atomic read-merge-write in the SDK, so a concurrent edit of the same schedule can be overwritten |
| Profile create, delete | unverified, gated | **verified** upstream (eero-api 8.5.3, #223); no longer gated |
| Power-saving schedules: create, update, delete | unverified, gated | **verified** upstream (eero-api 8.5.3, #223); no longer gated. The eero API accepts only capitalised full day names (`Monday`) and refuses `mon` and `monday`; eero-ui used to send 3-letter abbreviations, so these writes could not have worked before. The backend now accepts full names in any case (and `mon`…`sun` for compatibility), sends and returns capitalised full names |

### Verified writes (always available)

`set_led`, `set_led_brightness`, `set_device_type`, `set_device_nickname`, `block_device`, `unblock_device`, `set_guest_network`, `set_guest_password`, `clear_guest_password`, `run_speed_test`, `reboot_eero`, `pause_device`, `set_sqm` (keeps the reboot-warning confirmation), profile schedule create / update / delete / clear all and bedtime, `create_profile`, `delete_profile`, and power-saving schedule create / update / delete (eero-api 8.5.3; the power-saving on/off toggle stays gated). These use the optimistic pattern with a confirmation only where destructive.

### Unverified, non-settings writes (gated)

Pessimistic UI, read-first with skip-when-unchanged, confirmation stating the action is not verified end-to-end, no automatic retry. None has been live-verified yet.

| Family | Routes |
|---|---|
| Profiles | rename, assign devices, pause/unpause, blocked applications |
| Eero location | `PUT /api/eeros/{id}/location` |
| Node / port actions | `POST /api/eeros/{id}/node-action`, `POST /api/eeros/{id}/ports/{n}/action` (`POWER_CYCLE_ALL_PORTS_AND_REBOOT` reboots the node) |
| Notifications | settings update, mark read |
| DDNS, backup internet toggle, Thread (enable, update, regenerate) | `PUT /api/networks/{id}/ddns`, `/backup-internet`, `/thread`, `POST .../thread/regenerate` |
| Backup access points | add, update, delete, reorder, discover, connectivity check |
| Port forwards, DHCP reservations | create, update, delete |
| Content filter | allow/block domain, network-wide and per profile; per-profile content categories (`PUT /api/profiles/{id}/content-filters`, Eero Plus; `409 dns_policies_disabled` when the network's DNS-policy subsystem is off — upstream observed a 2xx with no change when `premium_dns.dns_policies_enabled` is false) |
| Members and invites | create/update/delete invite, promote member, remove admin, cancel pending admin |
| Account | name, consents; e-mail and phone (double-gated) |

### Settings-class writes (gated, reboot warning)

Every one of these is treated as rebooting every eero on the network and follows the DNS pattern: parsed-value no-op guard where a read source exists, a **Restarts network** tag on the control, blocking danger dialog (network rename states the restart inline in its dialog instead), per-network `applying` lock, no polling. None has been live-verified except DNS and SQM (SQM is now verified and listed above). DNS was observed to reboot every eero; for the others no reboot has yet been observed and recorded, so the reboot is assumed.

| Family | Route | No-op guard |
|---|---|---|
| DHCP mode / lease range | `PUT /api/networks/{id}/dhcp` | yes (`custom_v2` not exposed) |
| Connection mode | `PUT /api/networks/{id}/connection-mode` | yes |
| NAT port randomization | `PUT /api/networks/{id}/nat-port-randomization` | best effort |
| WPA3 per band | `PUT /api/networks/{id}/wpa3` | yes |
| WPA3 / band steering / UPnP / IPv6 | `PUT /api/networks/{id}/security` (exactly one field per request) | yes |
| MLO | `PUT /api/networks/{id}/mlo` | best effort (no getter) |
| Fast transition | `PUT /api/networks/{id}/fast-transition` | yes |
| Passpoint | `PUT /api/networks/{id}/passpoint` | best effort |
| Proxied nodes | `PUT /api/networks/{id}/proxied-nodes` | none — always writes |
| Power saving (on/off toggle; power-saving schedules are verified, see above) | `PUT /api/networks/{id}/power-saving` | yes |
| Subnets | `PUT /api/networks/{id}/subnets`, `DELETE .../subnets/{type}` | yes |
| Multi-static IP, secondary WAN (bulk and per device) | `PUT /api/networks/{id}/multistaticip`, `/secondary-wan`, `PUT /api/devices/{id}/secondary-wan-access` | bulk: none |
| Firmware update apply | `POST /api/networks/{id}/updates/apply` | 409 `no_update_available` when nothing is pending |
| Network Wi-Fi password set / clear | `PUT`/`DELETE /api/networks/{id}/password` | none (API never returns it); disconnects every client rather than rebooting |
| Preferred update hour | `PUT /api/networks/{id}/updates/preferred-hour` | yes; nothing restarts |
| Hide 5 GHz (temporary) | `PUT /api/networks/{id}/hide-5g` | yes; disconnects 5 GHz clients rather than rebooting |

### Known no-op

`set_device_labels` returns 200 and never applies. It has no route and is never exposed.

## Known Issues

- Removed devices linger in instant metric queries for VictoriaMetrics' 5-minute lookback window.
- Renaming a device starts a new metric series (the `name` label changes); charts key on `device_id` so this is cosmetic in the store only.
- DNS predates the experimental-writes flag and is not behind it. Network rename is (`_NETWORK_NAME_GATE`).

## Contributing

Want to help? Check out:

- [Open Issues](https://github.com/fulviofreitas/eero-ui/issues)
- [Pull Requests](https://github.com/fulviofreitas/eero-ui/pulls)
