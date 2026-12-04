<!--
  PremiumGate

  Wraps an eero Plus feature. Renders `children` only once entitlements have loaded and the
  network is premium. Otherwise the feature collapses to one slim `.locked` row (lock icon, one
  sentence, an "eero Plus" badge): nothing interactive renders behind the lock, and the feature
  is never hidden silently. While entitlements load, nothing renders (no flash of the lock for a
  subscriber whose call is slow).

  `is_premium: null` means the backend's detection was inconclusive, not "not premium": the
  children render with a muted "Subscription status unknown" note.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import { entitlementsStore, isPremium } from '#lib/stores/entitlements.js';

	interface Props {
		/** Names the locked feature, e.g. "Network insights". */
		feature: string;
		children: Snippet;
	}

	let { feature, children }: Props = $props();

	let loading = $derived($entitlementsStore.loading);
	let entitlements = $derived($entitlementsStore.entitlements);
	let known = $derived(entitlements !== null);
	let premium = $derived($isPremium === true);
	/** The backend's own detection was inconclusive - distinct from "confirmed not premium". */
	let unknown = $derived(known && entitlements?.is_premium === null);
	let detectedTier = $derived(entitlements?.premium_tier ?? null);
</script>

{#if premium || unknown}
	{@render children()}
	{#if unknown}
		<p class="t-meta" role="note">
			Subscription status unknown{detectedTier ? ` (detected: ${detectedTier})` : ''}.
		</p>
	{/if}
{:else if known && !loading}
	<div class="locked" role="note">
		<Icon name="lock" />
		<span class="locked-text">
			{feature} needs an eero Plus subscription.
			{#if detectedTier}
				<span class="t-meta">Detected: {detectedTier}.</span>
			{/if}
		</span>
		<span class="badge badge-premium">eero Plus</span>
	</div>
{/if}

<style>
	.locked-text {
		flex: 1;
		min-width: 0;
	}
</style>
