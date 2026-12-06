---
title: Quick start
description: Start the eero-ui container, sign in with your eero email or phone number and a one-time code, choose a network, and find your way around the sidebar, top bar, search, and keyboard shortcuts.
---

Start eero-ui, sign in with your eero account, and take a first look around. This takes a few minutes and needs Docker and your phone or email inbox for the one-time code.

## Before you begin

- Install Docker.
- Have the email address or phone number of an eero account that owns or administers the network.
- Decide who can reach port 8000. Anyone who can reach it controls the signed-in eero account. See [Security](/reference/security/).

## Start and sign in

1. Start the container:

   ```bash
   docker run -d --name eero-ui -p 8000:8000 \
     -v eero-data:/data \
     -e EERO_DASHBOARD_SESSION_SECRET="$(openssl rand -hex 32)" \
     ghcr.io/fulviofreitas/eero-ui:latest
   ```

   For Docker Compose, `start.sh`, and setups without Docker, see [Installation](/installation/).

2. Open `http://localhost:8000` in a browser. With no stored session, the dashboard opens the **Sign in** page.

3. In **E-mail or phone**, enter the email address or phone number of your eero account, for example `you@example.com` or `+15555550100`, and then click **Send code**. eero sends a one-time code to that address or number.

4. On the **Enter your code** page, type the code into **Verification code**, and then click **Verify and sign in**. If the code is wrong, the field shows **Code not accepted**; request a new code with **Use a different account** if you need to start over.

   The sign-in and verification requests are each limited to 5 attempts per minute per client address.

5. The dashboard opens. If your account has more than one network, eero-ui selects the network last chosen in this browser, or the first network in the list. To change it, use the network switcher in the top bar.

The server now holds the eero session in its credential file on the `eero-data` volume. You stay signed in across container restarts and image updates until you sign out or the eero cloud ends the session. For the details, see [Authentication and sessions](/configuration/authentication/).

:::note
The session belongs to the server, not to your browser. Every browser that opens the dashboard is signed in as the same eero account, and signing out from any browser signs the server out.
:::

## Tour the dashboard

![The eero-ui dashboard in the dark theme: the grouped sidebar on the left, the top bar with breadcrumbs, network switcher and search, and the Internet, Devices, Eeros and Profiles cards above the speed test and connected-clients chart](../../../../screenshots/readme/dashboard--dark--1440.png)

### Sidebar

The sidebar groups every page into three sections:

| Group | Pages |
|---|---|
| **Monitor** | **Dashboard**, **Topology**, **Diagnostics**, **Roaming** |
| **Inventory** | **Devices**, **Eeros**, **Profiles**, each with a count |
| **Configure** | **Network settings**, **Account** |

**Diagnostics**, **Roaming**, and **Network settings** belong to the selected network, so they appear once a network is selected. The sidebar footer shows the eero-ui and eero-api versions. Below 1024 px wide, the sidebar becomes a drawer that you open with the menu button in the top bar.

### Top bar

From left to right, the top bar shows:

- **Breadcrumbs** for the current page.
- **The network switcher**, with the selected network's name and status. While a settings change that restarts the network is being sent, the status reads **Applying…**.
- **Search**, labeled **Search devices, settings, actions…**. It opens global search.
- **The theme button**, to switch between the light and dark themes.
- **The user menu**, with **Account**, **Keyboard shortcuts**, and **Sign out**.

### Search and keyboard shortcuts

Press `⌘K` on macOS or `Ctrl+K` elsewhere, or `/`, to open global search. It finds devices, eeros, profiles, networks, pages, and individual settings such as the Wi-Fi password, DHCP, or UPnP, and opens the page that holds them. Search only navigates; it never changes anything.

Press `?` to see every keyboard shortcut. For the full list, see [Search and keyboard shortcuts](/guides/dashboard/#search-and-keyboard-shortcuts).

## Next steps

- [Dashboard and networks](/guides/dashboard/): the dashboard cards, speed tests, the network switcher, and the topology map.
- [Devices](/guides/devices/): filter, rename, block, and export devices.
- [Write gates](/configuration/write-gates/): find out why some controls show **Disabled by operator**, and how to turn them on.
- [Network settings](/guides/network-settings/): change settings safely, including the ones that restart every eero.
