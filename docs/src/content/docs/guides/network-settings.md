---
title: Network settings
description: Change Wi-Fi, guest network, internet and WAN, LAN and DHCP, DNS, members, firmware, and power-saving settings in eero-ui section by section, and learn which controls restart every eero, how the settings lock and confirmations work, and how to make a change safely.
---

**Network settings**, in the sidebar's **Configure** group, holds every network-wide setting. It opens on an **Overview** at `/network/YOUR-NETWORK-ID`, and each section is its own page at `/network/YOUR-NETWORK-ID/<section>`.

:::danger[Some settings restart every eero]
Saving DNS settings restarts every eero on the network a few minutes after the request succeeds, and all devices lose Wi-Fi and internet access for several minutes. DHCP changes do the same. Many other settings in these sections are treated as restarting the mesh too. Each of those controls is marked **Restarts network** and asks before it applies. If you're connected through this network, you lose your own connection during the restart.
:::

## Find your way around

The page header shows the network name, its status, and the ISP and your role, with **Refresh** and **Rename**. Below it, a rail lists the sections; on narrow screens, the rail becomes a **Section** list.

| Section | Path | What it holds |
|---|---|---|
| **Overview** | `/network/YOUR-NETWORK-ID` | Summary, hardware and features, location and subscription, insights, data usage |
| **Wi-Fi & security** | `.../wifi` | Wi-Fi password, guest network, Wi-Fi security |
| **Internet & WAN** | `.../internet` | WAN type and address, IPv6, SQM, UPnP, NAT, dynamic DNS, multi-static IP, secondary WAN, backup internet |
| **LAN & DHCP** | `.../lan` | DHCP and NAT mode and range, subnets, DHCP reservations, port forwards |
| **DNS & filtering** | `.../dns` | DNS servers and caching, eero Plus DNS protection, content filter |
| **Members & notifications** | `.../access` | Members, invites, notifications |
| **Updates & hardware** | `.../system` | Firmware, preferred update hour, power saving, Thread |
| **Diagnostics** | `.../diagnostics` | Speed test, network health, WAN throughput, speed test history, scan, events, channel utilization |
| **Roaming** | `.../roaming` | Devices moving between eeros |

**Diagnostics** and **Roaming** also appear in the sidebar's **Monitor** group. Global search finds individual settings, such as **DHCP** or **UPnP**, and opens the section that holds them.

Sections whose settings can restart the network open with a banner: **Some settings in this section restart every eero**. Not every control in such a section restarts anything; only the ones marked **Restarts network** do.

## How settings changes work

### Tags on controls

| Tag | Meaning |
|---|---|
| **Restarts network** | Applying this control restarts every eero. It asks for confirmation first. |
| **Not verified** | The write isn't verified end to end against a live network. |
| **Disabled by operator** | The write is gated and `EERO_DASHBOARD_EXPERIMENTAL_WRITES` is off. See [Write gates](/configuration/write-gates/). |

A control shows at most one tag. A restarting control that is also not verified says so in its confirmation dialog.

### Confirmations

Changing a restarting control opens a confirmation dialog with the current value, the new value, and the consequences: every eero restarts, all connected devices lose internet access for a short time, and you lose your own connection if you're on this network. The confirm button names the restart, such as **Enable & Restart Network**, **Disable & Restart Network**, or **Apply & Restart Network**. If you cancel, or the request fails, the control returns to its previous value.

These controls are pessimistic: the page shows the new value only after the eero cloud accepts it. After a successful change, a message such as **DNS settings applied. Your network is restarting.** appears. The page doesn't poll while the mesh restarts, because the backend can't reach your eeros then; click **Refresh** once Wi-Fi is back.

If the new value equals the current one, eero-ui sends nothing that restarts the mesh and reports that the setting is already at that value, or **No changes to apply.**

### The settings lock

While a restarting change is in flight for a network, the top bar's network switcher reads **Applying…**, and the other restarting controls for that network are disabled with **Another change is being applied**. One change, one restart: eero-ui never sends two settings writes for the same network at once.

The lock lives in your browser. Another browser, or a script, can still send a settings write at the same time, and the server doesn't stop it.

Most settings-class writes share a limit of 2 per minute per client address. The DNS write has no limit.

## Overview

![The network settings Overview: the page header with Refresh and Rename, the section rail on the left, and the summary, hardware and features, insights, and data usage cards](../../../../screenshots/readme/network-overview--dark--1440.png)

The **Overview** shows a summary of the network, its hardware and features, the location and subscription, **Network insights** and **Data usage** (both need eero Plus; without it, each shows a short locked row), and a **Technical** card with the network ID.

### Rename the network

**Rename** in the page header is gated. The **Rename Network** dialog states both consequences before you save: **This change is not verified end to end; check the name after the restart.** and **Renaming restarts every eero. You will be disconnected for a short time.** Click **Save** to apply it; no second confirmation opens. The name must not be empty and must be 32 bytes or fewer.

## Wi-Fi & security

- **Wi-Fi password** (gated, **Not verified**): set a new password for the main network, or generate one, or clear it. Setting it disconnects every client, which then needs the new password; the network itself doesn't restart. Clearing it makes the network open, so anyone in range can join. Both ask for confirmation. Limited to 2 per minute.
- **Guest network** (always available): turn the guest network on or off with its switch; the switch changes at once and reverts if the request fails. Turning it off disconnects guests. **Set password** and **Clear password** change the guest password; both disconnect every guest device and ask first. A guest password must be 8 to 63 printable ASCII characters. Setting and clearing the guest password are limited to 5 per minute; the on/off switch has no limit.
- **Wi-Fi security** (gated): these rows apply to every eero. All of them are marked **Restarts network**, except as noted.

| Row | What it changes |
|---|---|
| **WPA3** | Newest Wi-Fi encryption |
| **WPA3 on 2.4 GHz**, **WPA3 on 5 GHz** | The WPA mode per band |
| **WPA3 on 6 GHz** | Read-only; the 6 GHz band can't be changed |
| **Band steering** | Moves capable devices to the 5 GHz band |
| **Fast transition** | 802.11r hand-off between eeros |
| **Multi-link operation (MLO)** | Lets Wi-Fi 7 devices use several bands at once |
| **Hide 5 GHz** | Marked **Not verified** instead. Temporarily hides the 5 GHz band so older devices can set up on 2.4 GHz; disconnects clients |
| **Passpoint** | Lets carrier-provisioned phones join automatically |
| **Proxied nodes** | eero doesn't report the current value, so it shows **Unknown**; check it in the eero app before changing it |

## Internet & WAN

![The Internet & WAN section: the restart banner, then Internet settings with WAN type, WAN IP address, IPv6, IPv6 name servers, SQM, UPnP, NAT port randomisation and Dynamic DNS; only the controls that restart the network carry Restarts network](../../../../screenshots/readme/network-internet--dark--1440.png)

**Internet settings** describes how the gateway eero connects to your ISP:

| Row | Behavior |
|---|---|
| **WAN type** | Read-only. eero-api has no write for it; change it in the eero app under ISP Settings. |
| **WAN IP address** | The gateway's public address. Read-only. |
| **IPv6** | Gated. **Restarts network**. |
| **IPv6 name servers** | Read-only; follows the DNS mode. |
| **SQM** | Always available. **Restarts network**. See [SQM](#sqm). |
| **UPnP** | Gated. **Restarts network**. |
| **NAT port randomisation** | Gated. **Restarts network**. Turn it off only if a game console reports strict NAT. |
| **Dynamic DNS** | Gated. **Not verified**. Gives the network a host name that follows the public IP address. |

Below it:

- **Multi-static IP** (gated, applies with **Apply & Restart Network**).
- **Secondary WAN access** (gated, applies with **Apply & Restart Network**): devices that may not use backup internet. You can also set this per device on the device page.
- **Backup internet** (needs eero Plus, gated): cellular or hotspot failover, cellular events, and backup access points. With the flag off, its controls show **Disabled by operator**.

### SQM

Smart queue management keeps latency low when the connection is busy. Its switch is always available, even when other writes are turned off, because the SQM write is verified. eero-api observed no restart when it tested it, but eero-ui still treats SQM as a restarting change: it carries **Restarts network**, confirms first, and takes the settings lock.

## LAN & DHCP

**DHCP & NAT** sets how eero hands out addresses on your local network. Choose one mode:

- **Automatic**: eero runs DHCP and NAT with its default range.
- **Manual IP**: eero runs DHCP and NAT with a range that you set under **Address range**.
- **Bridge**: NAT is off on eero, and your own router handles DHCP and NAT. Before you can save, select **I understand switching to Bridge disables this network’s own DHCP, NAT, port forwards and profiles.**

When you change something, **Discard changes** and **Review change** (or **Save**) appear at the bottom of the card, with **Restarts network** next to the save button. Saving opens the **Update DHCP & NAT** confirmation.

:::danger[DHCP changes restart the whole mesh]
DHCP and connection-mode writes are gated. A DHCP write is confirmed to restart every eero, with an outage of about eight minutes according to the eero-api [network settings guide](https://eero-api-docs.pages.dev/guides/network-settings/). Switching to **Bridge** also turns off this network's port forwards and profiles.
:::

Also in this section:

- **Subnets** (gated): add, change, or delete subnets. The main subnet can't be edited or deleted. Changes apply with **Apply & Restart Network** or **Delete & Restart Network**.
- **DHCP reservations** and **Port forwards** (gated): add, edit, and delete reservations and forwards. They aren't marked **Restarts network**.

## DNS & filtering

**DNS servers** sets the name servers and caching for every device on the network.

- **ISP DNS (default)** uses your provider's servers.
- **Custom DNS** lets you pick from **Presets** or enter up to two servers per family in **IPv4 primary**, **IPv4 secondary**, **IPv6 primary**, and **IPv6 secondary**.
- **DNS caching** answers repeat lookups from the eero instead of asking the servers again. It applies with **Save**.
- **ISP upstream DNS** shows the servers your provider hands to the gateway, when eero reports them.

To change DNS settings:

1. Make your change. **Discard changes** and **Save**, with **Restarts network**, appear at the bottom of the card.
2. Click **Save**. The **Apply DNS Settings?** dialog lists each change, such as **DNS mode**, **IPv4 servers**, or **DNS caching**, with its current and new value.
3. Click **Apply & Restart Network**.
4. The card shows **Applying — your network will restart shortly.** Wait until Wi-Fi is back, then click **Refresh status**.

Change the servers and caching in separate saves: each is its own write and its own restart, so when both have changed, **Save** is disabled with **Servers and caching changed: save them one at a time**.

:::danger[A DNS write restarts every eero, and nothing on the server limits it]
The DNS write is verified, so no write gate stops it, and it has no rate limit. The protections are these:

- The server reads the current settings first and writes nothing when they already match; the response then reports `"changed": false`, and the dashboard shows **No changes to apply.**
- The server rejects malformed input with `400` before it contacts the eero cloud: more than two servers per family, an address of the wrong IP version, or a zone ID.
- The dashboard's settings lock prevents a second settings write from the same browser.

Nothing stops a script from sending repeated DNS writes, and each accepted write can queue another restart. Never retry a DNS write in a loop.
:::

Also in this section:

- **Security & filtering** summarizes eero Plus DNS protection.
- **Content filter** (needs eero Plus, gated) allows or blocks domains for every device. It isn't marked **Restarts network**.

## Members & notifications

Nothing here restarts the network, so this section has no restart banner.

- **Members**: who can manage the network. With the flag on, you can create an invite for a role, and cancel every pending admin-promotion invite with **Cancel all**.
- **Pending invites**: invites not accepted yet. Each row's menu has **Rename…** and **Cancel invite…** (gated).
- **Notifications** and notification history: what the network alerts you about. Changing a notification setting and **Mark read** are gated.

## Updates & hardware

- **Firmware** shows **Status** (**Update available** or **Up to date**), **Current firmware**, **Target firmware**, **Last update started**, **Unresponsive eeros**, **Incomplete eeros**, and a link to the release notes when eero provides one.
  - **Apply update** (gated, **Restarts network**) appears when an update is available. It reboots every eero, and confirms with **Apply & Restart Network**. If no update is pending, or one was applied recently, the card shows the reason instead; after a successful apply, eero-ui refuses another for 30 minutes.
  - **Preferred update hour** (gated, **Not verified**) moves when future updates install. Nothing restarts now.
- **Power saving**: the **Power saving** and **Power-saving schedule** switches are gated, marked **Restarts network**, and confirm first. The schedules themselves are always available and don't restart anything: add, edit, and delete them in the schedules card.
- **Thread**: the smart-home mesh for Thread and Matter devices, with its network name, channel, and PAN ID. **Enable Thread** or **Disable Thread** and **Regenerate credentials** are gated and marked **Not verified**. Regenerating credentials is limited to once per minute.

## Diagnostics and Roaming

![The Diagnostics section: the speed test and network health cards, the WAN throughput chart, and the speed test history](../../../../screenshots/readme/network-diagnostics--dark--1440.png)

**Diagnostics** collects the network's health checks: the **Speed test** card with **Run test**, network health, **WAN throughput** (replaced in bridge mode by the note **WAN throughput is not collected in bridge mode.**), **Speed test history**, a channel scan, events, and **Channel utilisation** (needs eero Plus). **Roaming** lists devices moving between eeros. See [Metrics and charts](/guides/metrics-and-charts/) and [Dashboard and networks](/guides/dashboard/#run-a-speed-test).

## Make a change safely

Before you apply a setting marked **Restarts network**:

1. **Pick a quiet time.** Every device loses internet access for several minutes, and a DHCP change takes about eight.
2. **Check the current value.** Click **Refresh** so you compare against what eero reports now, not a stale page.
3. **Change one setting at a time.** Each restarting write can cause its own restart. Wait for the network to recover before the next one.
4. **Use a connection that survives the restart** if you can, such as mobile data, or expect to lose the dashboard until Wi-Fi is back.
5. **Don't double-submit.** Don't apply the same change from a second browser or script while the first is applying; eero-ui's lock works only within one browser.
6. **Verify afterwards.** Once the mesh is back, click **Refresh** and check the value. For writes marked **Not verified**, also check the eero app.

The metric `eero_network_last_reboot_timestamp_seconds` in eero-ui's metrics store records when the network last rebooted. See the [Metrics reference](/reference/metrics/).

## Related pages

- [Write gates](/configuration/write-gates/): which of these writes are gated.
- [Networks API reference](/reference/api/networks/) and [Wi-Fi and security API reference](/reference/api/wifi-and-security/): the routes behind these controls.
- [Troubleshooting](/troubleshooting/): what to do if a change doesn't apply.
