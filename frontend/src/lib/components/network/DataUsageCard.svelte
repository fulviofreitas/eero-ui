<!--
  DataUsageCard

  Network Overview tab card (phase-6.0-revamp.md § 7 WP6, deliverable 7):
  totals (`GET /networks/{id}/data-usage`), a breakdown
  (`/data-usage/breakdown`) and a top-N per-device table
  (`/data-usage/devices`). Wrapped in `<PremiumGate feature="Data usage">` by
  the caller. Renders totals as human-readable bytes always; the time-series
  chart only appears when `deriveTimeSeries` can find a usable shape in
  `values` (the upstream shape is not guaranteed) - otherwise a
  `GenericRecordList` shows the raw values.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { dataUsageFor, dataUsageStore, type DataUsageRange } from '$stores/dataUsage';
	import Card from '$components/common/Card.svelte';
	import TimeRangeSelector from '$components/common/TimeRangeSelector.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import GenericRecordList from '$components/common/GenericRecordList.svelte';
	import DataTable, { type DataTableColumn } from '$components/common/DataTable.svelte';
	import Icon from '$components/common/Icon.svelte';
	import TimeSeriesChart from '#lib/components/charts/TimeSeriesChart.svelte';
	import { seriesColor, withAlpha } from '#lib/charts/defaults.js';
	import { formatBytes } from '#lib/utils/format-bytes.js';
	import { deriveTimeSeries, labelOf, downloadOf, uploadOf } from '#lib/utils/data-usage.js';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	const rangeOptions: { value: DataUsageRange; label: string }[] = [
		{ value: '24h', label: '24h' },
		{ value: '7d', label: '7d' },
		{ value: '30d', label: '30d' }
	];

	let networkUsage = dataUsageFor('network');
	let breakdownUsage = dataUsageFor('breakdown');
	let devicesUsage = dataUsageFor('devices');

	let network = $derived($networkUsage);
	let breakdown = $derived($breakdownUsage);
	let devices = $derived($devicesUsage);

	const timeSeries = $derived.by(() => {
		if (!network.data) return null;
		return deriveTimeSeries(network.data.values);
	});

	// The chart's axis shows one humanised unit (GB, MB, ...) picked from the largest value,
	// instead of raw byte counts.
	const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];
	const axisUnit = $derived.by(() => {
		if (!timeSeries) return { label: 'B', divisor: 1 };
		const max = Math.max(
			0,
			...timeSeries.download.map((p) => p.y),
			...timeSeries.upload.map((p) => p.y)
		);
		let index = 0;
		while (index < UNITS.length - 1 && max >= 1000 ** (index + 1)) index++;
		return { label: UNITS[index], divisor: 1000 ** index };
	});

	function scaled(points: { x: number; y: number }[]) {
		return points.map((p) => ({ x: p.x, y: Math.round((p.y / axisUnit.divisor) * 100) / 100 }));
	}

	const chartDatasets = $derived.by(() => {
		if (!timeSeries) return [];
		return [
			{
				label: 'Download',
				data: scaled(timeSeries.download),
				borderColor: seriesColor(0),
				backgroundColor: withAlpha(seriesColor(0), 0.1),
				fill: true
			},
			{
				label: 'Upload',
				data: scaled(timeSeries.upload),
				borderColor: seriesColor(3),
				backgroundColor: withAlpha(seriesColor(3), 0.1),
				fill: true
			}
		];
	});

	interface DeviceRow {
		record: Record<string, unknown>;
		index: number;
	}

	function totalOf(record: Record<string, unknown>): number {
		return (downloadOf(record) ?? 0) + (uploadOf(record) ?? 0);
	}

	// Ranked by total; the Total column is shown so the order is visible.
	const topDevices = $derived.by((): DeviceRow[] => {
		const raw = devices.data?.values ?? [];
		return raw
			.map((record, index) => ({ record, index }))
			.sort((a, b) => totalOf(b.record) - totalOf(a.record))
			.slice(0, 10);
	});

	interface BreakdownRow {
		record: Record<string, unknown>;
		index: number;
	}

	const breakdownRows = $derived(
		(breakdown.data?.values ?? []).map((record, index) => ({ record, index }))
	);
	/** Breakdown entries with byte counts read as a table; anything else falls back to raw. */
	const breakdownIsTabular = $derived(
		breakdownRows.length > 0 &&
			breakdownRows.every((r) => downloadOf(r.record) !== null || uploadOf(r.record) !== null)
	);

	function humanLabel(record: Record<string, unknown>): string {
		const raw = record.category ?? record.name ?? record.type ?? labelOf(record);
		const text = String(raw ?? '—').replace(/_/g, ' ');
		return text.charAt(0).toUpperCase() + text.slice(1);
	}

	const breakdownColumns: DataTableColumn<BreakdownRow>[] = [
		{
			key: 'category',
			header: 'Category',
			required: true,
			primary: true,
			accessor: (row) => humanLabel(row.record)
		},
		{
			key: 'download',
			header: 'Download',
			align: 'right',
			sortable: true,
			accessor: (row) => downloadOf(row.record) ?? 0,
			render: breakdownDownloadCell
		},
		{
			key: 'upload',
			header: 'Upload',
			align: 'right',
			sortable: true,
			accessor: (row) => uploadOf(row.record) ?? 0,
			render: breakdownUploadCell
		}
	];

	const deviceColumns: DataTableColumn<DeviceRow>[] = [
		{
			key: 'label',
			header: 'Device',
			required: true,
			primary: true,
			accessor: (row) => labelOf(row.record)
		},
		{
			key: 'download',
			header: 'Download',
			align: 'right',
			accessor: (row) => downloadOf(row.record) ?? 0,
			render: downloadCell
		},
		{
			key: 'upload',
			header: 'Upload',
			align: 'right',
			accessor: (row) => uploadOf(row.record) ?? 0,
			render: uploadCell
		},
		{
			key: 'total',
			header: 'Total',
			align: 'right',
			accessor: (row) => totalOf(row.record),
			render: totalCell
		}
	];

	function getRowId(row: DeviceRow): string {
		return String(row.record.mac ?? row.record.id ?? row.index);
	}

	function load(range: DataUsageRange = network.range) {
		dataUsageStore.fetchNetwork(networkId, range);
		dataUsageStore.fetchBreakdown(networkId, range);
		dataUsageStore.fetchDevices(networkId, range);
	}

	onMount(() => {
		load();
	});
</script>

{#snippet downloadCell(row: DeviceRow)}
	{formatBytes(downloadOf(row.record))}
{/snippet}

{#snippet uploadCell(row: DeviceRow)}
	{formatBytes(uploadOf(row.record))}
{/snippet}

{#snippet totalCell(row: DeviceRow)}
	{formatBytes(totalOf(row.record))}
{/snippet}

{#snippet breakdownDownloadCell(row: BreakdownRow)}
	{formatBytes(downloadOf(row.record))}
{/snippet}

{#snippet breakdownUploadCell(row: BreakdownRow)}
	{formatBytes(uploadOf(row.record))}
{/snippet}

<Card title="Data usage" meta="From the eero cloud">
	{#snippet actions()}
		<TimeRangeSelector options={rangeOptions} value={network.range} onChange={(r) => load(r)} />
	{/snippet}

	{#if network.premiumRequired}
		<div class="locked" role="note">
			<Icon name="lock" size={16} />
			<span>Data usage requires eero Plus or eero Secure on this network.</span>
			<span class="badge badge-premium">eero Plus</span>
		</div>
	{:else if network.error}
		<ErrorState message={network.error} onRetry={() => load()} />
	{:else if network.loading && !network.data}
		<Skeleton variant="card" height="220px" />
	{:else}
		<div class="stack">
			<div class="row totals">
				<div class="stat">
					<span class="stat-label">Download</span>
					<span class="t-stat">{formatBytes(network.data?.download_bytes)}</span>
				</div>
				<div class="stat">
					<span class="stat-label">Upload</span>
					<span class="t-stat">{formatBytes(network.data?.upload_bytes)}</span>
				</div>
			</div>

			{#if timeSeries}
				<TimeSeriesChart
					title="Data usage in {axisUnit.label}"
					yAxisLabel={axisUnit.label}
					datasets={chartDatasets}
					loading={network.loading}
				/>
			{:else if network.data && network.data.values.length > 0}
				<GenericRecordList
					records={network.data.values}
					emptyTitle="No usage data"
					recordLabel={(_r, i) => `Entry ${i + 1}`}
				/>
			{/if}

			{#if breakdownRows.length > 0}
				<div class="subsection">
					<h3 class="t-eyebrow">Breakdown</h3>
					{#if breakdownIsTabular}
						<DataTable
							id="data-usage-breakdown"
							label="Data usage by category"
							columns={breakdownColumns}
							rows={breakdownRows}
							getRowId={(row) => String(row.index)}
							showColumnToggle={false}
						/>
					{:else}
						<GenericRecordList
							records={breakdown.data?.values ?? []}
							emptyTitle="No breakdown data"
							recordLabel={(_r, i) => `Entry ${i + 1}`}
						/>
					{/if}
				</div>
			{/if}

			<div class="subsection">
				<h3 class="t-eyebrow">Top devices</h3>
				<DataTable
					id="data-usage-devices"
					label="Top devices by total data"
					columns={deviceColumns}
					rows={topDevices}
					{getRowId}
					loading={devices.loading}
					emptyTitle="No per-device usage data"
					showColumnToggle={false}
				/>
			</div>
		</div>
	{/if}
</Card>

<style>
	.totals {
		gap: var(--space-8);
	}
</style>
