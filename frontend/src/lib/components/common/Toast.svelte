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
</script>

<div class="toast-container">
	{#each $toasts as toast (toast.id)}
		<div
			class="toast {toast.type} {TOAST_TONES[toast.type] ?? 'toast-info'}"
			role={toast.type === 'error' ? 'alert' : 'status'}
			aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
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
