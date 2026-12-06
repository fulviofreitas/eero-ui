<!--
  WanThroughputCard

  Live WAN download/upload throughput (eero-ui#458), `GET /metrics/network/wan` via
  `wanThroughputStore`. Network Diagnostics tab, full width, above the manual speed-test history.

  States, in precedence order: error without data (retry) -> first load -> not enabled on the
  server -> enabled but no samples ("unavailable", never "0 Mbps": an absent reading is unknown,
  not zero) -> data. Gaps are never zero-filled.
-->
<script lang="ts">
	import { wanThroughputStore, WAN_RANGE_OPTIONS } from '#lib/stores/wanThroughput.js';
	import Card from '#lib/components/common/Card.svelte';
	import ErrorState from '#lib/components/common/ErrorState.svelte';
	import TimeRangeSelector from '#lib/components/common/TimeRangeSelector.svelte';
	import TimeSeriesChart from '#lib/components/charts/TimeSeriesChart.svelte';
	import { seriesColor, withAlpha } from '#lib/charts/defaults.js';
	import { formatRelativeTime } from '#lib/utils/format-datetime.js';
	import { formatMbpsValue } from '#lib/utils/format-rate.js';

	/** A latest reading older than this is shown muted, with a "Last reported" caption. */
	const STALE_AFTER_MS = 2 * 60 * 1000;

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	let wanState = $derived($wanThroughputStore);
	let download = $derived(wanState.data?.download ?? []);
	let upload = $derived(wanState.data?.upload ?? []);
	let hasPoints = $derived(download.length > 0 || upload.length > 0);

	let latestDownload = $derived(download.at(-1) ?? null);
	let latestUpload = $derived(upload.at(-1) ?? null);
	let latestTimestamp = $derived(Math.max(latestDownload?.x ?? 0, latestUpload?.x ?? 0));

	// Wall-clock reference for staleness: reset whenever new data lands and
	// ticked while the card is mounted, so a reading left on screen does turn
	// stale rather than looking current forever.
	const CLOCK_TICK_MS = 30 * 1000;
	let tick = $state(Date.now());
	$effect(() => {
		const timer = setInterval(() => {
			tick = Date.now();
		}, CLOCK_TICK_MS);
		return () => clearInterval(timer);
	});
	let now = $derived.by(() => {
		void wanState.lastUpdated;
		return Math.max(tick, Date.now());
	});
	let isStale = $derived(hasPoints && now - latestTimestamp > STALE_AFTER_MS);
	let lastReported = $derived(
		isStale ? formatRelativeTime(new Date(latestTimestamp).toISOString(), now) : null
	);

	const chartDatasets = $derived([
		{
			label: 'Download',
			data: download,
			borderColor: seriesColor(0),
			backgroundColor: withAlpha(seriesColor(0), 0.1),
			fill: true
		},
		{
			label: 'Upload',
			data: upload,
			borderColor: seriesColor(3),
			backgroundColor: withAlpha(seriesColor(3), 0.1),
			fill: true
		}
	]);

	$effect(() => {
		wanThroughputStore.fetch(networkId);
	});

	function retry() {
		wanThroughputStore.fetch(networkId);
	}
</script>

{#snippet rate(value: number | null | undefined)}
	{@const text = formatMbpsValue(value)}
	<span class="t-stat">
		{text}{#if text !== '—'}<span class="t-stat-unit">&nbsp;Mbps</span>{/if}
	</span>
{/snippet}

<Card title="WAN throughput">
	{#snippet actions()}
		<TimeRangeSelector
			options={WAN_RANGE_OPTIONS}
			value={wanState.range}
			onChange={(range) => wanThroughputStore.setRange(range)}
			label="WAN throughput time range"
		/>
	{/snippet}

	{#if wanState.error && !wanState.data}
		<ErrorState message={wanState.error} onRetry={retry} />
	{:else if !wanState.data}
		<TimeSeriesChart title="WAN throughput, in Mbps" showTitle={false} loading={true} />
	{:else if wanState.enabled === false}
		<p class="t-meta" role="status">
			WAN throughput is not enabled on this server.
			<a
				href="https://eero-ui-docs.pages.dev/configuration/environment-variables/#eero_dashboard_wan_live_usage"
				target="_blank"
				rel="noopener noreferrer"
			>
				Configuration
			</a>
		</p>
	{:else if !hasPoints}
		<p class="t-meta" role="status">
			WAN throughput is unavailable. The collector has not reported a total for this network in the
			selected range.
		</p>
	{:else}
		{#if wanState.error}
			<ErrorState message={wanState.error} onRetry={retry} />
		{/if}
		<div class="stack-sm" class:stale={isStale} data-stale={isStale ? 'true' : 'false'}>
			<dl class="row wan-summary">
				<div class="stat">
					<dt class="stat-label">Download</dt>
					<dd>{@render rate(latestDownload?.y)}</dd>
				</div>
				<div class="stat">
					<dt class="stat-label">Upload</dt>
					<dd>{@render rate(latestUpload?.y)}</dd>
				</div>
			</dl>
			{#if lastReported}
				<p class="stat-meta">Last reported {lastReported}</p>
			{/if}
		</div>
		<TimeSeriesChart
			title="WAN throughput, in Mbps"
			showTitle={false}
			datasets={chartDatasets}
			yAxisLabel="Mbps"
			loading={wanState.loading}
		/>
	{/if}
</Card>

<style>
	/* A stale reading reads secondary (a colour token, never opacity-dimmed text). */
	.stale .t-stat {
		color: var(--color-text-secondary);
	}

	.wan-summary {
		gap: var(--space-6);
		margin: 0;
	}

	.wan-summary dd,
	.stat-meta {
		margin: 0;
	}
</style>
