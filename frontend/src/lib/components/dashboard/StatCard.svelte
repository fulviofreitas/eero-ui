<!--
  StatCard

  One card of the dashboard status strip (`.grid.stats`): an icon label, the value, one meta
  line and an optional row of badges. With `href` the whole card links to the page the numbers
  come from (`.card-link`).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '$components/common/Icon.svelte';
	import type { IconName } from '#lib/icons/paths.js';

	interface Props {
		label: string;
		icon: IconName;
		href?: string;
		meta?: string | Snippet;
		value: Snippet;
		badges?: Snippet;
		class?: string;
	}

	let { label, icon, href, meta, value, badges, class: className = 'span-3' }: Props = $props();
</script>

{#snippet content()}
	<div class="card-body">
		<div class="stat">
			<span class="stat-label"><Icon name={icon} size={16} />{label}</span>
			{@render value()}
			{#if meta}
				<span class="stat-meta">
					{#if typeof meta === 'string'}{meta}{:else}{@render meta()}{/if}
				</span>
			{/if}
		</div>
		{#if badges}
			<div class="row">{@render badges()}</div>
		{/if}
	</div>
{/snippet}

{#if href}
	<a class="card card-link {className}" {href}>
		{@render content()}
	</a>
{:else}
	<article class="card {className}">
		{@render content()}
	</article>
{/if}
