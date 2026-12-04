<!--
  GuestPasswordCard

  Network detail "Wi-Fi & Guest" tab card, next to
  GuestNetworkCard's enable/disable toggle. Shows only `has_password` - the eero cloud API never
  returns the raw password, so this UI never displays or logs one after submit either. Both
  "Set password" and "Clear" are Verified writes: optimistic `has_password` flip with
  rollback, behind a ConfirmDialog naming that guest clients disconnect while the change applies.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { guestPasswordStore, uiStore } from '$stores';
	import { ApiClientError } from '$api/client';
	import Card from '$components/common/Card.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Button from '$components/common/Button.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	const GUEST_PASSWORD_MIN = 8;
	const GUEST_PASSWORD_MAX = 63;
	const GENERATED_LENGTH = 16;
	// Printable ASCII, excluding characters easily confused when read aloud/copied.
	const GENERATOR_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';

	let password = $state('');
	let showPassword = $state(false);
	let submitError: string | null = $state(null);

	let guestState = $derived($guestPasswordStore);
	let status = $derived(guestState.status);

	const validationError = $derived.by(() => {
		if (!password) return null;
		if (password.length < GUEST_PASSWORD_MIN || password.length > GUEST_PASSWORD_MAX) {
			return `Password must be ${GUEST_PASSWORD_MIN}-${GUEST_PASSWORD_MAX} characters.`;
		}
		if (![...password].every((c) => c.charCodeAt(0) >= 0x20 && c.charCodeAt(0) < 0x7f)) {
			return 'Password must be printable ASCII.';
		}
		return null;
	});

	const canSet = $derived(password.length > 0 && !validationError && !guestState.applying);

	onMount(() => {
		if (!guestState.status) {
			guestPasswordStore.fetch(networkId);
		}
	});

	function generatePassword(): string {
		const bytes = new Uint32Array(GENERATED_LENGTH);
		crypto.getRandomValues(bytes);
		return Array.from(bytes, (n) => GENERATOR_ALPHABET[n % GENERATOR_ALPHABET.length]).join('');
	}

	function handleGenerate() {
		password = generatePassword();
		submitError = null;
		// S3: reveal a freshly generated password automatically so it can be read/copied.
		showPassword = true;
	}

	// S3: clear the local password value on every exit from the confirm flow.
	function clearPasswordField() {
		password = '';
		showPassword = false;
	}

	function requestSetPassword() {
		if (!canSet) return;
		uiStore.confirm({
			title: 'Set Guest Network Password?',
			message: 'This disconnects every guest device while the change applies.',
			details: [
				'All devices currently connected to the guest network will be disconnected.',
				'They will need the new password to reconnect.'
			],
			confirmText: 'Set Password',
			danger: true,
			onConfirm: submitSetPassword,
			onCancel: clearPasswordField
		});
	}

	function requestClearPassword() {
		if (guestState.applying) return;
		uiStore.confirm({
			title: 'Clear Guest Network Password?',
			message: 'This disconnects every guest device while the change applies.',
			details: [
				'The guest network will become open (no password required).',
				'All devices currently connected to the guest network will be disconnected.'
			],
			confirmText: 'Clear Password',
			danger: true,
			onConfirm: submitClearPassword
		});
	}

	async function submitSetPassword(): Promise<void> {
		submitError = null;
		try {
			await guestPasswordStore.setPassword(networkId, password);
			uiStore.success('Guest network password set.');
		} catch (error) {
			if (error instanceof ApiClientError && error.status === 422) {
				submitError = error.detail;
				return;
			}
			uiStore.error(error instanceof Error ? error.message : 'Failed to set guest password');
		} finally {
			clearPasswordField();
		}
	}

	async function submitClearPassword(): Promise<void> {
		submitError = null;
		try {
			await guestPasswordStore.clearPassword(networkId);
			uiStore.success('Guest network password cleared.');
		} catch (error) {
			uiStore.error(error instanceof Error ? error.message : 'Failed to clear guest password');
		}
	}
</script>

<Card title="Guest password" meta="Wi-Fi password for the guest network">
	{#snippet footer()}
		{#if status}
			<!-- Same variant and label as the Wi-Fi password's Clear: the confirm dialog carries the
			     danger, not the button. -->
			<Button
				type="button"
				variant="secondary"
				onclick={requestClearPassword}
				disabled={!status.has_password}
				loading={guestState.applying}
			>
				Clear password
			</Button>
			<Button
				type="button"
				variant="primary"
				onclick={requestSetPassword}
				disabled={!canSet}
				loading={guestState.applying}
			>
				Set password
			</Button>
		{/if}
	{/snippet}

	{#if guestState.loading && !status}
		<Skeleton variant="text" lines={2} />
	{:else if guestState.error && !status}
		<ErrorState
			compact
			message={guestState.error}
			onRetry={() => guestPasswordStore.fetch(networkId)}
		/>
	{:else if status}
		<div class="stack">
			<StatusBadge
				variant="status"
				status={status.has_password ? 'online' : 'warning'}
				tone={status.has_password ? 'success' : 'warning'}
				label={status.has_password ? 'Password is set' : 'No password set (open network)'}
			/>

			<div class="field">
				<label for="guest-password-input" class="field-label">New guest password</label>
				<div class="input-group">
					<input
						id="guest-password-input"
						class="input mono"
						type={showPassword ? 'text' : 'password'}
						placeholder="8–63 characters"
						bind:value={password}
						disabled={guestState.applying}
						autocomplete="new-password"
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
						disabled={guestState.applying}
					>
						Generate
					</Button>
				</div>
			</div>

			{#if validationError}
				<p class="field-error" role="alert">{validationError}</p>
			{/if}
			{#if submitError}
				<p class="field-error" role="alert">{submitError}</p>
			{/if}
		</div>
	{/if}
</Card>
