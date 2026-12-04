<!--
  DataUsageCard

  Network Overview: data usage from the eero cloud, as three cards. "Data usage" holds the
  range selector, the download/upload totals (`GET /networks/{id}/data-usage`) and the time-series
  chart (only when `deriveTimeSeries` finds a usable shape in `values`, the upstream shape is not
  guaranteed; otherwise a `GenericRecordList` shows the raw values). "Usage by category"
  (`/data-usage/breakdown`) and "Top devices" (`/data-usage/devices`, the ten largest, each named
  and linked like the device list) follow it. Wrapped in `<PremiumGate feature="Data usage">` by
  the caller; a 402 collapses to one slim locked row.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { dataUsageFor, dataUsageStore, type DataUsageRange } from '$stores/dataUsage';
	import { devicesStore } from '$stores';
	import Card from '$components/common/Card.svelte';
	import TimeRangeSelector from '$components/common/TimeRangeSelector.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import GenericRecordList from '$components/common/GenericRecordList.svelte';
	import DataTable, { type DataTableColumn } from '$components/common/DataTable.svelte';
	import Icon from '$components/common/Icon.svelte';
	import TableViewSwitch, {
		loadTableView,
		type TableView
	} from '$components/common/TableViewSwitch.svelte';
	import TimeSeriesChart from '#lib/components/charts/TimeSeriesChart.svelte';
	import { seriesColor, withAlpha } from '#lib/charts/defaults.js';
	import { formatBytes } from '#lib/utils/format-bytes.js';
	import {
		deriveTimeSeries,
		labelOf,
		downloadOf,
		uploadOf,
		usageDeviceIdentity,
		usagePointLabel,
		type UsageDeviceIdentity
	} from '#lib/utils/data-usage.js';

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

	interface DeviceRow {
		record: Record<string, unknown>;
		index: number;
		identity: UsageDeviceIdentity;
	}

	function totalOf(record: Record<string, unknown>): number {
		return (downloadOf(record) ?? 0) + (uploadOf(record) ?? 0);
	}

	// Ranked by total; the Total column is shown so the order is visible.
	const topDevices = $derived.by((): DeviceRow[] => {
		const raw = devices.data?.values ?? [];
		const known = $devicesStore.devices;
		return raw
			.map((record, index) => ({ record, index }))
			.sort((a, b) => totalOf(b.record) - totalOf(a.record))
			.slice(0, 10)
			.map((row) => ({ ...row, identity: usageDeviceIdentity(row.record, known) }));
	});

	let devicesView = $state<TableView>(loadTableView('data-usage-devices'));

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
			accessor: (row) => row.identity.name,
			render: deviceCell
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

	/** "1.4 GB" -> { value: "1.4", unit: "GB" }, for a stat with a separate unit element. */
	function splitBytes(bytes: number | null | undefined): { value: string; unit: string } {
		const text = formatBytes(bytes);
		const space = text.lastIndexOf(' ');
		return space === -1
			? { value: text, unit: '' }
			: { value: text.slice(0, space), unit: text.slice(space + 1) };
	}

	let loaded = $derived(!network.premiumRequired && !network.error && !!network.data);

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

{#snippet deviceCell(row: DeviceRow)}
	<div class="cell-primary">
		{#if row.identity.id}
			<a href="/devices/{row.identity.id}">{row.identity.name}</a>
		{:else}
			<span>{row.identity.name}</span>
		{/if}
		{#if row.identity.manufacturer}<span class="sub">{row.identity.manufacturer}</span>{/if}
	</div>
{/snippet}

{#snippet total(bytes: number | null | undefined)}
	{@const parts = splitBytes(bytes)}
	<span class="t-stat">
		{parts.value}{#if parts.unit}<span class="t-stat-unit">&nbsp;{parts.unit}</span>{/if}
	</span>
{/snippet}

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
		<TimeRangeSelector
			options={rangeOptions}
			value={network.range}
			onChange={(r) => load(r)}
			label="Data usage time range"
		/>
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
			<dl class="row totals">
				<div class="stat">
					<dt class="stat-label">Download</dt>
					<dd>{@render total(network.data?.download_bytes)}</dd>
				</div>
				<div class="stat">
					<dt class="stat-label">Upload</dt>
					<dd>{@render total(network.data?.upload_bytes)}</dd>
				</div>
			</dl>

			{#if timeSeries}
				<TimeSeriesChart
					title="Data usage"
					showTitle={false}
					yAxisLabel="bytes"
					datasets={chartDatasets}
					loading={network.loading}
				/>
			{:else if network.data && network.data.values.length > 0}
				<GenericRecordList
					records={network.data.values}
					emptyTitle="No usage data"
					recordLabel={usagePointLabel}
				/>
			{/if}
		</div>
	{/if}
</Card>

{#if loaded}
	{#if breakdownRows.length > 0}
		<Card title="Usage by category" flush={breakdownIsTabular}>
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
		</Card>
	{/if}

	<Card title="Top devices" meta="The ten devices that used the most data" flush>
		{#snippet actions()}
			<!-- Like DataTable's own switch: only worth offering from four rows. -->
			{#if topDevices.length >= 4}
				<TableViewSwitch
					bind:view={devicesView}
					tableId="data-usage-devices"
					label="View for top devices"
				/>
			{/if}
		{/snippet}
		<DataTable
			id="data-usage-devices"
			label="Top devices by total data"
			columns={deviceColumns}
			rows={topDevices}
			{getRowId}
			bind:view={devicesView}
			showViewSwitch={false}
			loading={devices.loading}
			emptyTitle="No per-device usage data"
			showColumnToggle={false}
		/>
	</Card>
{/if}

<style>
	.totals {
		gap: var(--space-8);
		margin: 0;
	}

	.totals dd {
		margin: 0;
	}
</style>
