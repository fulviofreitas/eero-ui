---
title: Auth API
description: "Sign eero-ui in to an eero account with a one-time code, check the session, and sign out: GET /api/auth/status, POST /api/auth/login, POST /api/auth/verify, and POST /api/auth/logout."
sidebar:
  label: Auth
  order: 1
---

These endpoints live under `/api/auth`. eero-ui holds one eero session for the whole server, and these endpoints create, inspect, and end it. None of them needs an existing session. For the CSRF header, error shapes, and rate limits, see the [REST API overview](/reference/api/overview/).

Signing in takes two steps:

1. Send the account's email address or phone number to [`POST /api/auth/login`](#post-apiauthlogin). The eero cloud sends a verification code to it.
2. Send that code to [`POST /api/auth/verify`](#post-apiauthverify). On success, the server stores the session and every other endpoint starts working.

The session is stored server-side; it is not returned to the caller. Because the server has a single session, signing in or out from any client changes it for every client. That is why all three `POST` endpoints carry the `write` tag.

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `GET` | [`/api/auth/status`](#get-apiauthstatus) | Check whether the server has a working session. | |
| `POST` | [`/api/auth/login`](#post-apiauthlogin) | Request a verification code. | <span class="api-tag api-tag--write">write</span> |
| `POST` | [`/api/auth/verify`](#post-apiauthverify) | Complete sign-in with the code. | <span class="api-tag api-tag--write">write</span> |
| `POST` | [`/api/auth/logout`](#post-apiauthlogout) | Sign out and forget the preferred network. | <span class="api-tag api-tag--write">write</span> |

## Reference

### GET /api/auth/status

Reports whether the server has a working session and, if so, returns details of the signed-in account.

When a session is stored, the handler confirms it by reading the account from the eero cloud:

- No stored session: `authenticated: false`, `reason: "none"`.
- The eero cloud rejects the session: the stored session is cleared, and the response is `authenticated: false`, `reason: "expired"`.
- The account read succeeds: `authenticated: true`, `reason: null`, with the account fields filled in.
- The account read fails for any other reason, such as a network error: `authenticated: true`, `reason: null`, with the account fields `null`.

`preferred_network_id` is reported in every case.

| Property | Value |
|---|---|
| **Auth** | None |
| **Write gate** | None |
| **Rate limit** | None |
| **CSRF header** | Not required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `authenticated` | boolean | Whether the server has a working session. |
| `reason` | string or null | `none`, `expired`, or `null` (see above). |
| `preferred_network_id` | string or null | The network endpoints use when you do not name one. |
| `user_email` | string or null | Account email address. |
| `user_name` | string or null | Account name. |
| `user_phone` | string or null | Account phone number. |
| `user_role` | string or null | Account role. |
| `account_id` | string or null | Account ID. |
| `premium_status` | string or null | Subscription status. |
| `marketing_emails_consent` | boolean or null | Marketing-email consent; change it with [`PUT /api/account/consents`](/reference/api/account/#put-apiaccountconsents). |

```json
{
  "authenticated": true,
  "reason": null,
  "preferred_network_id": "YOUR-NETWORK-ID",
  "user_email": "you@example.com",
  "user_name": "Network owner",
  "user_phone": "+15555550100",
  "user_role": null,
  "account_id": null,
  "premium_status": null,
  "marketing_emails_consent": false
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success; check `authenticated`. |

**Example**

```bash
curl 'http://localhost:8000/api/auth/status'
```

### POST /api/auth/login

<span class="api-tag api-tag--write">write</span>

Starts signing in. The eero cloud sends a verification code to the email address or phone number you give. Then call [`POST /api/auth/verify`](#post-apiauthverify) with the code.

| Property | Value |
|---|---|
| **Auth** | None |
| **Write gate** | None |
| **Rate limit** | `5/minute` per client IP, for this endpoint alone |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `identifier` | string | Yes | The account's email address or phone number. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud accepted the request. |
| `message` | string | `Verification code sent. Check your email or phone.` or `Failed to initiate login. Please try again.` |

```json
{
  "success": true,
  "message": "Verification code sent. Check your email or phone."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `401` | `Authentication failed. Please check your credentials.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | FastAPI validation error, for example a missing `identifier`. |
| `429` | `Rate limit exceeded: 5 per 1 minute` (eero-ui's limiter, `error` key). |
| `503` | `Network error. Please check your connection.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/auth/login' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"identifier": "you@example.com"}'
```

### POST /api/auth/verify

<span class="api-tag api-tag--write">write</span>

Completes signing in with the verification code from [`POST /api/auth/login`](#post-apiauthlogin). On success the server stores the session.

If the session works but could not be saved to disk, the response has `session_persisted: false` and a different message: you are signed in now, but you will be signed out the next time the server restarts. Check that the directory holding the session file is writable.

| Property | Value |
|---|---|
| **Auth** | None |
| **Write gate** | None |
| **Rate limit** | `5/minute` per client IP, for this endpoint alone |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `code` | string | Yes | The verification code. |

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether sign-in succeeded. |
| `message` | string | `Login successful!`; `Login successful, but the session could not be saved and will not survive a restart.`; or `Verification failed. Please try again.` |
| `preferred_network_id` | string or null | The preferred network after sign-in; `null` when `success` is `false`. |
| `session_persisted` | boolean | `false` only when sign-in succeeded but the session was not saved. |

```json
{
  "success": true,
  "message": "Login successful!",
  "preferred_network_id": "YOUR-NETWORK-ID",
  "session_persisted": true
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success` and `session_persisted`. |
| `401` | `Invalid verification code. Please try again.` |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |
| `422` | FastAPI validation error, for example a missing `code`. |
| `429` | `Rate limit exceeded: 5 per 1 minute` (eero-ui's limiter, `error` key). |
| `503` | `Network error. Please check your connection.` |
| `402` `403` `404` `409` `422` `429` `502` `503` | Other errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/auth/verify' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"code": "123456"}'
```

### POST /api/auth/logout

<span class="api-tag api-tag--write">write</span>

Signs out. The handler first deletes the saved preferred network and clears the in-memory preference, so the next account to sign in does not inherit it. Then it asks the eero cloud to end the session.

If that call fails for any reason, the response is still `200` with `success: true` and the message `Logged out locally.`

| Property | Value |
|---|---|
| **Auth** | None |
| **Write gate** | None |
| **Rate limit** | None |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body:** None.

**Response**

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success; always `true` with `Logged out locally.` |
| `message` | string | `Logged out successfully.` or `Logged out locally.` |

```json
{
  "success": true,
  "message": "Logged out successfully."
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed. |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/auth/logout' \
  -H 'X-Requested-With: eero-ui'
```
