<!--
  EeroConnectionsCard

  Eero detail card (phase-6.0-revamp.md § 7 WP6, deliverable 5): this eero's client/eero
  connections (`GET /eeros/{id}/connections`), a Verified read.

  Consistency pass (2026-10-07): the backend now flattens both the wireless-device list and the
  per-port interfaces into one typed `EeroConnection[]` (`kind`/`entity_type`/`port`/
  `is_upstream`/`negotiated_speed` - see types.ts), so this renders a proper row per connection
  instead of delegating to GenericRecordList. Each row links to the connected entity's own
  detail page: `/devices/{id}` for a client, `/eeros/{id}` for a mesh eero reachable through
  this one.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { api, ApiClientError } from '$api/client';
	import type { EeroConnection } from '$api/types';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import Card from '$components/common/Card.svelte';
	import { deviceTypeLabel } from '$components/device/device-type';
	import { bandLabel } from '$components/device/signal';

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

<Card
	title="Connections"
	meta={!loading && !error && !unavailable && connections.length > 0
		? `${wirelessCount} wireless · ${wiredCount} wired`
		: undefined}
	class="span-6"
	flush
>
	{#if loading}
		<div class="inset"><Skeleton variant="table-rows" rows={3} columns={3} /></div>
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
		<ul class="list-rows">
			{#each connections as connection, index (connection.id ?? connection.mac ?? index)}
				{@const href = entityHref(connection)}
				<li class="list-row">
					<div class="cell-primary">
						{#if href}
							<a {href}>{displayName(connection)}</a>
						{:else}
							<span>{displayName(connection)}</span>
						{/if}
						{#if connection.device_type}
							<span class="sub">{deviceTypeLabel(connection.device_type)}</span>
						{/if}
					</div>
					<div class="row connection-meta">
						{#if kindOf(connection) === 'wired'}
							<span class="badge badge-info">
								Wired{connection.port ? ` · Port ${connection.port}` : ''}
							</span>
							{#if connection.is_upstream}
								<span class="badge badge-warning">Upstream</span>
							{/if}
							{#if connection.negotiated_speed}
								<span class="t-meta">
									{connection.negotiated_speed}
								</span>
							{/if}
						{:else if kindOf(connection) === 'wireless'}
							<span class="badge badge-success">
								Wireless{connection.band ? ` · ${bandLabel(connection.band)}` : ''}
							</span>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</Card>

<style>
	.inset {
		padding: var(--space-4);
	}

	.connection-meta {
		justify-content: flex-end;
	}
</style>
