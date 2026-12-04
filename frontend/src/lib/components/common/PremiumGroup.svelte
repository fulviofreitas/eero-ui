<!--
  PremiumGroup

  Holds several PremiumGate features of one page. With eero Plus they lay out in the 12-column
  grid; without it, every gate collapses to its slim locked row and the rows stack in one card
  (`.locked-stack`), so a page shows one compact locked block instead of several.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { entitlementsStore } from '#lib/stores/entitlements.js';

	interface Props {
		children: Snippet;
	}

	let { children }: Props = $props();

	let locked = $derived(
		!$entitlementsStore.loading && $entitlementsStore.entitlements?.is_premium === false
	);
</script>

{#if locked}
	<div class="card locked-stack">{@render children()}</div>
{:else}
	<div class="grid">{@render children()}</div>
{/if}
