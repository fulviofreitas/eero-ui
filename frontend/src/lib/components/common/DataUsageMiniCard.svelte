<!--
  DataUsageMiniCard

  Per-entity data-usage card (phase-6.0-revamp.md § 7 WP6, deliverable 7):
  totals + time series for a single device (`/data-usage/devices/{mac}`),
  eero (`/data-usage/eeros/{id}`) or profile (`/data-usage/profiles/{id}`).
  Shares the totals/chart-or-list rendering with `DataUsageCard`, without the
  breakdown/top-devices sections that only make sense at network scope.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { dataUsageFor, dataUsageStore, type DataUsageRange } from '$stores/dataUsage';
	import Card from './Card.svelte';
	import TimeRangeSelector from './TimeRangeSelector.svelte';
	import ErrorState from './ErrorState.svelte';
	import Skeleton from './Skeleton.svelte';
	import GenericRecordList from './GenericRecordList.svelte';
	import Icon from './Icon.svelte';
	import TimeSeriesChart from '#lib/components/charts/TimeSeriesChart.svelte';
	import { seriesColor, withAlpha } from '#lib/charts/defaults.js';
	import { formatBytes } from '#lib/utils/format-bytes.js';
	import { deriveTimeSeries } from '#lib/utils/data-usage.js';

	interface Props {
		networkId: string;
		entity: 'device' | 'eero' | 'profile';
		/** MAC for `entity="device"`; id for `entity="eero"`/`"profile"`. */
		entityId: string;
		title?: string;
	}

	let { networkId, entity, entityId, title = 'Data Usage' }: Props = $props();

	const rangeOptions: { value: DataUsageRange; label: string }[] = [
		{ value: '24h', label: '24h' },
		{ value: '7d', label: '7d' },
		{ value: '30d', label: '30d' }
	];

	const slotKey = $derived(`${entity}:${entityId}`);
	const usage = $derived(dataUsageFor(slotKey));
	let cardState = $derived($usage);

	const timeSeries = $derived.by(() => {
		if (!cardState.data) return null;
		return deriveTimeSeries(cardState.data.values);
	});

	const chartDatasets = $derived.by(() => {
		if (!timeSeries) return [];
		return [
			{
				label: 'Download',
				data: timeSeries.download,
				borderColor: seriesColor(0),
				backgroundColor: withAlpha(seriesColor(0), 0.1),
				fill: true
			},
			{
				label: 'Upload',
				data: timeSeries.upload,
				borderColor: seriesColor(3),
				backgroundColor: withAlpha(seriesColor(3), 0.1),
				fill: true
			}
		];
	});

	function load(range: DataUsageRange = cardState.range) {
		if (entity === 'device') dataUsageStore.fetchDevice(networkId, entityId, range);
		else if (entity === 'eero') dataUsageStore.fetchEero(networkId, entityId, range);
		else dataUsageStore.fetchProfile(networkId, entityId, range);
	}

	onMount(() => {
		load();
	});
</script>

<Card {title}>
	{#snippet actions()}
		<TimeRangeSelector options={rangeOptions} value={cardState.range} onChange={(r) => load(r)} />
	{/snippet}

	{#if cardState.premiumRequired}
		<div class="locked" role="note">
			<Icon name="lock" />
			<span class="locked-text">Data usage needs an eero Plus subscription.</span>
			<span class="badge badge-premium">eero Plus</span>
		</div>
	{:else if cardState.error}
		<ErrorState message={cardState.error} onRetry={() => load()} />
	{:else if cardState.loading && !cardState.data}
		<Skeleton variant="card" height="200px" />
	{:else}
		<div class="totals">
			<div class="total">
				<span class="total-label text-muted">Download</span>
				<span class="total-value">{formatBytes(cardState.data?.download_bytes)}</span>
			</div>
			<div class="total">
				<span class="total-label text-muted">Upload</span>
				<span class="total-value">{formatBytes(cardState.data?.upload_bytes)}</span>
			</div>
		</div>

		{#if timeSeries}
			<TimeSeriesChart
				title="Download and upload in bytes, last {cardState.range}"
				showTitle={false}
				yAxisLabel="bytes"
				datasets={chartDatasets}
				loading={cardState.loading}
			/>
		{:else if cardState.data && cardState.data.values.length > 0}
			<GenericRecordList
				records={cardState.data.values}
				emptyTitle="No usage data"
				recordLabel={(_r, i) => `Entry ${i + 1}`}
			/>
		{/if}
	{/if}
</Card>

<style>
	.totals {
		display: flex;
		gap: var(--space-6);
		margin-bottom: var(--space-4);
	}

	.total {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.total-label {
		font-size: var(--text-sm);
	}

	.total-value {
		font-size: var(--text-lg);
		font-weight: 600;
	}

	.locked-text {
		flex: 1;
		min-width: 0;
	}
</style>
