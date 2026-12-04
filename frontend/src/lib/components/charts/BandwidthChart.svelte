<!--
  BandwidthChart Component (Signal Strength History)
  
  Displays device signal strength history over time.
  Note: eero-prometheus-exporter doesn't provide bandwidth metrics per device,
  so this shows signal quality metrics instead which are more useful for
  understanding device connectivity.
  
  Includes time range selector for 1h, 6h, or 24h views.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import TimeSeriesChart from './TimeSeriesChart.svelte';
	import TimeRangeSelector from '$components/common/TimeRangeSelector.svelte';
	import Card from '$components/common/Card.svelte';
	import { getDeviceSignalHistory } from '#lib/api/metrics.js';
	import { seriesToken, withAlpha } from '#lib/charts/defaults.js';

	interface Props {
		deviceMac: string;
		/** Grid span class from the page, e.g. `span-7`. */
		class?: string;
	}

	let { deviceMac, class: className }: Props = $props();

	type BandwidthTimeRange = '1h' | '6h' | '24h';

	let timeRange: BandwidthTimeRange = $state('1h');
	let loading = $state(true);
	let error: string | null = $state(null);
	let signalData: Array<{ x: number; y: number }> = $state([]);

	const timeRangeOptions: { value: BandwidthTimeRange; label: string }[] = [
		{ value: '1h', label: '1h' },
		{ value: '6h', label: '6h' },
		{ value: '24h', label: '24h' }
	];

	const datasets = $derived([
		{
			label: 'Signal',
			data: signalData,
			borderColor: seriesToken(1),
			backgroundColor: withAlpha(seriesToken(1), 0.08),
			fill: false
		}
	]);

	function getStartTime(range: string, now: Date): Date {
		const timestamp = now.getTime();
		switch (range) {
			case '1h':
				return new Date(timestamp - 1 * 60 * 60 * 1000);
			case '6h':
				return new Date(timestamp - 6 * 60 * 60 * 1000);
			case '24h':
				return new Date(timestamp - 24 * 60 * 60 * 1000);
			default:
				return new Date(timestamp - 1 * 60 * 60 * 1000);
		}
	}

	function getStep(range: string): string {
		switch (range) {
			case '1h':
				return '1m';
			case '6h':
				return '5m';
			case '24h':
				return '15m';
			default:
				return '1m';
		}
	}

	async function loadData() {
		loading = true;
		error = null;

		try {
			const now = new Date();
			const start = getStartTime(timeRange, now);
			const step = getStep(timeRange);

			const data = await getDeviceSignalHistory(
				deviceMac,
				start.toISOString(),
				now.toISOString(),
				step
			);

			signalData = data.signalStrength;
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to load signal data';
		} finally {
			loading = false;
		}
	}

	function setTimeRange(range: '1h' | '6h' | '24h') {
		timeRange = range;
		loadData();
	}

	onMount(() => {
		loadData();
	});
</script>

<Card
	title="Signal strength history"
	meta="From the built-in metrics store · higher is better"
	class={className}
>
	{#snippet actions()}
		<TimeRangeSelector
			options={timeRangeOptions}
			value={timeRange}
			onChange={setTimeRange}
			label="Signal strength history time range"
		/>
	{/snippet}
	<TimeSeriesChart
		title="Signal strength, last {timeRange}"
		showTitle={false}
		showLegend={false}
		height="220px"
		{datasets}
		yAxisLabel="dBm"
		{loading}
		{error}
	/>
</Card>
