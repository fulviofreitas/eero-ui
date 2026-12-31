---
title: Profiles and schedules
description: Create and delete eero profiles in eero-ui, add scheduled pauses and a bedtime schedule, pause or resume a profile's internet, and manage per-profile content filtering, with the writes that need EERO_DASHBOARD_EXPERIMENTAL_WRITES.
---

A _profile_ groups devices, usually by person, so you can pause their internet together or on a schedule. eero-ui shows every profile on the **Profiles** page; each profile's page holds its devices, schedules, and filtering.

## What's always available and what's gated

| Always available | Needs `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` |
|---|---|
| Create a profile | Rename a profile |
| Delete a profile | Pause or resume a profile's internet |
| Create, edit, and delete schedules | Assign devices to a profile |
| Clear all schedules | Content filter domains for the profile |
| Add a bedtime schedule | Content categories |
| | Blocked applications |

Some gated controls on these pages, **Rename** and **Pause internet** or **Resume internet**, stay clickable when the flag is off. The server refuses them with `403` and `"type": "experimental_disabled"`, and the page shows the error and restores the previous state. The filtering cards show **Disabled by operator — set `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` to enable.** instead of their controls. See [Write gates](/configuration/write-gates/).

Every profile write, gated or not, is limited to 10 requests per minute per client address. The counter is shared across all profile writes and with other writes in the same limit group, such as power-saving schedules and most gated network writes.

## Profiles page

The table lists each profile, sorted by name, with **Profile**, **Devices**, **Online**, **Status** (**Active** or **Paused**), and a **Pause internet** or **Resume internet** button. Device counts count each device once, so a profile never reports more devices than the network has.

The page header has **Export** (**CSV**, **JSON**, or **YAML**), **Refresh**, and **New profile**.

### Create a profile

1. Click **New profile**.
2. In the **New Profile** dialog, enter a **Profile name**, for example `Kids`.
3. Click **Create profile**.

The new profile has no devices. Add devices from the device table's **Assign to profile** bulk action or from a device's **Profile** field; both need the experimental flag. See [Devices](/guides/devices/).

## Profile page

Click a profile's name to open its page. The header shows the profile name, its status, and how many of its devices are online, with **Rename**, **Pause internet** or **Resume internet**, and **More** (**Refresh**).

While a profile is paused, the page shows **Internet access paused**: every device in the profile is blocked from the internet until you resume it.

### Devices

The **Devices** card lists the profile's devices with **Device**, **IP address**, **Connection**, and **Status**. Each row has a **Pause** or **Resume** button for that one device.

Pausing one device here blocks it, the same write as **Block** on the **Devices** page, and resuming it unblocks it. Both are always available and ask for confirmation first.

### Pause or resume the whole profile

Click **Pause internet** to block every device in the profile, or **Resume internet** to restore access. The button changes at once and reverts if the request fails. No confirmation opens. This write is gated.

### Rename a profile

Click **Rename**, enter the new name in the **Rename Profile** dialog, and click **Save**. This write is gated.

### Delete a profile

1. In the **Danger zone**, click **Delete profile**.
2. In the **Delete Profile** dialog, click **Delete**.

The profile and its schedules are removed. Its devices stay on the network without a profile.

## Schedules

A schedule pauses the profile's internet during set hours on chosen days. The **Schedules** card lists the profile's schedules with **Name**, **Days**, **Time**, and **Status**, and has **Clear all**, **Add bedtime**, and **Add schedule**. All schedule writes are always available. The list shows the server's state after each change; nothing is shown before the eero cloud confirms it.

### Add a schedule

1. Click **Add schedule**.
2. In the **Add Schedule** dialog, fill in the fields:
   - **Name**: a label for the schedule.
   - **Days**: the days it applies to.
   - **Start** and **End**: the time the pause starts and ends.
   - **Enabled**: clear it to save the schedule without applying it.
3. Click **Save**.

To change a schedule, choose **Edit…** in its row menu, edit it in the **Edit Schedule** dialog, and click **Save**. An edit reads the schedule, applies your changes, and writes it back, so two people editing the same schedule at once can overwrite each other's changes.

### Add a bedtime schedule

Click **Add bedtime**, and then **Add Bedtime** in the dialog. eero-ui adds a nightly pause from 22:00 to 07:00, every day.

### Delete schedules

- To delete one schedule, choose **Delete…** in its row menu, and confirm with **Delete** in the **Delete Schedule** dialog.
- To delete every schedule on the profile, click **Clear all**, and then **Clear All** in the **Clear All Schedules** dialog.

## Filtering

The **Filtering** section groups three cards that need an eero Plus subscription on the network, and all three writes are gated. With the flag on, the section warns **Filtering writes are not verified**: their effect on the network isn't characterized, including whether eeros restart. Each change asks for confirmation and is read back afterwards.

| Card | What it does |
|---|---|
| **Content filter** | Allow or block one domain for profiles |
| **Content categories** | Turn the profile's content categories on or off |
| **Blocked applications** | Block an application by its identifier, or remove a block |

Content categories can only change while DNS policies are turned on for the network. Otherwise, the server answers `409` with `"type": "dns_policies_disabled"` and `DNS policies are not enabled on this network, so content filters cannot be changed.`

The network-wide **Content filter**, with domains allowed or blocked for every device, is under **DNS & filtering** in the network settings. See [Network settings](/guides/network-settings/#dns--filtering).

## Insights and data usage

**Insights and data usage** shows profile insights and data usage when the network has an eero Plus subscription. Without one, the cards show a short locked row instead.

## Related pages

- [Devices](/guides/devices/): assign devices to profiles, and block or unblock them.
- [Write gates](/configuration/write-gates/): turn on the gated profile writes.
- [Profiles API reference](/reference/api/profiles/): every profile and schedule route.
