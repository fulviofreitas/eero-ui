<!--
  DiagnosticsSection

  `/network/:id/diagnostics`: speed test (Run test is the one primary action here) and network
  health, WAN throughput (not in bridge mode), speed test history, scan, events and channel
  utilisation (an eero Plus feature: one slim locked row without the subscription).
-->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import { uiStore, networksStore, speedTestFor, speedTestHistoryStore } from '$stores';
	import type { NetworkPageState } from './network-context.svelte.js';
	import NetworkSpeedTestCard from '../NetworkSpeedTestCard.svelte';
	import NetworkHealthCard from '../NetworkHealthCard.svelte';
	import WanThroughputCard from '../WanThroughputCard.svelte';
	import SpeedTestHistoryCard from '../SpeedTestHistoryCard.svelte';
	import NetworkScanCard from '../NetworkScanCard.svelte';
	import EventsCard from '../EventsCard.svelte';
	import ChannelUtilizationCard from '../ChannelUtilizationCard.svelte';
	import PremiumGate from '$components/common/PremiumGate.svelte';
	import { isBridgeMode } from '#lib/utils/wan-throughput.js';

	interface Props {
		page: NetworkPageState;
	}

	let { page }: Props = $props();

	let network = $derived(page.network!);
	let networkId = $derived(network.id);
	let speedTestLoading = $state(false);
	/** Cancelled on unmount so an in-flight poll loop stops rather than leaking past navigation. */
	let speedTestController: AbortController | null = null;

	let speedTestProgress = $derived(speedTestFor(networkId));
	// Best available result: this page's run, else the network detail, else the latest history.
	let effectiveSpeedTest = $derived(
		$speedTestProgress.result ?? network.speed_test ?? $speedTestHistoryStore.results[0] ?? null
	);

	onDestroy(() => {
		speedTestController?.abort();
	});

	async function handleSpeedTest() {
		const id = networkId;
		speedTestController?.abort();
		const controller = new AbortController();
		speedTestController = controller;

		speedTestLoading = true;
		uiStore.info('Running speed test… this can take up to 90 seconds.');

		try {
			// Verified write; the store starts the test, then polls history until a
			// result at/after the server's `started_at` appears.
			const result = await networksStore.runSpeedTest(id, { signal: controller.signal });
			uiStore.success('Speed test completed!');
			page.patch({ speed_test: result });
			void speedTestHistoryStore.fetch(id, 10);
		} catch (err) {
			const isAbort = err instanceof Error && err.name === 'AbortError';
			const isSuperseded = err instanceof Error && err.message.includes('superseded');
			if (!isAbort && !isSuperseded) {
				uiStore.error(err instanceof Error ? err.message : 'Speed test failed');
			}
		} finally {
			if (speedTestController === controller) {
				speedTestLoading = false;
			}
		}
	}
</script>

<section class="grid" aria-label="Speed test and health">
	<NetworkSpeedTestCard
		class={network.health ? 'span-7' : 'span-12'}
		speedTest={effectiveSpeedTest}
		loading={speedTestLoading}
		elapsedSeconds={$speedTestProgress.elapsedSeconds}
		error={$speedTestProgress.error}
		onRunTest={handleSpeedTest}
	/>
	{#if network.health}
		<NetworkHealthCard class="span-5" health={network.health} />
	{/if}
</section>

{#if isBridgeMode(network.connection_mode)}
	<p class="t-meta">WAN throughput is not collected in bridge mode.</p>
{:else}
	<WanThroughputCard {networkId} />
{/if}
<SpeedTestHistoryCard {networkId} />
<NetworkScanCard {networkId} />
<EventsCard {networkId} />
<PremiumGate feature="Channel utilisation">
	<ChannelUtilizationCard {networkId} />
</PremiumGate>
