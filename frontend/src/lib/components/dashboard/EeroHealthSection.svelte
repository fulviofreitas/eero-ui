<!--
  EeroHealthSection

  Dashboard "Eero health": one row per eero (status, model, clients, mesh quality, uplink, upstream) in
  the shared DataTable, so it gets Detailed / Compact / List like every other table (List is
  the default on narrow screens). The table code is fetched after the dashboard's first
  render, so the dashboard's first load does not carry it.
-->
<script lang="ts">
	import type { EeroSummary } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import type { DataTableColumn } from '$components/common/DataTable.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import TableViewSwitch, {
		VIEW_SWITCH_MIN_ROWS,
		loadTableView,
		type TableView
	} from '#lib/components/common/TableViewSwitch.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import Icon from '$components/common/Icon.svelte';
	import MeshQuality from '$components/eero/MeshQuality.svelte';
	import {
		backhaulShort,
		eeroRole,
		eeroStatusKey,
		upstreamLabel
	} from '$components/eero/mesh-quality';

	interface Props {
		eeros: EeroSummary[];
	}

	let { eeros }: Props = $props();

	const TABLE_ID = 'dashboard-eero-health';
	let view: TableView = $state(loadTableView(TABLE_ID));

	// Gateway first, then by location (the app's alphabetical convention).
	let rows = $derived(
		[...eeros].sort(
			(a, b) =>
				Number(b.is_gateway) - Number(a.is_gateway) ||
				(a.location ?? a.model).localeCompare(b.location ?? b.model)
		)
	);

	const columns: DataTableColumn<EeroSummary>[] = [
		{ key: 'name', header: 'Eero', primary: true, required: true, render: nameCell },
		{ key: 'status', header: 'Status', render: statusCell },
		{ key: 'model', header: 'Model', accessor: (e) => e.model || '—' },
		{
			key: 'clients',
			header: 'Clients',
			align: 'right',
			accessor: (e) => e.connected_clients_count
		},
		{ key: 'mesh', header: 'Mesh quality', render: meshCell },
		{ key: 'uplink', header: 'Uplink', accessor: backhaulShort },
		{ key: 'upstream', header: 'Upstream', accessor: upstreamLabel }
	];
</script>

{#snippet nameCell(eero: EeroSummary)}
	<div class="cell-primary">
		<a href="/eeros/{eero.id}">{eero.location || eero.model}</a>
		<span class="sub">{eeroRole(eero)}</span>
	</div>
{/snippet}

{#snippet statusCell(eero: EeroSummary)}
	<StatusBadge variant="status" status={eeroStatusKey(eero.status)} />
{/snippet}

{#snippet meshCell(eero: EeroSummary)}
	<MeshQuality bars={eero.mesh_quality_bars} />
{/snippet}

<section class="section" aria-labelledby="eero-health">
	<div class="section-header">
		<h2 class="t-section-title" id="eero-health">Eero health</h2>
		<div class="row">
			<!-- Same threshold as DataTable's own switch: below it the three views look alike. -->
			{#if rows.length >= VIEW_SWITCH_MIN_ROWS}
				<TableViewSwitch bind:view tableId={TABLE_ID} label="View for Eero health" />
			{/if}
			<a href="/eeros" class="t-meta row">All eeros<Icon name="chevron-right" size={14} /></a>
		</div>
	</div>
	<Card flush>
		{#await import('$components/common/DataTable.svelte')}
			<Skeleton variant="card" height="160px" />
		{:then { default: DataTable }}
			<DataTable
				id={TABLE_ID}
				label="Eero health"
				bind:view
				showViewSwitch={false}
				showColumnToggle={false}
				stickyHeader={false}
				{columns}
				{rows}
				getRowId={(e) => e.id}
				emptyTitle="No eeros found"
			/>
		{/await}
	</Card>
</section>
