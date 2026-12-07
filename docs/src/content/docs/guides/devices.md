---
title: Devices
description: Find devices in eero-ui with search, field filters, and shareable URL filters; export the list; block, unblock, rename, and retype devices one at a time or in bulk; and read a device's connection, signal history, and roaming events.
---

The **Devices** page lists every device the eero network knows about, connected or not. From here and from each device's page you can rename, retype, block, and unblock devices, and follow their signal and roaming history.

![The Devices page: a search field with field syntax help, the Status, connection type and band filters with counts, and the device table with name, IP address, MAC address, connection, connected eero, profile and status columns](../../../../screenshots/readme/devices--dark--1440.png)

## Find devices

The page header shows the total, connected, offline, and blocked counts, and the time of the last update. Click **Refresh** to reload the list from the eero cloud.

### Filter the list

Three filters sit above the table, each with live counts:

| Filter | Options |
|---|---|
| Status | **All**, **Connected**, **Offline**, **Blocked** |
| Connection type | **All types**, **Wireless**, **Wired** |
| Band | **All bands**, **2.4 GHz**, **5 GHz**, **6 GHz** |

**Showing N of M** reports how many devices match. To clear the search and every filter, click **Reset filters**.

### Search

Type in the search field (**Search by name, IP, MAC, vendor…**) to match text anywhere in a device's name, nickname, hostname, IP address, MAC address, manufacturer, model, device type, profile, or connected eero. To narrow the search to one field, use `field=value`. Matching is case-insensitive and finds the value anywhere in the field. Put values with spaces in double quotes.

| Field | Also accepted as | Matches |
|---|---|---|
| `device` | `name` | Display name, nickname, hostname, model, and device type |
| `ip` | `ipaddress`, `address` | IP address |
| `mac` | | MAC address |
| `vendor` | `manufacturer` | Manufacturer |
| `eero` | `connected_to`, `connectedto` | Location of the eero the device is connected to |
| `profile` | | Profile name |
| `connection` | `type` | Connection type |
| `hostname` | `host` | Hostname |
| `model` | | Model name |

For example:

- `ip=192.0.2` lists devices with an address in `192.0.2.x`.
- `mac=00:00:5e:00:53` lists devices whose MAC address contains that prefix.
- `eero="Living Room" vendor=apple` lists Apple devices connected to the eero named Living Room.

You can combine several field filters with free text. A device must match every field filter, and the remaining free text is matched as one phrase.

### Share a filtered view

The search, filters, and sort order are stored in the page URL, so a filtered view survives a reload and you can bookmark or share it. The query keys are:

| Key | Values |
|---|---|
| `q` | The search text, including any `field=value` parts |
| `status` | `connected`, `disconnected`, `blocked` |
| `conn` | `wireless`, `wired` |
| `band` | `2.4GHz`, `5GHz`, `6GHz` |
| `sort` | `name`, `ip`, `mac`, `hostname`, `manufacturer`, `deviceType`, `connection`, `signal`, `connectedTo`, `profile`, `last_active` |
| `dir` | `asc`, `desc` |

For example, `http://localhost:8000/devices?status=connected&band=5GHz&sort=signal&dir=desc` lists connected 5 GHz devices sorted by signal. Values at their default are left out of the URL. When you open **Devices** without any of these keys, the page restores the filters you last used in this browser.

### Sort, columns, and views

Click a column header to sort by it. By default the table shows **Device**, **IP address**, **MAC address**, **Connection**, **Connected to**, **Profile**, and **Status**. Use **Columns** to add **Hostname**, **Manufacturer**, **Device type**, **Signal**, **Band**, or **Last active**. Large lists scroll smoothly because only the visible rows are drawn. For **Detailed**, **Compact**, and **List** views, see [Table views](/guides/dashboard/#table-views).

### Export the list

Click **Export** in the page header and choose **CSV**, **JSON**, or **YAML**. The export contains the devices that match the current search and filters.

## Act on one device

Open the row menu at the end of a row for:

- **Rename**: set the device's nickname. The new name shows at once and reverts if the request fails.
- **Copy MAC**: copy the MAC address to the clipboard.
- **Block…**: disconnect the device from the network. A confirmation opens first, and the row shows the device as blocked only after the eero cloud confirms.
- **Unblock**: let a blocked device back on the network. It applies at once and reverts if the request fails.

Block and unblock need a known MAC address. A device without one is refused with `422` and `Device has no known MAC address.`; this usually means the entry is stale.

## Act on several devices

1. Click **Select**. A checkbox appears on every row.
2. Select the devices.
3. In the bulk bar, choose an action:
   - **Assign to profile**: move the devices to a profile. This uses a gated write; see [Gated device actions](#gated-device-actions).
   - **Block selected**: one confirmation for all, then the devices are blocked one at a time.
   - **Unblock selected**: one confirmation for all, then the devices are unblocked one at a time.
4. Click **Cancel selection** when you're done.

After a bulk block or unblock, a message lists how many devices succeeded and names any that failed.

## Device page

Click a device's name to open its page. The header shows the name, status, manufacturer, device type, and MAC address, with **Rename**, **Block** or **Unblock**, and **More** (**Copy MAC address** and **Refresh**).

![A device page: the header with Rename, Block and More, the profile, device type and connected eero, the connection card, the signal strength history chart, and the roaming events table](../../../../screenshots/readme/device-detail--dark--1440.png)

### Summary

- **Profile**: choose a profile to move the device to it, or choose **No profile** to take it out of its profile. This uses a gated write; see [Gated device actions](#gated-device-actions). After the change, the page reads the device back from eero. If eero still reports the old profile, the page shows an error instead of a success message. If the device can't be read back, the page shows a warning that the change couldn't be confirmed.
- **Device type**: choose a type from the list, or choose **Custom…** and enter your own. A custom type must be 1 to 40 lowercase letters, digits, or underscores. The change shows at once and reverts if the request fails.
- **Connected to**: the eero, band, and channel, with a link to the eero's page and **Show on map** to open the topology map.

On the page, **Block** asks for confirmation; **Unblock** applies directly.

### Connectivity

- **Connection**: status, connection type, the connected eero, and, where eero reports them, the network name, band, channel, signal, and authentication.
- **Signal strength history**: the device's Wi-Fi signal over the last **1h**, **6h**, or **24h**, from eero-ui's metrics history. It appears for connected devices with a MAC address.
- **Roaming events**: when the device moved between eeros, disconnected, or reconnected, over **1h**, **6h**, **24h**, or **7d**, newest first. Each event shows the time, the event type, and **From → To**.

Both charts read eero-ui's own history, so they start empty on a new installation. See [Metrics and charts](/guides/metrics-and-charts/).

### Details, usage, and danger zone

- **Details** shows identification, network, status (**Connected** or **Offline**, **Blocked** or **Allowed**, **Paused** or **Not paused**), activity, and transfer rates.
- **Reserve IP**, in the **Network** card, creates a DHCP reservation that pins the device's current IPv4 address to its MAC address. It asks for confirmation. The card then shows **Reserved** with the reserved address and a link to **LAN & DHCP**. When the device already has a reservation, the card shows that reservation instead of the button. It also notes when the reserved address differs from the current one. The button is disabled, with the reason shown, when the device is offline or has no IPv4 address or MAC address.
- **Usage** shows data usage and device insights. These need an eero Plus subscription on the network.
- **Technical** lists the device ID and network ID.
- **Danger zone** holds **Secondary WAN access**: set to deny, it keeps the device on the primary internet connection, so backup internet won't carry its traffic. It is gated, marked **Restarts network**, and asks for confirmation, because the change restarts every eero on the network.

## Gated device actions

These device writes need `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true`:

| Action | Where | With the flag off |
|---|---|---|
| Assign to a profile, or remove from one | **Assign to profile** in the bulk bar; **Profile** on the device page | The control is available, but the server refuses the change with `403`; the dashboard shows the error and restores the previous profile. |
| **Reserve IP** | Device page, **Network** card | The button is disabled with **Disabled by operator**. |
| **Secondary WAN access** | Device page, **Danger zone** | The control is disabled with **Disabled by operator**. |

Block, unblock, rename, and device type are always available. Block and unblock are limited to 10 requests per minute per client address, shared between them; device type has its own limit of 10 per minute. See [Write gates](/configuration/write-gates/).

## Related pages

- [Profiles and schedules](/guides/profiles-and-schedules/): pause groups of devices.
- [Metrics and charts](/guides/metrics-and-charts/): signal history and roaming.
- [Devices API reference](/reference/api/devices/): every device route.
