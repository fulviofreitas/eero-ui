<!--
  Login

  Two-step sign-in in one auth card: e-mail or phone, then the one-time code. The same card swaps
  its form between the steps; errors show as a callout and, on the code step, on the field.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { authStore, isLoginPending, authError, isAuthLoading, authReason } from '$stores';
	import Button from '$components/common/Button.svelte';
	import Icon from '$components/common/Icon.svelte';

	let identifier = $state('');
	let code = $state('');

	async function handleLogin() {
		if (!identifier.trim()) return;
		const success = await authStore.login(identifier.trim());
		if (success) {
			code = ''; // Clear any previous code
		}
	}

	async function handleVerify() {
		if (!code.trim()) return;
		const success = await authStore.verify(code.trim());
		if (success) {
			goto('/');
		}
	}

	function handleBack() {
		authStore.cancelLogin();
		identifier = '';
		code = '';
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			if ($isLoginPending) {
				handleVerify();
			} else {
				handleLogin();
			}
		}
	}
</script>

<svelte:head>
	<title>Sign in | Eero Dashboard</title>
</svelte:head>

<div class="auth-page">
	<section class="card auth-card" aria-labelledby="auth-title">
		<div class="card-body stack">
			<div class="row brand">
				<img src="/logo.png" alt="" class="brand-logo" />
				<span class="brand-name">eero</span>
			</div>

			{#if $isLoginPending}
				<div class="stack-sm">
					<h1 class="t-page-title" id="auth-title">Enter your code</h1>
					<p class="text-muted">
						We sent a code to <strong>{identifier.trim() || 'your e-mail or phone'}</strong>. Enter
						it below to continue.
					</p>
				</div>
			{:else}
				<div class="stack-sm">
					<h1 class="t-page-title" id="auth-title">Sign in</h1>
					<p class="text-muted">
						Use the e-mail or phone number of your eero account. We send you a one-time code.
					</p>
				</div>
			{/if}

			{#if $authError}
				<div class="callout callout-danger" role="alert">
					<Icon name="alert-triangle" size={16} />
					<span>{$authError}</span>
				</div>
			{:else if $authReason === 'expired' && !$isLoginPending}
				<div class="callout callout-info" role="status">
					<Icon name="help-circle" size={16} />
					<span>Your eero session expired. Sign in again.</span>
				</div>
			{/if}

			{#if $isLoginPending}
				<div class="field">
					<label class="field-label" for="login-code">Verification code</label>
					<input
						id="login-code"
						type="text"
						class="input mono"
						placeholder="6-digit code"
						bind:value={code}
						onkeydown={handleKeydown}
						disabled={$isAuthLoading}
						aria-invalid={$authError ? 'true' : undefined}
						aria-describedby={$authError ? 'login-code-error' : undefined}
						autocomplete="one-time-code"
						inputmode="numeric"
						maxlength="6"
					/>
					{#if $authError}
						<span class="field-error" id="login-code-error">
							<Icon name="alert-triangle" size={14} />Code not accepted
						</span>
					{/if}
				</div>

				<Button
					variant="primary"
					class="auth-submit"
					onclick={handleVerify}
					disabled={!code.trim()}
					loading={$isAuthLoading}
				>
					Verify and sign in
				</Button>

				<div class="row-between">
					<Button
						variant="ghost"
						size="sm"
						icon="arrow-left"
						onclick={handleBack}
						disabled={$isAuthLoading}
					>
						Use a different account
					</Button>
				</div>
			{:else}
				<div class="field">
					<label class="field-label" for="login-identifier">E-mail or phone</label>
					<input
						id="login-identifier"
						type="text"
						class="input"
						placeholder="you@example.com"
						bind:value={identifier}
						onkeydown={handleKeydown}
						disabled={$isAuthLoading}
						autocomplete="email"
					/>
				</div>

				<Button
					variant="primary"
					class="auth-submit"
					onclick={handleLogin}
					disabled={!identifier.trim()}
					loading={$isAuthLoading}
				>
					Send code
				</Button>
			{/if}
		</div>
		<div class="card-footer">
			<p class="text-muted">
				Uses the same login as the eero app. Your session stays on this server.
			</p>
		</div>
	</section>
</div>

<style>
	.brand {
		font-weight: var(--weight-semibold);
	}

	.brand-logo {
		width: 28px;
		height: 28px;
		object-fit: contain;
	}

	.brand-name {
		font-size: var(--text-lg);
	}

	p {
		margin: 0;
	}

	.card-footer p {
		width: 100%;
		font-size: var(--text-sm);
		text-align: center;
	}

	/* The class reaches the <button> rendered inside Button via its `class` prop. */
	:global(.auth-submit) {
		width: 100%;
	}
</style>
