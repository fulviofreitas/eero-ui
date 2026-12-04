<!--
  EmptyState

  The one "nothing here" block (app.css `.state`): an icon, a title saying what would appear
  here, one line of explanation and, optionally, the one action that fills it. `compact` trims
  the padding for use inside small cards.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import type { IconName } from '#lib/icons/paths.js';

	interface Props {
		icon?: IconName;
		title: string;
		description?: string;
		action?: Snippet;
		compact?: boolean;
	}

	let { icon = 'inbox', title, description, action, compact = false }: Props = $props();
</script>

<div class={['state', compact && 'compact'].filter(Boolean).join(' ')}>
	<span class="icon-wrap"><Icon name={icon} size={20} /></span>
	<p class="state-title">{title}</p>
	{#if description}
		<p class="state-body">{description}</p>
	{/if}
	{#if action}
		{@render action()}
	{/if}
</div>
