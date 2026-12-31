---
title: Eeros
description: Check every eero in the mesh from the eero-ui Eeros page, then open one to see its status, radios, ports, and connections, turn its status light on or off, set the brightness, reboot it, and run gated rename, node, and port actions.
---

The **Eeros** page lists every eero in the mesh. Each eero's page shows its status, hardware, radios, ports, and connections, and holds the actions for that one eero.

![The Eeros page: a table with each eero's location and role, model, IP address, clients, uplink, upstream eero, mesh quality, firmware, status light and status](../../../../screenshots/readme/eeros--dark--1440.png)

## Eero table

The table lists every eero, sorted by location, with these columns: **Eero** (location and role), **Model**, **IP address**, **Clients**, **Uplink**, **Upstream**, **Mesh quality**, **Firmware**, **LED**, and **Status**. Click a column header to sort by it, and click an eero's name to open its page.

**Uplink** is how the eero reaches the mesh: **Wired · internet** for the gateway, **Wired backhaul**, **Wireless backhaul** with the radio band (for example **Wireless backhaul · 6 GHz**), or **Unknown backhaul** when the eero reports neither. **Upstream** is the eero it connects through, as a link to that eero's page: **—** on the gateway, and **Unknown** when eero-ui can't identify the parent with certainty, for example when two eeros share the reported name. **Mesh quality** shows the bars eero reports, which is 5 on a wired backhaul too.

- Click **Refresh** to reload the list from the eero cloud.
- Click **Export** and choose **CSV**, **JSON**, or **YAML** to download the list.
- For **Detailed**, **Compact**, and **List** views and the **Columns** menu, see [Table views](/guides/dashboard/#table-views).

## Eero page

The header shows the eero's location, its role badge, and its status, followed by the model and MAC address. The header actions are **Rename**, **Reboot**, and **More** (**Refresh**).

![An eero page: the header with Rename, Reboot and More, then the Status, Connected clients, Network, Hardware, Lights and History cards](../../../../screenshots/readme/eero-detail--dark--1440.png)

The cards below it are:

| Card | Shows |
|---|---|
| **Status** | **Status**, **Uplink**, **Upstream** (not on the gateway), **Downstream** (the eeros that connect through this one), **Mesh quality**, **Heartbeat**, and **Firmware update** |
| **Connected clients** | **Total**, **Wireless**, and **Wired** clients, whether it **Provides Wi-Fi**, and its **Wi-Fi bands** |
| **Network** | **IP address**, **MAC address**, **Serial number**, other MAC addresses, and the network |
| **Hardware** | **Model**, **Model number**, **Firmware**, **Power source**, **Power saving** |
| **Lights** | The **Status light** switch and its **Brightness** |
| **History** | **Uptime**, **Last heartbeat**, **Last reboot**, **Joined network** |
| **System** | **State**, **ISP**, **Auto provisioned**, **Retrograde capable**, and other reported facts |
| **Wi-Fi radios** and **IPv6 addresses** | The eero's radio identifiers per band, and its IPv6 addresses when it has any |
| **Connections** | The devices and eeros connected to this eero, with **Device**, **Connection**, **Band or port**, and **Link** |
| **Ethernet ports** | Each port's link state and speed, what it connects to, and the port actions |
| **Data usage** | This eero's data usage; needs an eero Plus subscription |
| **Technical** | The eero ID and network ID |
| **Danger zone** | **Reboot eero** and **Node action** |

## Control the status light

These controls are always available and apply at once.

- **Turn the light on or off:** use the **Status light** switch in the **Lights** card. The switch changes immediately and flips back if the request fails.
- **Set the brightness:** drag the **Brightness** slider, from 0 to 100 percent. eero-ui sends the value 300 milliseconds after you stop dragging, then shows the brightness that the eero reports back, which can differ slightly from the value you chose. Brightness changes are limited to 10 per minute per client address.

## Reboot one eero

1. Click **Reboot** in the header, or **Reboot** next to **Reboot eero** in the **Danger zone**.
2. In the **Reboot Eero** dialog, click **Reboot**.

Only this eero restarts. The devices connected to it are offline until it's back, usually within a few minutes. On the gateway eero, the **Danger zone** warns **This is the gateway**: rebooting or power-cycling it drops the internet for the whole network for a short time.

Reboot isn't gated and has no rate limit. Check that you picked the right eero before you confirm.

## Gated eero actions

These actions need `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true`. With the flag off, their controls are disabled and marked **Disabled by operator**. Each one opens a confirmation that says the action is not verified end to end. See [Write gates](/configuration/write-gates/).

### Rename an eero

1. Click **Rename** in the header.
2. Enter the new **Location**, and click **Save**.
3. In the **Rename Eero** dialog, click **Rename**.

The location is the eero's descriptive name, shown across eero-ui and in the eero app. If the name doesn't change, eero-ui reports **No changes to apply.**

### Run a node action

**Node action**, in the **Danger zone**, carries **Restarts network**. Choose one of these actions and click **Run**:

- **Power-cycle all ports**: power-cycles every Ethernet port on this eero. Wired clients on it drop while the ports renegotiate.
- **Power-cycle all ports and reboot**: does the same, then reboots this eero.

Node actions and port actions share a limit of 2 per minute per client address.

### Run a port action

Each tile in **Ethernet ports** is marked **Not verified** and has its own action list: **Enable data**, **Disable data**, **Enable PoE**, **Disable PoE**, **Enable port**, **Disable port**, **Restart power**, **Enable port security**, and **Disable port security**. Choose one, click **Run**, and confirm in the **Run Port Action** dialog.

Disabling data, PoE, or the port can disconnect whatever is plugged into it. eero-ui refuses to disable data, PoE, or the port on the gateway's WAN or uplink port, because that would disconnect the whole network; the tile shows the reason.

## Related pages

- [Dashboard and networks](/guides/dashboard/#topology-map): see the eeros on the topology map.
- [Network settings](/guides/network-settings/): settings that apply to every eero, such as firmware updates.
- [Eeros API reference](/reference/api/eeros/): every eero route.
