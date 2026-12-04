<!--
  Eeros

  Every eero in the mesh as a grid of cards or as a table (Grid / List, remembered per
  browser). Both show the same facts: role, status, clients, mesh quality, uplink, IP address
  and firmware. Sorted by location.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { api } from '$api/client';
	import type { EeroSummary } from '$api/types';
	import { uiStore, selectedNetworkId } from '$stores';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import ExportMenu from '$components/common/ExportMenu.svelte';
	import Icon from '$components/common/Icon.svelte';
	import PageHeader from '$components/common/PageHeader.svelte';
	import SegmentedControl from '$components/common/SegmentedControl.svelte';
	import MeshQuality from '$components/eero/MeshQuality.svelte';
	import { eeroRole, eeroStatusKey } from '$components/eero/mesh-quality';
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
	const VIEW_KEY = 'eero-ui:eeros-view';
	type ViewMode = 'grid' | 'list';
	function loadView(): ViewMode {
		try {
			return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
		} catch {
			return 'grid';
		}
	}
	let viewMode: ViewMode = $state(loadView());
	function setView(next: ViewMode) {
		viewMode = next;
		try {
			localStorage.setItem(VIEW_KEY, next);
		} catch {
			// Storage unavailable: the choice lasts for this page only.
		}
	}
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

	function uplink(eero: EeroSummary): string {
		if (eero.is_gateway) return 'Wired · internet';
		return eero.wired ? 'Wired backhaul' : 'Wireless backhaul';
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

	function getEeroKey(eero: EeroSummary, index: number): string {
		return eero.id || `eero-${index}`;
	}

	function goToEero(eero: EeroSummary) {
		if (eero.id) goto(`/eeros/${eero.id}`);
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
		<Icon name={eero.wired || eero.is_gateway ? 'ethernet' : 'wifi'} size={14} />
		{uplink(eero)}
	</span>
{/snippet}

{#snippet meshQualityCell(eero: EeroSummary)}
	<MeshQuality bars={eero.mesh_quality_bars} />
{/snippet}

{#snippet statusCell(eero: EeroSummary)}
	<StatusBadge variant="status" status={eeroStatusKey(eero.status)} />
{/snippet}

<svelte:head>
	<title>Eeros | Eero Dashboard</title>
</svelte:head>

<PageHeader title="Eeros" meta={eeros.length > 0 ? headerMeta : undefined}>
	{#snippet actions()}
		<SegmentedControl
			label="Layout"
			items={[
				{ id: 'grid', label: 'Grid', icon: 'dashboard' },
				{ id: 'list', label: 'List', icon: 'view-list' }
			]}
			value={viewMode}
			onChange={setView}
		/>
		<ExportMenu data={eeros} filename="eeros" disabled={loading} />
		<Button icon="refresh" onclick={() => fetchEeros(true)} {loading}>Refresh</Button>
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
{:else if viewMode === 'grid'}
	<div class="grid">
		{#each eeros as eero, index (getEeroKey(eero, index))}
			<article class="card span-3 eero-card" aria-labelledby="eero-{eero.id}">
				<header class="card-header">
					<div class="card-header-text">
						<h2 class="t-card-title" id="eero-{eero.id}">
							<a href="/eeros/{eero.id}">{eero.location || eero.model || 'Unknown'}</a>
						</h2>
						<span class="t-meta">{eero.model || '—'}</span>
					</div>
					<div class="card-actions">
						<span class="badge {eero.is_gateway ? 'badge-info' : 'badge-outline'}">
							{eeroRole(eero)}
						</span>
						<StatusBadge variant="status" status={eeroStatusKey(eero.status)} />
					</div>
				</header>
				<div class="card-body">
					<dl class="kv">
						<div>
							<dt>Clients</dt>
							<dd class="num">{eero.connected_clients_count ?? 0}</dd>
						</div>
						<div>
							<dt>Mesh quality</dt>
							<dd><MeshQuality bars={eero.mesh_quality_bars} /></dd>
						</div>
						<div>
							<dt>Uplink</dt>
							<dd>{uplink(eero)}</dd>
						</div>
						<div>
							<dt>IP address</dt>
							<dd class="mono">{eero.ip_address || '—'}</dd>
						</div>
						<div>
							<dt>Firmware</dt>
							<dd class="mono">{eero.firmware_version || '—'}</dd>
						</div>
					</dl>
				</div>
				<footer class="card-footer between">
					<span class="t-meta">
						{eero.led_on === null ? 'LED —' : eero.led_on ? 'LED on' : 'LED off'}
					</span>
					<a class="btn btn-sm" href="/eeros/{eero.id}">
						Details<Icon name="chevron-right" size={14} />
					</a>
				</footer>
			</article>
		{/each}
	</div>
{:else}
	<section class="card" aria-label="Eeros">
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
					key: 'meshQuality',
					header: 'Mesh quality',
					sortable: true,
					accessor: (e) => e.mesh_quality_bars ?? -1,
					render: meshQualityCell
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
			onRowClick={goToEero}
		/>
	</section>
{/if}

<style>
	.nowrap {
		flex-wrap: nowrap;
		white-space: nowrap;
	}

	.eero-card .card-header {
		align-items: flex-start;
	}

	.eero-card .card-body {
		flex: 1;
	}
</style>
