<!--
  NetworkPasswordCard

  Sets/clears the network's own Wi-Fi password: `PUT/DELETE /networks/{id}/password`. Mirrors
  `GuestPasswordCard.svelte`, adjusted for this family's own contract:

  - Set: input + "Generate" (16 printable-ASCII characters), 8-63 chars,
    never displayed again after submit.
  - Clear: requires an explicit "I understand this opens the network"
    acknowledgement before the danger dialog can be opened (the shared
    `ConfirmDialog` has no slot for embedded controls, so the checkbox
    gates the dialog rather than living inside it) - the dialog itself
    carries the "the network becomes OPEN" wording.
  - `reboot_expected: false` - this disconnects clients while it takes
    effect but does not reboot the mesh, so a static "clients will
    reconnect" note is shown instead of a settings-class applying state.
-->
<script lang="ts">
	import { networkPasswordStore, uiStore } from '$stores';
	import { ApiClientError } from '$api/client';
	import Button from '$components/common/Button.svelte';
	import Card from '$components/common/Card.svelte';
	import SafetyTag from '$components/common/SafetyTag.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	const PASSWORD_MIN = 8;
	const PASSWORD_MAX = 63;
	const GENERATED_LENGTH = 16;
	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';
	// Printable ASCII, excluding characters easily confused when read aloud/copied.
	const GENERATOR_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';

	let password = $state('');
	let showPassword = $state(false);
	let openAcknowledged = $state(false);
	let submitError: string | null = $state(null);
	let lastNote: string | null = $state(null);

	let passwordState = $derived($networkPasswordStore);

	const validationError = $derived.by(() => {
		if (!password) return null;
		if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
			return `Password must be ${PASSWORD_MIN}-${PASSWORD_MAX} characters.`;
		}
		if (![...password].every((c) => c.charCodeAt(0) >= 0x20 && c.charCodeAt(0) < 0x7f)) {
			return 'Password must be printable ASCII.';
		}
		return null;
	});

	const canSet = $derived(password.length > 0 && !validationError && !passwordState.applying);
	const canClear = $derived(openAcknowledged && !passwordState.applying);

	function generatePassword(): string {
		const bytes = new Uint32Array(GENERATED_LENGTH);
		crypto.getRandomValues(bytes);
		return Array.from(bytes, (n) => GENERATOR_ALPHABET[n % GENERATOR_ALPHABET.length]).join('');
	}

	function handleGenerate() {
		password = generatePassword();
		submitError = null;
		// S3: a generated password is useless if the operator can't read it to hand it out -
		// reveal it automatically rather than requiring a separate toggle click.
		showPassword = true;
	}

	function requestSetPassword() {
		if (!canSet) return;
		uiStore.confirm({
			title: 'Set Network Password?',
			message: 'This disconnects every client on this network while the change applies.',
			details: [
				'Every device currently connected to this network will be disconnected.',
				'They will need the new password to reconnect. The network itself will not restart.',
				NOT_VERIFIED_DETAIL
			],
			confirmText: 'Set Password',
			danger: true,
			onConfirm: submitSetPassword,
			onCancel: clearPasswordField
		});
	}

	// S3: clear the local password value on every exit from the confirm flow - cancel, error, or
	// success - so it never lingers in memory/DOM longer than necessary.
	function clearPasswordField() {
		password = '';
		showPassword = false;
	}

	function requestClearPassword() {
		if (!canClear) return;
		uiStore.confirm({
			title: 'Clear Network Password?',
			message: 'The network becomes OPEN (no password required).',
			details: [
				'The network becomes OPEN - anyone in range can connect without a password.',
				'Every device currently connected to this network will be disconnected and will need ' +
					'to reconnect.',
				NOT_VERIFIED_DETAIL
			],
			confirmText: 'Clear Password',
			danger: true,
			onConfirm: submitClearPassword
		});
	}

	async function submitSetPassword(): Promise<void> {
		submitError = null;
		lastNote = null;
		try {
			const result = await networkPasswordStore.setPassword(networkId, password);
			lastNote = result.disconnects_clients
				? 'Clients will reconnect using the new password.'
				: null;
			uiStore.success('Network password set.');
		} catch (error) {
			if (error instanceof ApiClientError && error.status === 422) {
				submitError = error.detail;
				return;
			}
			uiStore.error(error instanceof Error ? error.message : 'Failed to set network password');
		} finally {
			clearPasswordField();
		}
	}

	async function submitClearPassword(): Promise<void> {
		submitError = null;
		lastNote = null;
		try {
			const result = await networkPasswordStore.clearPassword(networkId);
			openAcknowledged = false;
			lastNote = result.open_network
				? 'The network is now open. Clients will reconnect automatically.'
				: null;
			uiStore.success('Network password cleared.');
		} catch (error) {
			uiStore.error(error instanceof Error ? error.message : 'Failed to clear network password');
		}
	}
</script>

<Card title="Wi-Fi password" meta="Main network">
	{#snippet footer()}
		<!-- Both writes here are not verified end-to-end: one tag beside the two buttons, none on
		     the card header. Clear is secondary like the guest network's; the dialog carries the
		     danger. -->
		<SafetyTag kind="unverified" />
		<span class="row">
			<Button
				type="button"
				variant="secondary"
				onclick={requestClearPassword}
				disabled={!canClear}
				loading={passwordState.applying}
				aria-describedby={canClear ? undefined : 'network-password-clear-reason'}
			>
				Clear password
			</Button>
			{#if !canClear && !passwordState.applying}
				<span class="disabled-reason" id="network-password-clear-reason">Tick the box first</span>
			{/if}
		</span>
		<Button
			type="button"
			variant="primary"
			onclick={requestSetPassword}
			disabled={!canSet}
			loading={passwordState.applying}
		>
			Set password
		</Button>
	{/snippet}

	<div class="stack">
		<div class="field">
			<label for="network-password-input" class="field-label">New password</label>
			<div class="input-group">
				<input
					id="network-password-input"
					class="input mono"
					type={showPassword ? 'text' : 'password'}
					placeholder="8–63 characters"
					bind:value={password}
					disabled={passwordState.applying}
					autocomplete="new-password"
					aria-describedby="network-password-help"
				/>
				<Button
					variant="secondary"
					type="button"
					aria-pressed={showPassword}
					label={showPassword ? 'Hide password' : 'Show password'}
					onclick={() => (showPassword = !showPassword)}
				>
					{showPassword ? 'Hide' : 'Show'}
				</Button>
				<Button
					variant="secondary"
					type="button"
					onclick={handleGenerate}
					disabled={passwordState.applying}
				>
					Generate
				</Button>
			</div>
			<p class="field-help" id="network-password-help">
				Every device disconnects and must rejoin with the new password. The eeros do not restart.
			</p>
		</div>

		{#if validationError}
			<p class="field-error" role="alert">{validationError}</p>
		{/if}
		{#if submitError}
			<p class="field-error" role="alert">{submitError}</p>
		{/if}
		{#if lastNote}
			<p class="t-meta" role="status">{lastNote}</p>
		{/if}

		<div class="subsection">
			<h3 class="t-eyebrow">Remove password</h3>
			<label class="check">
				<input type="checkbox" bind:checked={openAcknowledged} disabled={passwordState.applying} />
				I understand clearing the password opens this network to anyone in range.
			</label>
		</div>
	</div>
</Card>
