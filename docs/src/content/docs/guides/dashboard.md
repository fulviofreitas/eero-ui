---
title: Dashboard and networks
description: Read the eero-ui dashboard cards, run a speed test, chart connected clients, switch between networks, find anything with global search and keyboard shortcuts, explore the topology map, and choose table views.
---

The dashboard is the first page after you sign in. It summarizes the selected network and links to every other page. This guide also covers the parts of the app shell you use everywhere: the network switcher, global search, keyboard shortcuts, the topology map, and table views.

![The eero-ui dashboard in the light theme, with the Internet, Devices, Eeros and Profiles cards, the speed test, the connected clients chart, and the eero health table](../../../../screenshots/readme/dashboard--light--1440.png)

## Summary cards

The four cards at the top each link to the page with the details. Their numbers come from the same data as those pages.

| Card | Shows | Opens |
|---|---|---|
| **Internet** | **Online** or **Offline**, the ISP name and public IP address, and badges for **IPv6**, **WPA3**, **Band steering**, **SQM**, and **Gateway:** followed by the gateway eero's location | The network's settings **Overview** |
| **Devices** | Connected devices out of the total, the connected, offline, and blocked counts, and **Wireless** and **Wired** counts | **Devices** |
| **Eeros** | Online eeros out of the total, the gateway's firmware version, and **Update available** when eero has a firmware update ready | **Eeros** |
| **Profiles** | The number of profiles, how many devices are in profiles, how many profiles are paused, and a badge for each paused profile | **Profiles** |

Click **Refresh** in the page header to reload the network, eeros, profiles, and devices. The header shows the network name and the time of the last update.

## Run a speed test

The **Speed test** card shows the latest download and upload speed that the gateway eero measured, with the time and latency of that test.

1. Click **Run test**.
2. Keep the page open. The card shows **Running** with the elapsed time, up to 90 seconds.
3. When the result arrives, the card shows the new download and upload speeds.

Behind the scenes, the dashboard sends `POST /api/networks/{network_id}/speedtest`, which only starts the test and returns `202`. The dashboard then reads the speed-test history every 5 seconds until a result newer than the start time appears. If nothing arrives within 90 seconds, the card shows `Speed test timed out waiting for a result.` The test may still finish on the eero side; check the history later.

- Speed tests are limited to 2 starts per minute per client address.
- Starting a second test on the same network within 90 seconds of the first returns `409` with `"type": "speedtest_in_progress"`. Wait for the first result instead.
- A speed test doesn't restart anything, and it isn't gated.

Click **Speed test history** at the bottom of the card to open the network's **Diagnostics** page, which lists the last 10, 25, or 50 results with a chart. See [Metrics and charts](/guides/metrics-and-charts/).

## Connected clients chart

The **Connected clients** chart shows **Total**, **Wireless**, and **Wired** client counts over time from eero-ui's own metrics history. Choose a range of **1h**, **6h**, **24h** (the default), **7d**, or **30d**.

The chart starts empty on a new installation and fills in as the collector records samples, one per collection interval. If your account has more than one network, the chart counts clients across all of them. For why a chart can be empty, see [Metrics and charts](/guides/metrics-and-charts/#why-a-chart-is-empty).

## Eero health

The **Eero health** table lists every eero, the gateway first and then by location, with its **Status**, **Model**, **Clients**, **Mesh quality**, **Uplink** (**Wired**, **Wireless** or **Unknown**), and **Upstream** (the eero it connects through). Click an eero's name to open its page, or click **All eeros** to open the **Eeros** page. See [Eeros](/guides/eeros/).

## Device insights

**Device insights** breaks down the devices on the network:

- **Connection type**: wireless and wired devices.
- **Wi-Fi band**: wireless devices on **2.4 GHz**, **5 GHz**, and **6 GHz**.
- **Top manufacturers**: the five most common manufacturers among connected devices.

## Switch networks

If your eero account owns or administers more than one network, including networks shared with you through Multi-Admin, the network switcher in the top bar lists them all. It shows the selected network's name and status.

To switch, open the switcher and choose a network. Every page reloads its data for that network.

eero-ui remembers the selection in two places:

- **In this browser**, so the next visit opens the same network.
- **On the server**, through `POST /api/networks/{network_id}/set-preferred`. The server saves it in `preferred-network.json` next to the credential file and keeps it across restarts. API routes that take no network ID, such as the device and eero lists, use it.

Because the server has one session for everyone, choosing a network in one browser also changes the server's preferred network for scripts and other browsers that don't pass a network ID. Each browser re-sends its own selection when it loads the network list.

While a settings change that restarts the network is in flight, the switcher's status reads **Applying…**. See [Network settings](/guides/network-settings/#the-settings-lock).

## Search and keyboard shortcuts

Global search finds devices (by name, hostname, IP address, or MAC address), eeros (by location, model, or serial number), profiles, networks, pages, and individual settings, such as the Wi-Fi password, DHCP, or UPnP. Results are grouped by type, and the most recent selections appear when the search box is empty. Search only opens pages; it never changes anything.

To open it, click **Search devices, settings, actions…** in the top bar, or press `⌘K` or `Ctrl+K`, or `/`.

| Keys | Action |
|---|---|
| `⌘K` (macOS) or `Ctrl+K` | Open the command palette |
| `/` | Search devices, settings and pages |
| `?` | Show keyboard shortcuts |
| `Esc` | Close the open dialog, menu or drawer |
| `g` then `d` | Go to Dashboard |
| `g` then `v` | Go to Devices |
| `g` then `e` | Go to Eeros |
| `g` then `p` | Go to Profiles |
| `g` then `n` | Go to Network settings |
| `g` then `x` | Go to Diagnostics |
| `g` then `r` | Go to Roaming |

- Press the second key of a `g` shortcut within one second.
- Single-key shortcuts don't fire while you type in a field. `⌘K` and `Ctrl+K` work everywhere.
- **Keyboard shortcuts** in the user menu opens the same list as `?`.

## Topology map

**Topology**, in the **Monitor** group, draws the mesh as an interactive map: the gateway, each eero, the backhaul link from each eero to the eero it connects through, and each eero's wired and wireless client groups.

Each link runs from an eero's upstream eero, so an eero that connects through another node is drawn below that node (or to its right, or further out on the ring), not under the gateway. A wired backhaul is a solid line and a wireless one is dashed; the colour follows the mesh quality bars eero reports. An eero whose upstream eero-ui can't identify with certainty has no link and shows **Upstream unknown**.

![The topology page: the gateway eero at the top, the eeros that connect to it below it, an eero that connects through Office in a row of its own further down, and wired and wireless client groups under each eero, with the Layout and Detail controls above the map](../../../../screenshots/readme/topology--dark--1440.png)

Use the controls above the map to change what it shows:

| Control | Options |
|---|---|
| **Layout** | **Hierarchy (top-down)**, **Horizontal (left-right)**, **Radial (circular)**, **Force-directed (organic)** |
| **Detail** | **Minimal (icon, name, IP)**, **Standard (+ model, metrics)**, **Detailed (all info)** |
| **Devices** | Show or hide client devices |
| **Offline** | Show or hide offline devices |
| **Overview** | Show or hide the minimap |

To explore the map:

- Scroll to zoom, and drag the canvas to pan. Use the map's controls to zoom or fit everything into view.
- Drag an eero to move it together with its client groups.
- Click an eero or a device to open the **Selected node** panel, with its type, status, model, IP and MAC addresses, connection, backhaul and band, upstream eero, the eero it's connected to, mesh quality, signal strength, and profile, whichever apply. Click **Open eero page** or **Open device page** to go to its page.

On a large network, the map opens on the eeros; zoom out or fit the view to see every client. Click **Refresh** in the page header to reload the map.

## Table views

Every data table in eero-ui, such as the device, eero, profile, and eero health tables, offers three views:

| View | Layout |
|---|---|
| **Detailed view** | Taller rows, every visible column, and secondary lines under the name |
| **Compact view** | Shorter rows, one line per cell |
| **List view** | Each row becomes a stacked item, with the other columns as labeled facts |

- The view switch appears once a table has four or more rows.
- Your choice is remembered per table in this browser.
- Without a saved choice, tables open in **List view** on screens narrower than 768 px and in **Detailed view** otherwise.
- Tables with optional columns have a **Columns** menu to show or hide them; that choice is also remembered per table.
- Row actions sit in one menu at the end of each row.

## Related pages

- [Devices](/guides/devices/), [Eeros](/guides/eeros/), and [Profiles and schedules](/guides/profiles-and-schedules/): the inventory pages.
- [Metrics and charts](/guides/metrics-and-charts/): where the chart data comes from.
- [Networks API reference](/reference/api/networks/): the network list, detail, preferred network, and speed test routes.
