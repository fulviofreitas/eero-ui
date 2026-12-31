---
title: Write gates
description: Turn on the eero-ui writes that aren't verified end to end with EERO_DASHBOARD_EXPERIMENTAL_WRITES and EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES, see which writes are always available, and learn how gated and restarting controls look in the dashboard.
---

eero-ui sorts every write into one of three classes. Writes that have been verified end to end against a live eero network are always available. Everything else stays off until you turn it on with an environment variable, called a _write gate_.

## The three classes

| Class | Gate | Off by default? | Examples |
|---|---|---|---|
| **Verified** | None | Always available | Speed test, guest network, DNS, SQM, device block and rename, eero reboot and status light, profile create and delete, schedules |
| **Experimental** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` | Yes | DHCP, network rename, Wi-Fi security, port forwards, reservations, profile rename and pause, account name |
| **Account identity** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` **and** `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true` | Yes | Change the account email address or phone number |

"Verified" means the write was proven to apply against a live network; it doesn't mean harmless. The DNS write is verified and always available, and it restarts every eero.

Both flags are on only for the exact string `true`, in any letter case; `1` or `yes` leaves them off. See [Environment variables](/configuration/environment-variables/#how-values-are-parsed).

## What a closed gate returns

A gated route still exists when its gate is closed. It answers `403` with one of these bodies:

```json
{
  "detail": "This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.",
  "type": "experimental_disabled"
}
```

```json
{
  "detail": "This write is disabled. Set EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true to enable it.",
  "type": "account_identity_disabled"
}
```

The order of checks matters if you script against the API:

1. A `POST`, `PUT`, `PATCH`, or `DELETE` without the `X-Requested-With: eero-ui` header gets `403` with `"type": "csrf"` first.
2. The write gate is checked next, **before** authentication. A closed gate answers `403` even when the server isn't signed in.
3. On the account identity routes, the experimental gate is checked first. With both flags off, the answer is `experimental_disabled`; with only the experimental flag on, it is `account_identity_disabled`.

`GET /api/health` and `GET /api/networks/{network_id}/entitlements` report the experimental flag as `experimental_writes`. Nothing reports the account identity flag.

## How the dashboard shows gated controls

The dashboard reads `experimental_writes` for the selected network and marks controls before you click:

| What you see | Meaning |
|---|---|
| A disabled control with **Disabled by operator** | The write is gated and the flag is off. The click handler also returns without sending anything. |
| A note: **Disabled by operator — set `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` to enable.** | Shown instead of a group of gated controls, for example the profile content filter and blocked applications. |
| **Not verified** | The write isn't verified end to end. Its confirmation dialog says so. |
| **Restarts network** | Applying this one control restarts every eero on the network. It sits on the control, never on a whole card, and the control asks for confirmation first. |
| **Applying…** in the top bar's network switcher | A settings change that restarts the network is in flight for that network. This browser won't start a second one until it finishes; the server has no such lock. |

On the **Account** page, an email or phone change refused by the second gate shows a note naming `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES`.

A few controls appear enabled even with the flag off, and the server refuses them with `403`: **Rename** and **Pause internet** or **Resume internet** on profiles, and assigning devices to a profile from the device table or the device page. The dashboard shows the error and puts the previous value back.

## Which writes are gated

### Always available

| Area | Writes |
|---|---|
| Networks | Run a speed test; select the preferred network; guest network on or off; set or clear the guest password; DNS servers and DNS caching; SQM; create, edit, and delete power-saving schedules |
| Devices | Block, unblock, rename, set the device type |
| Eeros | Reboot one eero; status light on or off; status light brightness |
| Profiles | Create and delete profiles; create, edit, delete, and clear all schedules; add a bedtime schedule |
| Auth | Sign in, verify, sign out |

### Behind `EERO_DASHBOARD_EXPERIMENTAL_WRITES`

| Area | Writes |
|---|---|
| Network settings that restart the mesh | Network rename; DHCP and connection mode; NAT port randomization; WPA3, including per band; band steering, UPnP, and IPv6; MLO; fast transition; Passpoint; proxied nodes; power saving on or off; subnets; multi-static IP; secondary WAN; apply a firmware update |
| Other network settings | Wi-Fi password set or clear; hide 5 GHz; preferred update hour; dynamic DNS; backup internet; backup access points; Thread and Thread credentials; notifications and mark read; invites, member promotion, admin removal, pending-admin cancel; port forwards; DHCP reservations; network content filter allow and block lists |
| Devices | Secondary WAN access |
| Eeros | Rename (location); node actions; port actions |
| Profiles | Rename; pause and resume; assign devices; blocked applications; content categories |
| Account | Name; marketing email consent |

### Behind both flags

| Area | Writes |
|---|---|
| Account | Change the email address and verify it; change the phone number and verify it |

The [REST API reference](/reference/api/overview/) marks every gated route with <span class="api-tag api-tag--unverified">experimental write</span>.

:::danger[DNS and DHCP writes restart every eero]
The DNS write is verified, so no gate stops it, and it has no rate limit. Saving DNS settings restarts every eero on the network a few minutes after the request succeeds. DHCP writes are gated and also restart the whole mesh. See [Network settings](/guides/network-settings/).
:::

## Turn on experimental writes

1. Decide whether you accept writes that haven't been proven to apply end to end. A gated write can return success without taking effect, or have side effects such as a mesh restart. Check the result in the eero app after you use one.

2. Set the flag on the container.

   With `docker run`, recreate the container with the flag:

   ```bash
   docker run -d --name eero-ui -p 8000:8000 \
     -v eero-data:/data \
     -e EERO_DASHBOARD_SESSION_SECRET="$(openssl rand -hex 32)" \
     -e EERO_DASHBOARD_EXPERIMENTAL_WRITES=true \
     ghcr.io/fulviofreitas/eero-ui:latest
   ```

   With Docker Compose, add it to the service's `environment` block and run `docker compose up -d`:

   ```yaml
   environment:
     EERO_DASHBOARD_EXPERIMENTAL_WRITES: "true"
     # Only if you also need to change the account email or phone number:
     # EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES: "true"
   ```

3. Check that the flag is on:

   ```bash
   curl -s http://localhost:8000/api/health
   ```

   The response contains `"experimental_writes": true`. Reload the dashboard to pick it up.

:::caution[Experimental writes apply to everyone who can reach the dashboard]
The flags are server-wide. With them on, every browser and script that can reach port 8000 can make these writes as your eero account. Turn on the account identity flag only for as long as you need it: it lets anyone with access change the email address or phone number that eero uses to identify and recover the account.
:::

## Live WAN throughput isn't a write gate

`EERO_DASHBOARD_WAN_LIVE_USAGE=true` turns on live WAN throughput collection. It is opt-in because of its cost, not its safety: once a minute per network, the collector sends one extra request to the eero cloud and waits about 12 seconds for the reading. It is independent of `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. See [Metrics and charts](/guides/metrics-and-charts/#live-wan-throughput).

## Related pages

- [Network settings](/guides/network-settings/): the settings lock, confirmations, and which controls restart the network.
- [Account](/guides/account/): why email and phone changes need a second flag.
- [Security](/reference/security/): the single-account model behind these gates.
