<!--
  ErrorState

  The one error block (app.css `.state.state-error`, `role="alert"`): says what failed and offers
  Retry. Render it in place of the part that failed only, so whatever else loaded stays visible.
  With `title`, the title names what failed and `message` is the detail line; without it,
  `message` is the title.
-->
<script lang="ts">
	import Icon from './Icon.svelte';
	import Button from './Button.svelte';

	interface Props {
		message: string;
		title?: string;
		onRetry?: () => void;
		retryLabel?: string;
		compact?: boolean;
	}

	let { message, title, onRetry, retryLabel = 'Retry', compact = false }: Props = $props();
</script>

<div class={['state', 'state-error', compact && 'compact'].filter(Boolean).join(' ')} role="alert">
	<span class="icon-wrap"><Icon name="alert-triangle" size={20} /></span>
	{#if title}
		<p class="state-title">{title}</p>
		<p class="state-body">{message}</p>
	{:else}
		<p class="state-title">{message}</p>
	{/if}
	{#if onRetry}
		<Button variant="secondary" icon="refresh" size="sm" onclick={onRetry}>{retryLabel}</Button>
	{/if}
</div>
