<!--
  EeroConnectionsCard

  Eero detail card: this eero's client/eero
  connections (`GET /eeros/{id}/connections`), a Verified read.

  The backend flattens both the wireless-device list and the per-port interfaces into one typed
  `EeroConnection[]` (`kind`/`entity_type`/`port`/`is_upstream`/`negotiated_speed` - see
  types.ts). They render in the shared DataTable (id `eero-connections`: Detailed / Compact /
  List views, sorting, column choice) inside a height-capped region, so an eero with dozens of
  clients does not stretch the page. Each name links to the connected entity's own page:
  `/devices/{id}` for a client, `/eeros/{id}` for a mesh eero reachable through this one.
  Connection type, port and band are plain text (colour is kept for status); port speeds go
  through `formatPortSpeed` ("1 Gbps", never "P1000").
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { api, ApiClientError } from '$api/client';
	import type { EeroConnection } from '$api/types';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import Card from '$components/common/Card.svelte';
	import DataTable, { type DataTableColumn } from '$components/common/DataTable.svelte';
	import { deviceTypeLabel } from '$components/device/device-type';
	import { bandLabel } from '$components/device/signal';
	import { formatPortSpeed } from '#lib/utils/eero-format.js';

	interface Props {
		eeroId: string;
	}

	let { eeroId }: Props = $props();

	let connections: EeroConnection[] = $state([]);
	let loading = $state(true);
	let error: string | null = $state(null);
	let unavailable = $state(false);

	let wirelessCount = $derived(connections.filter((c) => kindOf(c) === 'wireless').length);
	let wiredCount = $derived(connections.filter((c) => kindOf(c) === 'wired').length);

	function entityHref(connection: EeroConnection): string | null {
		if (!connection.id) return null;
		return connection.entity_type === 'eero'
			? `/eeros/${connection.id}`
			: `/devices/${connection.id}`;
	}

	/** `kind` is null on legacy-shape rows - fall back to their `connection_type`. */
	function kindOf(connection: EeroConnection): 'wired' | 'wireless' | null {
		if (connection.kind) return connection.kind;
		const type = connection.connection_type?.toLowerCase();
		return type === 'wired' || type === 'wireless' ? type : null;
	}

	function displayName(connection: EeroConnection): string {
		return (
			connection.display_name ||
			connection.nickname ||
			connection.hostname ||
			// eero entries (wired upstream/downstream nodes) carry a location, not a display name.
			connection.location ||
			connection.model_name ||
			connection.mac ||
			'Unknown device'
		);
	}

	function connectionLabel(connection: EeroConnection): string {
		const kind = kindOf(connection);
		if (kind === 'wired') return connection.is_upstream ? 'Wired · upstream' : 'Wired';
		if (kind === 'wireless') return 'Wireless';
		return '—';
	}

	/** Band for a wireless client ("5 GHz"), port for a wired one ("Port 1"). */
	function bandOrPort(connection: EeroConnection): string | null {
		if (kindOf(connection) === 'wired') return connection.port ? `Port ${connection.port}` : null;
		return bandLabel(connection.band);
	}

	/** Negotiated port speed for a wired link, RSSI for a wireless one when the API sends it. */
	function linkLabel(connection: EeroConnection): string | null {
		if (connection.negotiated_speed) return formatPortSpeed(connection.negotiated_speed);
		if (typeof connection.signal === 'number') return `${connection.signal} dBm`;
		return null;
	}

	function rowId(connection: EeroConnection, index: number): string {
		return connection.id ?? connection.mac ?? connection.url ?? `connection-${index}`;
	}

	// DataTable needs a stable id per row; the API can omit id, mac and url on odd rows.
	let rows = $derived(connections.map((c, index) => ({ ...c, rowKey: rowId(c, index) })));
	type Row = (typeof rows)[number];

	async function load() {
		loading = true;
		error = null;
		unavailable = false;
		try {
			const result = await api.eeros.getConnections(eeroId);
			connections = result.connections;
		} catch (err) {
			if (err instanceof ApiClientError && err.type === 'feature_unavailable') {
				unavailable = true;
			} else {
				error = err instanceof Error ? err.message : 'Failed to load connections';
			}
		} finally {
			loading = false;
		}
	}

	onMount(load);
</script>

{#snippet nameCell(connection: Row)}
	{@const href = entityHref(connection)}
	<div class="cell-primary">
		{#if href}
			<a {href}>{displayName(connection)}</a>
		{:else}
			<span>{displayName(connection)}</span>
		{/if}
		{#if connection.entity_type === 'eero'}
			<span class="sub">Eero</span>
		{:else if connection.device_type}
			<span class="sub">{deviceTypeLabel(connection.device_type)}</span>
		{/if}
	</div>
{/snippet}

{#snippet connectionCell(connection: Row)}
	{connectionLabel(connection)}
{/snippet}

{#snippet bandOrPortCell(connection: Row)}
	{bandOrPort(connection) ?? '—'}
{/snippet}

{#snippet linkCell(connection: Row)}
	{linkLabel(connection) ?? '—'}
{/snippet}

<Card
	title="Connections"
	meta={!loading && !error && !unavailable && connections.length > 0
		? `${wirelessCount} wireless · ${wiredCount} wired`
		: undefined}
	class="span-12"
	flush
>
	{#if loading}
		<div class="inset"><Skeleton variant="table-rows" rows={3} columns={4} /></div>
	{:else if unavailable}
		<p class="t-meta inset">Connections are not available on this eero right now.</p>
	{:else if error}
		<ErrorState compact message={error} onRetry={load} />
	{:else if connections.length === 0}
		<EmptyState
			compact
			icon="devices"
			title="No connections"
			description="No clients are currently connected to this eero."
		/>
	{:else}
		<div class="connections">
			<DataTable
				id="eero-connections"
				label="Connections"
				stickyHeader={false}
				columns={[
					{
						key: 'name',
						header: 'Device',
						required: true,
						primary: true,
						sortable: true,
						accessor: (c) => displayName(c).toLowerCase(),
						render: nameCell
					},
					{
						key: 'connection',
						header: 'Connection',
						sortable: true,
						accessor: (c) => connectionLabel(c),
						render: connectionCell
					},
					{
						key: 'bandOrPort',
						header: 'Band or port',
						sortable: true,
						accessor: (c) => bandOrPort(c),
						render: bandOrPortCell
					},
					{
						key: 'link',
						header: 'Link',
						accessor: (c) => linkLabel(c),
						render: linkCell
					}
				] as DataTableColumn<Row>[]}
				{rows}
				getRowId={(c) => c.rowKey}
				emptyTitle="No connections"
			/>
		</div>
	{/if}
</Card>

<style>
	.inset {
		padding: var(--space-4);
	}

	/* DataTable's toolbar gets the card's inset inside this flush card. */
	.connections :global(.data-table-toolbar) {
		margin: 0;
		padding: var(--space-3) var(--space-4);
	}

	/* An eero can carry dozens of clients: about ten rows show, the rest scroll inside the card
	   under the column headers (sticky within this region). */
	.connections :global(.table-wrap) {
		max-height: calc(var(--row-height) * 10 + var(--row-height-compact));
		overflow-y: auto;
	}
</style>
