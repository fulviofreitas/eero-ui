<!--
  AccountCard

  Account page: the current account's
  name/email/phone/role (read from `authStore`, which already carries them
  from `GET /auth/status`), plus the account-profile write controls:

  - Name and marketing-email consent: unverified, non-settings writes, gated on
  `EERO_DASHBOARD_EXPERIMENTAL_WRITES` via `ExperimentalGate`.
  - E-mail and phone changes: gated the same way AND, independently
    server-side, on `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES` - the frontend
    has no entitlement flag for the second gate (there isn't one; one
    eero-ui session is the whole eero account, lessons-learned.md), so a 403
    `account_identity_disabled` is caught here and rendered as a dedicated
    note naming the env var, rather than a generic error toast. Two-step UI:
    request the change, then enter the verification code.

  Every write goes through a `ConfirmDialog` naming "not verified end-to-end", and each write row
  carries the "Not verified" tag. The Profile and Session cards leave out facts eero did not
  report (no "—" rows, no "None" role badge); the role is plain text.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { accountStore, authStore, networksStore, uiStore } from '$stores';
	import { ApiClientError } from '$api/client';
	import Card from '$components/common/Card.svelte';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import Button from '$components/common/Button.svelte';
	import SettingRow from '$components/common/SettingRow.svelte';
	import { statusLabel } from '$components/common/StatusBadge.svelte';
	import { experimentalWrites } from '#lib/stores/entitlements.js';

	let account = $derived($authStore);
	let writeState = $derived($accountStore);

	let nameValue = $state('');
	/** True once the operator has typed into the Name input - stops re-seeding from `authStore`. */
	let nameTouched = $state(false);
	let emailValue = $state('');
	let emailCode = $state('');
	let phoneValue = $state('');
	let phoneCode = $state('');
	let selectedDialCode = $state('');

	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';
	const IDENTITY_DETAIL =
		'This changes the credential eero uses to identify and recover your account.';
	const ACCOUNT_IDENTITY_NOTE =
		'Disabled by operator — set EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES=true to enable, in addition to EERO_DASHBOARD_EXPERIMENTAL_WRITES. One eero-ui session is the whole eero account.';

	let identityDisabledNote = $state<string | null>(null);

	/** eero reports no role as "none"/"unknown" (or nothing): treat those as unknown, not a role. */
	const UNKNOWN_VALUES = new Set(['', 'none', 'null', 'unknown', 'n/a']);
	function known(value: string | null | undefined): string | null {
		const text = value?.trim() ?? '';
		return UNKNOWN_VALUES.has(text.toLowerCase()) ? null : text;
	}

	// Profile and Session facts: a row whose value is unknown is left out rather than shown as "—".
	let profileFacts = $derived(
		[
			{ label: 'Name', value: known(account.userName), mono: false },
			{ label: 'E-mail', value: known(account.userEmail), mono: false },
			{ label: 'Phone', value: known(account.userPhone), mono: false },
			{
				label: 'Role',
				value: known(account.userRole) ? statusLabel(account.userRole!) : null,
				mono: false
			}
		].filter((fact) => fact.value !== null)
	);
	let networksFact = $derived.by(() => {
		const networks = $networksStore.networks;
		if (networks.length === 0) return null;
		return networks.length === 1 && networks[0].name
			? `${networks.length} · ${networks[0].name}`
			: String(networks.length);
	});
	let sessionFacts = $derived(
		[
			{
				label: 'Session',
				value: 'Kept on the server; this browser holds only a secure cookie',
				mono: false
			},
			{ label: 'Networks', value: networksFact, mono: false },
			{ label: 'Account ID', value: known(account.accountId), mono: true }
		].filter((fact) => fact.value !== null)
	);

	let consentLabel = $derived(
		account.marketingEmailsConsent === null
			? 'Unknown'
			: account.marketingEmailsConsent
				? 'Opted in'
				: 'Opted out'
	);

	// `authStore.checkStatus()` may still be in flight when this component mounts (e.g. a direct
	// navigation to /account), so the Name input is re-seeded whenever `userName` resolves/changes,
	// as long as the operator has not started typing.
	$effect(() => {
		if (!nameTouched) {
			nameValue = account.userName ?? '';
		}
	});

	onMount(() => {
		accountStore.fetchSmsCountries();
	});

	function countryLabel(country: Record<string, unknown>): string {
		const name = country.name ?? country.country ?? country.label;
		return typeof name === 'string' ? name : JSON.stringify(country);
	}

	function countryDialCode(country: Record<string, unknown>): string {
		const code = country.dial_code ?? country.calling_code ?? country.code;
		return typeof code === 'string' || typeof code === 'number' ? String(code) : '';
	}

	function applyDialCode() {
		if (!selectedDialCode) return;
		const prefix = selectedDialCode.startsWith('+') ? selectedDialCode : `+${selectedDialCode}`;
		if (!phoneValue.startsWith(prefix)) {
			phoneValue = prefix;
		}
	}

	async function handleIdentityError(err: unknown, fallback: string): Promise<void> {
		if (err instanceof ApiClientError && err.type === 'account_identity_disabled') {
			identityDisabledNote = ACCOUNT_IDENTITY_NOTE;
			return;
		}
		uiStore.error(err instanceof Error ? err.message : fallback);
	}

	function requestSetName() {
		const name = nameValue.trim();
		if (!name) return;
		uiStore.confirm({
			title: 'Update Name',
			message: `Set account name to "${name}"?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Save',
			onConfirm: async () => {
				try {
					await accountStore.setName(name);
					uiStore.success('Account name updated');
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to update name');
				}
			}
		});
	}

	function requestToggleConsent() {
		const next = !account.marketingEmailsConsent;
		uiStore.confirm({
			title: 'Update Marketing Consent',
			message: `${next ? 'Opt in to' : 'Opt out of'} marketing e-mails?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: next ? 'Opt In' : 'Opt Out',
			onConfirm: async () => {
				try {
					await accountStore.setConsents(next);
					uiStore.success('Marketing consent updated');
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to update consent');
				}
			}
		});
	}

	function requestEmailChange() {
		const email = emailValue.trim();
		if (!email) return;
		identityDisabledNote = null;
		uiStore.confirm({
			title: 'Change E-mail',
			message: `Start an e-mail change to "${email}"?`,
			details: [NOT_VERIFIED_DETAIL, IDENTITY_DETAIL],
			confirmText: 'Continue',
			danger: true,
			onConfirm: async () => {
				try {
					await accountStore.requestEmailChange(email);
					uiStore.success('Verification code sent to the new e-mail address');
				} catch (err) {
					await handleIdentityError(err, 'Failed to start e-mail change');
				}
			}
		});
	}

	async function submitEmailCode() {
		const code = emailCode.trim();
		if (!code) return;
		try {
			await accountStore.verifyEmailChange(code);
			emailValue = '';
			emailCode = '';
			uiStore.success('E-mail address updated');
		} catch (err) {
			await handleIdentityError(err, 'Failed to verify e-mail change');
		}
	}

	function requestPhoneChange() {
		const phone = phoneValue.trim();
		if (!phone) return;
		identityDisabledNote = null;
		uiStore.confirm({
			title: 'Change Phone Number',
			message: `Start a phone-number change to "${phone}"?`,
			details: [NOT_VERIFIED_DETAIL, IDENTITY_DETAIL],
			confirmText: 'Continue',
			danger: true,
			onConfirm: async () => {
				try {
					await accountStore.requestPhoneChange(phone);
					uiStore.success('Verification code sent to the new phone number');
				} catch (err) {
					await handleIdentityError(err, 'Failed to start phone change');
				}
			}
		});
	}

	async function submitPhoneCode() {
		const code = phoneCode.trim();
		if (!code) return;
		try {
			await accountStore.verifyPhoneChange(code);
			phoneValue = '';
			phoneCode = '';
			uiStore.success('Phone number updated');
		} catch (err) {
			await handleIdentityError(err, 'Failed to verify phone change');
		}
	}
</script>

<!--
  Two cards: Profile (read-only facts) and Account details (the write rows). Write controls
  render only when the experimental-writes gate is open; otherwise one operator note explains why.
-->
{#snippet facts(list: { label: string; value: string | null; mono: boolean }[])}
	<dl class="kv">
		{#each list as fact (fact.label)}
			<div>
				<dt>{fact.label}</dt>
				<dd class:mono={fact.mono}>{fact.value}</dd>
			</div>
		{/each}
	</dl>
{/snippet}

<div class="grid">
	<Card title="Profile" class="span-6">
		{#if profileFacts.length > 0}
			{@render facts(profileFacts)}
		{:else}
			<p class="t-meta">eero has not shared your profile details yet.</p>
		{/if}
	</Card>

	<Card title="Session" class="span-6">
		{@render facts(sessionFacts)}
	</Card>

	<Card title="Account details" meta="Changes are sent to eero" flush class="span-12">
		<div class="setting-list">
			<SettingRow
				label="Name"
				help="Shown to other members of your networks."
				safety={['unverified']}
			>
				{#snippet control()}
					{#if $experimentalWrites}
						<form
							class="input-group form-col"
							onsubmit={(e) => (e.preventDefault(), requestSetName())}
						>
							<input
								class="input"
								type="text"
								bind:value={nameValue}
								oninput={() => (nameTouched = true)}
								disabled={writeState.applying}
								placeholder="Display name"
								aria-label="Display name"
								maxlength={64}
							/>
							<Button
								type="submit"
								variant="secondary"
								disabled={writeState.applying || !nameValue.trim()}
							>
								Save
							</Button>
						</form>
					{/if}
				{/snippet}
			</SettingRow>

			<SettingRow
				label="Marketing e-mails"
				help={`Product news and offers from eero. Currently ${consentLabel.toLowerCase()}.`}
				value={consentLabel}
				safety={['unverified']}
			>
				{#snippet control()}
					{#if $experimentalWrites}
						<Button variant="secondary" onclick={requestToggleConsent}>
							{account.marketingEmailsConsent ? 'Opt out' : 'Opt in'}
						</Button>
					{/if}
				{/snippet}
			</SettingRow>

			<SettingRow
				label="Change e-mail"
				help="A code is sent to the new address to confirm the change."
				safety={['unverified']}
			>
				{#snippet control()}
					{#if $experimentalWrites}
						{#if writeState.emailChangePending}
							<form
								class="input-group form-col"
								onsubmit={(e) => (e.preventDefault(), submitEmailCode())}
							>
								<input
									class="input"
									type="text"
									bind:value={emailCode}
									disabled={writeState.applying}
									placeholder="Verification code"
									aria-label="E-mail verification code"
								/>
								<Button
									type="submit"
									variant="secondary"
									disabled={writeState.applying || !emailCode.trim()}
								>
									Verify
								</Button>
								<Button
									type="button"
									variant="ghost"
									onclick={() => accountStore.cancelEmailChange()}
								>
									Cancel
								</Button>
							</form>
						{:else}
							<form
								class="input-group form-col"
								onsubmit={(e) => (e.preventDefault(), requestEmailChange())}
							>
								<input
									class="input"
									type="email"
									bind:value={emailValue}
									disabled={writeState.applying}
									placeholder="New e-mail address"
									aria-label="New e-mail address"
								/>
								<Button
									type="submit"
									variant="secondary"
									disabled={writeState.applying || !emailValue.trim()}
									label="Change e-mail"
								>
									Change
								</Button>
							</form>
						{/if}
					{/if}
				{/snippet}
			</SettingRow>

			<SettingRow
				label="Change phone"
				help="A code is sent by SMS to confirm the change."
				safety={['unverified']}
			>
				{#snippet control()}
					{#if $experimentalWrites}
						{#if writeState.phoneChangePending}
							<form
								class="input-group form-col"
								onsubmit={(e) => (e.preventDefault(), submitPhoneCode())}
							>
								<input
									class="input"
									type="text"
									bind:value={phoneCode}
									disabled={writeState.applying}
									placeholder="Verification code"
									aria-label="Phone verification code"
								/>
								<Button
									type="submit"
									variant="secondary"
									disabled={writeState.applying || !phoneCode.trim()}
								>
									Verify
								</Button>
								<Button
									type="button"
									variant="ghost"
									onclick={() => accountStore.cancelPhoneChange()}
								>
									Cancel
								</Button>
							</form>
						{:else}
							<form
								class="input-group form-col"
								onsubmit={(e) => (e.preventDefault(), requestPhoneChange())}
							>
								{#if writeState.smsCountries.length > 0}
									<select
										class="select select-auto"
										bind:value={selectedDialCode}
										onchange={applyDialCode}
										disabled={writeState.applying}
										aria-label="Country"
									>
										<option value="">Country…</option>
										{#each writeState.smsCountries as country, i (i)}
											<option value={countryDialCode(country)}>
												{countryLabel(country)} ({countryDialCode(country)})
											</option>
										{/each}
									</select>
								{/if}
								<input
									class="input"
									type="text"
									bind:value={phoneValue}
									disabled={writeState.applying}
									placeholder="New phone number"
									aria-label="New phone number"
								/>
								<Button
									type="submit"
									variant="secondary"
									disabled={writeState.applying || !phoneValue.trim()}
									label="Change phone number"
								>
									Change
								</Button>
							</form>
						{/if}
					{/if}
				{/snippet}
			</SettingRow>
		</div>
		{#if identityDisabledNote || !$experimentalWrites}
			<div class="card-footer">
				{#if identityDisabledNote}
					<p class="callout callout-warning" role="note">{identityDisabledNote}</p>
				{/if}
				<ExperimentalGate />
			</div>
		{/if}
	</Card>
</div>

<style>
	/* The narrow form column: write controls never stretch across a wide row. */
	.form-col {
		width: min(100%, 440px);
		flex-wrap: nowrap;
	}

	.card-footer {
		flex-direction: column;
		align-items: stretch;
	}

	p.callout {
		margin: 0;
	}
</style>
