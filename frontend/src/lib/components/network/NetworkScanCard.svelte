<!--
  NetworkScanCard

  Network Diagnostics tab card (phase-6.0-revamp.md § 7 WP6, deliverable 6): the network's
  channel/neighbour scan result (`GET /networks/{id}/scan`), a Verified read whose entry shape
  is unfixtured upstream - rendered defensively via RecordTable.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { api, ApiClientError } from '$api/client';
	import Card from '$components/common/Card.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import RecordTable from './RecordTable.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	let scan: Record<string, unknown>[] = $state([]);
	let loading = $state(true);
	let error: string | null = $state(null);
	let unavailable = $state(false);

	async function load() {
		loading = true;
		error = null;
		unavailable = false;
		try {
			const result = await api.networks.getScan(networkId);
			scan = result.scan;
		} catch (err) {
			if (err instanceof ApiClientError && err.type === 'feature_unavailable') {
				unavailable = true;
			} else {
				error = err instanceof Error ? err.message : 'Failed to load network scan';
			}
		} finally {
			loading = false;
		}
	}

	onMount(load);
</script>

<Card title="Network scan" meta="Neighbouring Wi-Fi networks seen by your eeros">
	{#if loading}
		<Skeleton variant="table-rows" rows={3} columns={3} />
	{:else if unavailable}
		<EmptyState compact title="Network scan is not available on this network right now" />
	{:else if error}
		<ErrorState message={error} onRetry={load} />
	{:else}
		<RecordTable
			id="network-scan"
			label="Network scan"
			records={scan}
			emptyTitle="No scan data"
			emptyDescription="No neighbouring networks were detected in the last scan."
		/>
	{/if}
</Card>
