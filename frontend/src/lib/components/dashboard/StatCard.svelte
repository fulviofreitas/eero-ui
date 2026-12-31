<!--
  StatCard

  One card of the dashboard status strip (`.grid.stats`): an icon label, the value, one meta
  line and a row of badges. With `href` the whole card links to the page the numbers come from
  (`.card-link`).

  Every card has the same structure: the badge row is always there (empty when there is nothing
  to flag) and sits at the bottom, so cards in the strip line up whatever their content.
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
		<div class="row stat-badges">
			{#if badges}{@render badges()}{/if}
		</div>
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

<style>
	/* One badge row's height, kept even when empty, at the bottom of the stretched card. */
	.stat-badges {
		margin-top: auto;
		min-height: var(--space-5);
	}
</style>
