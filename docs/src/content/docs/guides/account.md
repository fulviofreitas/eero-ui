---
title: Account
description: Read your eero account details on the eero-ui Account page, change the account name and marketing e-mail consent with EERO_DASHBOARD_EXPERIMENTAL_WRITES, and change the account e-mail or phone number, which also needs EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES.
---

The **Account** page shows the eero account that the server is signed in to, and holds the writes that change that account. To open it, choose **Account** in the user menu at the right of the top bar. The page header reads **Your eero account · signed in as** followed by the account's e-mail address.

:::caution[This is the eero account, not an eero-ui user]
eero-ui has one server-side session for everyone. Whoever can open this page acts as the eero account owner, and every change here is sent to eero and applies to the account everywhere, including the eero app. See [Authentication](/configuration/authentication/#no-per-browser-session).
:::

## What the page shows

- **Profile**: the account's **Name**, **E-mail**, **Phone**, and **Role**. Facts that eero doesn't report are left out. If eero reports none, the card says **eero has not shared your profile details yet.**
- **Session**: how many **Networks** the account has, with the network name when there is one, and the **Account ID**.

The **Session** row in that card reads **Kept on the server; this browser holds only a secure cookie**. The first half is accurate: the eero session lives only on the server. The second half isn't: eero-ui sets no cookie, and the browser holds nothing that identifies a session.

## What you can change

The **Account details** card, **Changes are sent to eero**, has four rows. Each is marked **Not verified**: the write isn't verified end to end against the eero cloud, and its confirmation dialog says so.

| Row | Needs | Confirmation |
|---|---|---|
| **Name** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` | **Update Name** |
| **Marketing e-mails** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` | **Update Marketing Consent** |
| **Change e-mail** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` and `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true` | **Change E-mail** |
| **Change phone** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` and `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true` | **Change Phone Number** |

With `EERO_DASHBOARD_EXPERIMENTAL_WRITES` off, the rows show no controls, and the card ends with **Disabled by operator — set `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true` to enable.**

All account writes share a limit of 10 requests per minute per client address. None of them restarts your network.

### Change the account name

The name is shown to other members of your networks.

1. Under **Name**, enter the new name in **Display name**. It must be 1 to 64 characters.
2. Click **Save**.
3. In the **Update Name** dialog, click **Save**.

### Change marketing e-mail consent

The **Marketing e-mails** row shows **Opted in**, **Opted out**, or **Unknown**.

1. Click **Opt in** or **Opt out**.
2. In the **Update Marketing Consent** dialog, click **Opt In** or **Opt Out**.

## Change the account e-mail or phone number

The e-mail address and phone number are what eero uses to sign you in and to recover the account. A mistake here can lock the owner out of the eero account, and anyone who can reach eero-ui could move the account to an address they control. For that reason, these writes need a second flag, `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true`, in addition to `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true`. Turn both on only for as long as you need them. See [Write gates](/configuration/write-gates/).

The dashboard can't tell whether the second flag is on. If it's off, the controls still appear, and the server refuses the change with `403` and `"type": "account_identity_disabled"`. The card then shows **Disabled by operator — set EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true to enable, in addition to EERO_DASHBOARD_EXPERIMENTAL_WRITES. One eero-ui session is the whole eero account.**

Each change has two steps: you request it, and then you confirm it with a code that eero sends to the new address or number. Nothing changes until you enter the code.

### Change the e-mail address

1. Under **Change e-mail**, enter the address in **New e-mail address**, for example `you@example.com`, and click **Change**.
2. In the **Change E-mail** dialog, read the warning **This changes the credential eero uses to identify and recover your account.**, and click **Continue**.
3. eero sends a code to the new address. Enter it in **Verification code**, and click **Verify**.

To abandon the change before you verify it, click **Cancel**.

### Change the phone number

1. Under **Change phone**, optionally choose your country in **Country…** to fill in the dialing code.
2. Enter the number in **New phone number**, for example `+15555550100`. It must be 7 to 15 digits, optionally starting with `+`.
3. Click **Change**, and then **Continue** in the **Change Phone Number** dialog.
4. eero sends a code by SMS to the new number. Enter it in **Verification code**, and click **Verify**.

To abandon the change before you verify it, click **Cancel**.

Verification codes are 4 to 8 digits. The server rejects a malformed address, number, or code with `422` before it contacts the eero cloud.

## Related pages

- [Authentication](/configuration/authentication/): how the server's eero session works, and how to sign out.
- [Write gates](/configuration/write-gates/): both account flags.
- [Account API reference](/reference/api/account/): every account route.
