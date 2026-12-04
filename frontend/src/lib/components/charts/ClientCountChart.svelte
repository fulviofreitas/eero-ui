<!--
  ClientCountChart

  Dashboard "Connected clients" card: total, wireless and wired client counts over time from
  the built-in metrics store, with the standard time-range control in the card header and an
  HTML legend in series colours (never status colours).
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import TimeSeriesChart from './TimeSeriesChart.svelte';
	import Card from '$components/common/Card.svelte';
	import TimeRangeSelector, {
		timeRangeOptions,
		type TimeRange
	} from '$components/common/TimeRangeSelector.svelte';
	import { getClientCountHistory } from '#lib/api/metrics.js';
	import { seriesToken, withAlpha } from '#lib/charts/defaults.js';

	interface Props {
		/** Grid span class from the page, e.g. `span-8`. */
		class?: string;
	}

	let { class: className }: Props = $props();

	const RANGES: Record<TimeRange, { ms: number; step: string }> = {
		'1h': { ms: 60 * 60 * 1000, step: '1m' },
		'6h': { ms: 6 * 60 * 60 * 1000, step: '5m' },
		'24h': { ms: 24 * 60 * 60 * 1000, step: '15m' },
		'7d': { ms: 7 * 24 * 60 * 60 * 1000, step: '1h' },
		'30d': { ms: 30 * 24 * 60 * 60 * 1000, step: '6h' }
	};
	const rangeOptions = timeRangeOptions(['1h', '6h', '24h', '7d', '30d'] as const);

	let timeRange: TimeRange = $state('24h');
	let loading = $state(true);
	let error: string | null = $state(null);
	let totalData: Array<{ x: number; y: number }> = $state([]);
	let wirelessData: Array<{ x: number; y: number }> = $state([]);
	let wiredData: Array<{ x: number; y: number }> = $state([]);

	const series = [
		{ label: 'Total', token: 1 as const, css: 'var(--series-1)' },
		{ label: 'Wireless', token: 3 as const, css: 'var(--series-3)' },
		{ label: 'Wired', token: 4 as const, css: 'var(--series-4)' }
	];

	const datasets = $derived(
		[totalData, wirelessData, wiredData].map((data, i) => ({
			label: series[i].label,
			data,
			borderColor: seriesToken(series[i].token),
			backgroundColor: withAlpha(seriesToken(series[i].token), 0.08),
			fill: i === 0
		}))
	);

	async function loadData() {
		loading = true;
		error = null;
		try {
			const now = new Date();
			const { ms, step } = RANGES[timeRange];
			const start = new Date(now.getTime() - ms);
			const data = await getClientCountHistory(start.toISOString(), now.toISOString(), step);
			totalData = data.total;
			wirelessData = data.wireless;
			wiredData = data.wired;
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to load client count data';
		} finally {
			loading = false;
		}
	}

	function setTimeRange(range: TimeRange) {
		timeRange = range;
		loadData();
	}

	onMount(() => {
		loadData();
	});
</script>

<Card title="Connected clients" meta="From the built-in metrics store" class={className}>
	{#snippet actions()}
		<TimeRangeSelector
			options={rangeOptions}
			value={timeRange}
			onChange={setTimeRange}
			label="Connected clients time range"
		/>
	{/snippet}
	<div class="chart-legend">
		{#each series as s (s.label)}
			<span><i class="swatch" style:background={s.css}></i>{s.label}</span>
		{/each}
	</div>
	<TimeSeriesChart
		title="Connected clients, last {timeRange}"
		{datasets}
		yAxisLabel="Devices"
		showLegend={false}
		showTitle={false}
		height="220px"
		{loading}
		{error}
	/>
</Card>
