---
title: Account API
description: "Change the signed-in eero account's name, email address, phone number, and marketing-email consent, and read the SMS country list: PUT /api/account/name, PUT /api/account/email, POST /api/account/email/verify, PUT /api/account/phone, POST /api/account/phone/verify, PUT /api/account/consents, and GET /api/account/sms-countries."
sidebar:
  label: Account
  order: 14
---

These endpoints live under `/api/account` and act on the eero account that eero-ui is signed in to, not on a network. Every endpoint needs a session. To read the account's current details, use [`GET /api/auth/status`](/reference/api/auth/#get-apiauthstatus).

Every write here is gated by `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. The email and phone endpoints are also gated by `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES`; the experimental gate is checked first. All six writes share one rate-limit bucket: `10/minute` per client IP, scope `account_writes`. None of them retries on failure, and none of them echoes the submitted value back. For the CSRF header, error shapes, and rate limits, see the [REST API overview](/reference/api/overview/).

:::danger[You can lock yourself out]
The email address or phone number on the account is what you sign in with. Changing it changes the identifier that [`POST /api/auth/login`](/reference/api/auth/#post-apiauthlogin) expects next time. A change starts with `PUT` and takes effect only after you confirm it with the code sent to the new address or number.
:::

## Endpoints

| Method | Path | Summary | Tags |
|---|---|---|---|
| `PUT` | [`/api/account/name`](#put-apiaccountname) | Set the account's display name. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/account/email`](#put-apiaccountemail) | Start an email address change. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/account/email/verify`](#post-apiaccountemailverify) | Confirm an email address change. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/account/phone`](#put-apiaccountphone) | Start a phone number change. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `POST` | [`/api/account/phone/verify`](#post-apiaccountphoneverify) | Confirm a phone number change. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `PUT` | [`/api/account/consents`](#put-apiaccountconsents) | Set the marketing-email consent. | <span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span> |
| `GET` | [`/api/account/sms-countries`](#get-apiaccountsms-countries) | Read the SMS country list. | <span class="api-tag api-tag--auth">session required</span> |

## Write response

Every write on this page returns only whether the eero cloud reported success:

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the eero cloud reported success. |

```json
{
  "success": true
}
```

## Reference

### PUT /api/account/name

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Sets the account's display name. Surrounding whitespace is stripped before the name is checked and sent.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `account_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | 1 to 64 characters after stripping whitespace, with no control or format characters. Unknown fields are ignored. |

**Response:** the [write response](#write-response).

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | `name must be 1-64 characters.`; `name is invalid.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/account/name' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"name": "Network owner"}'
```

### PUT /api/account/email

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Starts changing the account's email address. The new address does not take effect until you confirm it with [`POST /api/account/email/verify`](#post-apiaccountemailverify). The address is checked only for a basic shape: exactly one `@`, no whitespace, and a dot in the part after the `@`.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` and `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `account_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `email` | string | Yes | New email address. Unknown fields are ignored. |

**Response:** the [write response](#write-response).

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`); `This write is disabled. Set EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true to enable it.` (`type: account_identity_disabled`). |
| `422` | `email is not a valid address.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/account/email' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"email": "you@example.com"}'
```

### POST /api/account/email/verify

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Confirms a pending email address change with the verification code sent to the new address.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` and `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `account_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `code` | string | Yes | Verification code, 4 to 8 digits. Unknown fields are ignored. |

**Response:** the [write response](#write-response).

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`); `This write is disabled. Set EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true to enable it.` (`type: account_identity_disabled`). |
| `422` | `code must be 4-8 digits.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/account/email/verify' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"code": "123456"}'
```

### PUT /api/account/phone

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Starts changing the account's phone number. The new number does not take effect until you confirm it with [`POST /api/account/phone/verify`](#post-apiaccountphoneverify). The number is checked only for shape (7 to 15 digits, optionally prefixed with `+`) and is sent unchanged.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` and `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `account_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `phone` | string | Yes | New phone number: 7 to 15 digits, optionally prefixed with `+`, with no spaces or punctuation. Unknown fields are ignored. |

**Response:** the [write response](#write-response).

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`); `This write is disabled. Set EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true to enable it.` (`type: account_identity_disabled`). |
| `422` | `phone must be 7-15 digits, optionally prefixed with '+'.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/account/phone' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"phone": "+15555550100"}'
```

### POST /api/account/phone/verify

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Confirms a pending phone number change with the verification code sent to the new number.

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` and `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `account_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `code` | string | Yes | Verification code, 4 to 8 digits. Unknown fields are ignored. |

**Response:** the [write response](#write-response).

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`); `This write is disabled. Set EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true to enable it.` (`type: account_identity_disabled`). |
| `422` | `code must be 4-8 digits.`; or a FastAPI validation error. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X POST 'http://localhost:8000/api/account/phone/verify' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"code": "123456"}'
```

### PUT /api/account/consents

<span class="api-tag api-tag--auth">session required</span> <span class="api-tag api-tag--write">write</span> <span class="api-tag api-tag--unverified">experimental write</span>

Sets whether the account agrees to receive marketing email from eero. The current value is `marketing_emails_consent` in [`GET /api/auth/status`](/reference/api/auth/#get-apiauthstatus).

| Property | Value |
|---|---|
| **Auth** | Session required |
| **Write gate** | `EERO_DASHBOARD_EXPERIMENTAL_WRITES` |
| **Rate limit** | `10/minute` per client IP, scope `account_writes` |
| **CSRF header** | Required |
| **Success status** | `200 OK` |

**Path parameters:** None.

**Query parameters:** None.

**Request body**

| Field | Type | Required | Description |
|---|---|---|---|
| `marketing_emails` | boolean | Yes | `true` to opt in, `false` to opt out. Unknown fields are ignored. |

**Response:** the [write response](#write-response).

**Status codes**

| Status | Meaning |
|---|---|
| `200` | The request completed; check `success`. |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` (with `reason: expired`). |
| `403` | `Missing or invalid X-Requested-With header.` (`type: csrf`); `This write is disabled. Set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable it.` (`type: experimental_disabled`). |
| `422` | FastAPI validation error, for example a missing or non-boolean `marketing_emails`. |
| `429` | `Rate limit exceeded: 10 per 1 minute` (eero-ui's limiter, `error` key). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl -X PUT 'http://localhost:8000/api/account/consents' \
  -H 'X-Requested-With: eero-ui' \
  -H 'Content-Type: application/json' \
  -d '{"marketing_emails": false}'
```

### GET /api/account/sms-countries

<span class="api-tag api-tag--auth">session required</span>

Returns the eero cloud's list of countries for SMS phone numbers. The entries are passed through unchanged, so their fields are whatever the eero cloud returns.

| Property | Value |
|---|---|
| **Auth** | Session required |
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
| `countries` | array of objects | The eero cloud's `countries` list; empty when it is not a list. |

```json
{
  "countries": []
}
```

**Status codes**

| Status | Meaning |
|---|---|
| `200` | Success. |
| `401` | `Not authenticated. Please log in first.`; or `Session expired. Please log in again.` (with `reason: expired`). |
| `402` `403` `404` `409` `422` `429` `502` `503` | Errors from the eero cloud. See [eero cloud errors](/reference/api/overview/#eero-cloud-errors). |

**Example**

```bash
curl 'http://localhost:8000/api/account/sms-countries'
```
