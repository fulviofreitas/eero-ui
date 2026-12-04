<!--
  Toast Notification Component
  
  Displays toast notifications in the corner of the screen.
-->
<script lang="ts">
	import { toasts, uiStore } from '$stores';
	import { fly } from 'svelte/transition';
	import Icon from './Icon.svelte';
	import Button from './Button.svelte';
	import type { IconName } from '#lib/icons/paths.js';

	const TOAST_TONES: Record<string, string> = {
		success: 'toast-success',
		error: 'toast-danger',
		warning: 'toast-warning',
		info: 'toast-info'
	};

	const TOAST_ICONS: Record<string, IconName> = {
		success: 'check',
		error: 'x',
		warning: 'alert-triangle',
		info: 'help-circle'
	};

	// One persistent polite region announces the newest non-error toast. A live region that is
	// inserted together with its text is often not read, so the toasts themselves are not live;
	// error toasts use role="alert", which is announced on insertion, and are left out here so
	// nothing is read twice.
	const politeMessage = $derived($toasts.filter((t) => t.type !== 'error').at(-1)?.message ?? '');
</script>

<div class="sr-only" role="status" aria-live="polite">{politeMessage}</div>

<div class="toast-container">
	{#each $toasts as toast (toast.id)}
		<div
			class="toast {toast.type} {TOAST_TONES[toast.type] ?? 'toast-info'}"
			role={toast.type === 'error' ? 'alert' : undefined}
			transition:fly={{ x: 100, duration: 200 }}
			onmouseenter={() => uiStore.pauseToast(toast.id)}
			onmouseleave={() => uiStore.resumeToast(toast.id)}
			onfocusin={() => uiStore.pauseToast(toast.id)}
			onfocusout={() => uiStore.resumeToast(toast.id)}
		>
			<Icon name={TOAST_ICONS[toast.type] ?? 'help-circle'} />
			<span class="toast-message">{toast.message}</span>
			<Button
				variant="ghost"
				size="sm"
				icon="close"
				label="Dismiss"
				onclick={() => uiStore.removeToast(toast.id)}
			/>
		</div>
	{/each}
</div>

<style>
	.toast-message {
		flex: 1;
		min-width: 0;
		align-self: center;
		color: var(--color-text-primary);
	}
</style>
