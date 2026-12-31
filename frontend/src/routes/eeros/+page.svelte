<!--
  Eeros

  Every eero in the mesh in the shared DataTable (id `eeros`), whose Detailed / Compact / List
  views are the page's only view control, the same as Profiles: role, model, IP address,
  clients, uplink, upstream eero, mesh quality, firmware, status light and status. Sorted by
  location.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { api } from '$api/client';
	import type { EeroSummary } from '$api/types';
	import { uiStore, selectedNetworkId } from '$stores';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import ExportMenu from '$components/common/ExportMenu.svelte';
	import Icon from '$components/common/Icon.svelte';
	import PageHeader from '$components/common/PageHeader.svelte';
	import MeshQuality from '$components/eero/MeshQuality.svelte';
	import {
		eeroRole,
		eeroStatusKey,
		upstreamLabel,
		uplinkLabel
	} from '$components/eero/mesh-quality';
	import DataTable, {
		type DataTableColumn,
		type SortDirection
	} from '$components/common/DataTable.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Button from '$components/common/Button.svelte';

	let eeros: EeroSummary[] = $state([]);
	let loading = $state(true);
	let error: string | null = $state(null);
	let updatedAt = $state<Date | null>(null);
	let lastNetworkId: string | null = $state(null);

	// Default sort is location ascending (house rule - see lessons-learned.md); DataTable is
	// driven in controlled mode so the header reflects that default instead of only the data.
	let sortBy: string | null = $state('location');
	let sortDirection: SortDirection = $state('ascending');

	function handleSort(key: string | null, direction: SortDirection) {
		sortBy = key;
		sortDirection = direction;
	}

	onMount(async () => {
		lastNetworkId = $selectedNetworkId;
		await fetchEeros();
	});

	async function fetchEeros(refresh = false) {
		loading = true;
		error = null;
		try {
			const result = await api.eeros.list(refresh);
			// Ensure we have an array, filter out invalid entries, and sort alphabetically by location
			eeros = Array.isArray(result)
				? result
						.filter((e) => e && e.id)
						.sort((a, b) => {
							const nameA = (a.location || a.model || '').toLowerCase();
							const nameB = (b.location || b.model || '').toLowerCase();
							return nameA.localeCompare(nameB);
						})
				: [];
		} catch (err) {
			console.error('Failed to load eeros:', err);
			error = err instanceof Error ? err.message : 'Failed to load eero nodes';
			uiStore.error(error);
			eeros = [];
		} finally {
			loading = false;
			updatedAt = new Date();
		}
	}

	function uplinkIcon(eero: EeroSummary): 'ethernet' | 'wifi' | null {
		if (eero.is_gateway || eero.backhaul_type === 'wired') return 'ethernet';
		return eero.backhaul_type === 'wireless' ? 'wifi' : null;
	}

	let onlineCount = $derived(eeros.filter((e) => eeroStatusKey(e.status) === 'online').length);
	let firmwareVersions = $derived([
		...new Set(eeros.map((e) => e.firmware_version).filter((v): v is string => !!v))
	]);
	let headerMeta = $derived(
		[
			`${eeros.length} ${eeros.length === 1 ? 'eero' : 'eeros'}`,
			`${onlineCount} online`,
			firmwareVersions.length === 1 ? `firmware ${firmwareVersions[0]}` : null,
			updatedAt
				? `updated ${updatedAt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
				: null
		]
			.filter(Boolean)
			.join(' · ')
	);

	function ledLabel(eero: EeroSummary): string {
		return eero.led_on === null || eero.led_on === undefined ? '—' : eero.led_on ? 'On' : 'Off';
	}

	// React to network changes
	$effect(() => {
		if ($selectedNetworkId && $selectedNetworkId !== lastNetworkId && lastNetworkId !== null) {
			lastNetworkId = $selectedNetworkId;
			fetchEeros(true);
		}
	});
</script>

{#snippet locationCell(eero: EeroSummary)}
	<div class="cell-primary">
		<a href="/eeros/{eero.id}">{eero.location || eero.model || 'Unknown'}</a>
		<span class="sub">{eeroRole(eero)}</span>
	</div>
{/snippet}

{#snippet modelCell(eero: EeroSummary)}
	{eero.model || '—'}
{/snippet}

{#snippet ipAddressCell(eero: EeroSummary)}
	<span class="mono">{eero.ip_address || '—'}</span>
{/snippet}

{#snippet clientsCell(eero: EeroSummary)}
	{eero.connected_clients_count ?? 0}
{/snippet}

{#snippet connectionCell(eero: EeroSummary)}
	<span class="row nowrap">
		{#if uplinkIcon(eero)}<Icon name={uplinkIcon(eero)!} size={14} />{/if}
		{uplinkLabel(eero)}
	</span>
{/snippet}

{#snippet upstreamCell(eero: EeroSummary)}
	{#if eero.upstream_eero_id}
		<a href="/eeros/{eero.upstream_eero_id}">{upstreamLabel(eero)}</a>
	{:else}
		{upstreamLabel(eero)}
	{/if}
{/snippet}

{#snippet meshQualityCell(eero: EeroSummary)}
	<MeshQuality bars={eero.mesh_quality_bars} />
{/snippet}

{#snippet firmwareCell(eero: EeroSummary)}
	<span class="mono">{eero.firmware_version || '—'}</span>
{/snippet}

{#snippet ledCell(eero: EeroSummary)}
	{ledLabel(eero)}
{/snippet}

{#snippet statusCell(eero: EeroSummary)}
	<StatusBadge variant="status" status={eeroStatusKey(eero.status)} />
{/snippet}

<svelte:head>
	<title>Eeros | Eero Dashboard</title>
</svelte:head>

<PageHeader title="Eeros" meta={eeros.length > 0 ? headerMeta : undefined}>
	{#snippet actions()}
		<ExportMenu data={eeros} filename="eeros" disabled={loading} />
		<Button variant="secondary" icon="refresh" onclick={() => fetchEeros(true)} {loading}>
			Refresh
		</Button>
	{/snippet}
</PageHeader>

{#if loading && eeros.length === 0}
	<Skeleton variant="table-rows" rows={4} columns={6} />
{:else if error}
	<ErrorState title="Could not load eeros" message={error} onRetry={() => fetchEeros(true)} />
{:else if eeros.length === 0}
	<EmptyState
		icon="eeros"
		title="No eero nodes found."
		description="Eeros appear here once they are set up in the eero app."
	/>
{:else}
	<section class="card list-card" aria-label="Eeros">
		<DataTable
			id="eeros"
			label="Eeros"
			columns={[
				{
					key: 'location',
					header: 'Eero',
					required: true,
					primary: true,
					sortable: true,
					accessor: (e) => (e.location || e.model || '').toLowerCase(),
					render: locationCell
				},
				{
					key: 'model',
					header: 'Model',
					sortable: true,
					accessor: (e) => e.model ?? '',
					render: modelCell
				},
				{ key: 'ipAddress', header: 'IP address', render: ipAddressCell },
				{
					key: 'clients',
					header: 'Clients',
					sortable: true,
					align: 'right',
					accessor: (e) => e.connected_clients_count ?? 0,
					render: clientsCell
				},
				{ key: 'connection', header: 'Uplink', render: connectionCell },
				{
					key: 'upstream',
					header: 'Upstream',
					sortable: true,
					accessor: (e) => upstreamLabel(e).toLowerCase(),
					render: upstreamCell
				},
				{
					key: 'meshQuality',
					header: 'Mesh quality',
					sortable: true,
					accessor: (e) => e.mesh_quality_bars ?? -1,
					render: meshQualityCell
				},
				{
					key: 'firmware',
					header: 'Firmware',
					sortable: true,
					accessor: (e) => e.firmware_version ?? '',
					render: firmwareCell
				},
				{
					key: 'led',
					header: 'LED',
					sortable: true,
					accessor: (e) => ledLabel(e),
					render: ledCell
				},
				{
					key: 'status',
					header: 'Status',
					sortable: true,
					accessor: (e) => e.status ?? '',
					render: statusCell
				}
			] as DataTableColumn<EeroSummary>[]}
			rows={eeros}
			getRowId={(e) => e.id}
			emptyTitle="No eero nodes found."
			{sortBy}
			{sortDirection}
			onSort={handleSort}
		/>
	</section>
{/if}

<style>
	.nowrap {
		flex-wrap: nowrap;
		white-space: nowrap;
	}
</style>
