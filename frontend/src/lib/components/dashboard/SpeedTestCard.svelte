<!--
  SpeedTestCard

  Dashboard speed test. A thin wrapper over the one speed-test card (network/NetworkSpeedTestCard)
  so the Dashboard and Diagnostics show the same thing; it adds the fallback to
  `network.speed_test` and the footer link to the history on the network's Diagnostics section.
-->
<script lang="ts">
	import type { NetworkDetail, SpeedTestResult } from '$api/types';
	import NetworkSpeedTestCard from '#lib/components/network/NetworkSpeedTestCard.svelte';

	interface Props {
		network: NetworkDetail;
		/** Best available result; when omitted the card falls back to `network.speed_test`. */
		speedTest?: SpeedTestResult | null;
		loading: boolean;
		/** Whole seconds elapsed since the run started (see stores/networks.ts's speedTestFor). */
		elapsedSeconds?: number;
		/** Set once a run fails or times out. */
		error?: string | null;
		onRunTest: () => void;
		class?: string;
	}

	let {
		network,
		speedTest = undefined,
		loading,
		elapsedSeconds = 0,
		error = null,
		onRunTest,
		class: className
	}: Props = $props();

	// The page hands in the best available result (poll result, then the network detail, then
	// the latest history entry); `network.speed_test` stays the fallback.
	let result = $derived(speedTest === undefined ? network.speed_test : speedTest);
</script>

<NetworkSpeedTestCard
	speedTest={result ?? null}
	{loading}
	{elapsedSeconds}
	{error}
	{onRunTest}
	historyHref="/network/{network.id}/diagnostics"
	class={className}
/>
