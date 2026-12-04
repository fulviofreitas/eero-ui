<!--
  EventsCard

  Network Diagnostics tab card:
  the network's app events (`GET /networks/{id}/events`), most recent first.
  A Verified read whose entry shape is unfixtured upstream - rendered
  defensively via the shared EventsTable, with a "load older" action using
  the last-loaded event's timestamp as the pagination cursor (backend
  contract).
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { eventsStore } from '$stores/events';
	import Card from '$components/common/Card.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import EventsTable from '$components/common/EventsTable.svelte';
	import Button from '$components/common/Button.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	let cardState = $derived($eventsStore);

	function load() {
		eventsStore.fetch(networkId);
	}

	function loadMore() {
		eventsStore.loadMore(networkId);
	}

	onMount(load);
</script>

<Card title="Events">
	{#if cardState.loading && cardState.events.length === 0}
		<Skeleton variant="table-rows" rows={5} columns={3} />
	{:else if cardState.unavailable}
		<EmptyState compact title="Events are not available on this network right now" />
	{:else if cardState.error && cardState.events.length === 0}
		<ErrorState message={cardState.error} onRetry={load} />
	{:else}
		<EventsTable
			id="network-events"
			events={cardState.events}
			loading={cardState.loading}
			emptyTitle="No events"
			emptyDescription="No app events have been recorded yet."
		/>
		{#if cardState.error}
			<ErrorState
				message={cardState.error}
				onRetry={loadMore}
				retryLabel="Try loading older again"
			/>
		{:else if cardState.hasMore && cardState.events.length > 0}
			<div class="row load-more">
				<Button
					variant="secondary"
					type="button"
					onclick={loadMore}
					loading={cardState.loadingMore}
				>
					Load older
				</Button>
			</div>
		{/if}
	{/if}
</Card>

<style>
	.load-more {
		margin-top: var(--space-4);
		justify-content: center;
	}
</style>
