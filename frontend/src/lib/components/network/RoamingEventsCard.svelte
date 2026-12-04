<!--
  RoamingEventsCard

  Device roaming events (eero-ui#431), `GET /metrics/roaming` via `roamingStore`. Used in two
  places with the same component: the network page's "Roaming" tab (networkId only - every
  device on the network, with a "most roaming devices" summary that can filter the list down to
  one device), and the device detail page's roaming section (networkId + deviceId - that one
  device's history only, no summary, no device column).

  The store is shared across both call sites (one store per network/device filter combination at
  a time), so every fetch call here passes `deviceId` explicitly - `null` in network mode unless
  a top roamer is selected - rather than relying on whatever the store already held, per
  lessons-learned "Raw Passthrough + One Shared Session" (same "a store can leak the other view's
  filter" class of bug, here within a single session rather than across logout).

  A busy network logs hundreds of events a day, so the table shows them a page at a time
  (newest first) with "Show more" under it. Event types use neutral tones (Move is info):
  a disconnect is a normal event, not an error.
-->
<script lang="ts">
	import { roamingStore, ROAMING_RANGE_OPTIONS } from '#lib/stores/roaming.js';
	import type { RoamingEvent, RoamingEventType } from '#lib/api/types.js';
	import Card from '#lib/components/common/Card.svelte';
	import DataTable, { type DataTableColumn } from '#lib/components/common/DataTable.svelte';
	import ErrorState from '#lib/components/common/ErrorState.svelte';
	import Skeleton from '#lib/components/common/Skeleton.svelte';
	import EmptyState from '#lib/components/common/EmptyState.svelte';
	import SegmentedControl from '#lib/components/common/SegmentedControl.svelte';
	import Button from '#lib/components/common/Button.svelte';
	import TimeRangeSelector from '#lib/components/common/TimeRangeSelector.svelte';
	import { formatShortDateTime } from '#lib/utils/format-datetime.js';

	interface Props {
		networkId: string;
		/** Omit (or pass `null`) for the network-wide view; a device id scopes to one device. */
		deviceId?: string | null;
	}

	let { networkId, deviceId = null }: Props = $props();

	const isDeviceMode = $derived(!!deviceId);

	let roamingState = $derived($roamingStore);

	// Network-mode-only "most roaming devices" filter, set by clicking a top roamer. Reset
	// whenever the network/device props themselves change (below) so switching networks never
	// carries a stale filter label over.
	let selectedDeviceId: string | null = $state(null);
	let selectedDeviceName: string | null = $state(null);

	// Fetch on mount and whenever `networkId`/`deviceId` change - a single effect covers both,
	// so there is no separate onMount call that could double-fire alongside it.
	$effect(() => {
		const nid = networkId;
		const did = deviceId ?? null;
		selectedDeviceId = null;
		selectedDeviceName = null;
		roamingStore.fetch(nid, { deviceId: did });
	});

	// Long ranges can take a while to compute server-side: after 2 s of loading, say so.
	const SLOW_AFTER_MS = 2000;
	let slow = $state(false);
	$effect(() => {
		if (!roamingState.loading) {
			slow = false;
			return;
		}
		const timer = setTimeout(() => (slow = true), SLOW_AFTER_MS);
		return () => clearTimeout(timer);
	});

	const ALL_DEVICES = '__all__';

	function onRoamerFilter(id: string) {
		if (id === ALL_DEVICES) {
			clearFilter();
			return;
		}
		const roamer = topRoamers.find((r) => r.device_id === id);
		if (roamer) selectTopRoamer(roamer.device_id, roamer.device_name);
	}

	function selectTopRoamer(id: string, name: string) {
		selectedDeviceId = id;
		selectedDeviceName = name;
		roamingStore.fetch(networkId, { deviceId: id });
	}

	function clearFilter() {
		selectedDeviceId = null;
		selectedDeviceName = null;
		roamingStore.fetch(networkId, { deviceId: null });
	}

	function retry() {
		roamingStore.fetch(networkId, { deviceId: roamingState.deviceId });
	}

	// Neutral and info tones only: none of these is a failure, so none is red or green.
	const EVENT_BADGE: Record<RoamingEventType, string> = {
		move: 'badge-info',
		disconnect: 'badge-neutral',
		reconnect: 'badge-neutral'
	};

	function eventLabel(type: RoamingEventType): string {
		if (type === 'move') return 'Move';
		if (type === 'disconnect') return 'Disconnect';
		return 'Reconnect';
	}

	function timeTitle(row: RoamingEvent): string {
		return `${row.timestamp} (change window: ${row.previous_seen} → ${row.timestamp})`;
	}

	function getRowId(row: RoamingEvent): string {
		return `${row.device_id}-${row.timestamp}-${row.event_type}`;
	}

	/** 60 -> "1 min", 210 -> "3.5 min", 30 -> "30 s". */
	function formatResolution(seconds: number): string {
		if (seconds < 60) return `${seconds} s`;
		if (seconds % 60 === 0) {
			const minutes = seconds / 60;
			return minutes === 1 ? '1 min' : `${minutes} min`;
		}
		return `${(seconds / 60).toFixed(1)} min`;
	}

	const columns = $derived.by((): DataTableColumn<RoamingEvent>[] => {
		const cols: DataTableColumn<RoamingEvent>[] = [
			{
				key: 'time',
				header: 'Time',
				required: true,
				primary: isDeviceMode,
				width: '180px',
				render: timeCell
			}
		];
		if (!isDeviceMode) {
			cols.push({
				key: 'device',
				header: 'Device',
				required: true,
				primary: true,
				render: deviceCell
			});
		}
		cols.push({ key: 'event', header: 'Event', required: true, width: '120px', render: eventCell });
		cols.push({
			key: 'change',
			header: 'From → To',
			required: true,
			render: changeCell
		});
		return cols;
	});

	let events = $derived(roamingState.data?.events ?? []);

	/** Rows per page of the events table. */
	const PAGE_SIZE = 50;
	let shownCount = $state(PAGE_SIZE);
	// A new response (range, filter or refresh) starts again at the first page.
	$effect(() => {
		void roamingState.data;
		shownCount = PAGE_SIZE;
	});
	let visibleEvents = $derived(events.slice(0, shownCount));
	let hiddenCount = $derived(Math.max(0, events.length - visibleEvents.length));
	// Sourced from the store's `leaderboard`, not `data.top_roamers`: a
	// device-filtered response's `top_roamers` reflects only the selected
	// device, so rendering from `data` would collapse the strip to one chip.
	let topRoamers = $derived(roamingState.leaderboard ?? []);
	let roamerItems = $derived([
		{ id: ALL_DEVICES, label: 'All devices' },
		...topRoamers.map((r) => ({ id: r.device_id, label: r.device_name, count: `(${r.moves})` }))
	]);

	let emptyMessage = $derived(
		isDeviceMode
			? `This device did not change nodes in the last ${roamingState.range}.`
			: `No roaming events in the last ${roamingState.range}.`
	);
</script>

{#snippet timeCell(row: RoamingEvent)}
	<span title={timeTitle(row)}>{formatShortDateTime(row.timestamp)}</span>
{/snippet}

{#snippet deviceCell(row: RoamingEvent)}
	<div class="cell-primary">
		<a href="/devices/{row.device_id}">{row.device_name}</a>
		{#if row.mac}<span class="sub mono">{row.mac}</span>{/if}
	</div>
{/snippet}

{#snippet eventCell(row: RoamingEvent)}
	<span class="badge {EVENT_BADGE[row.event_type]}">{eventLabel(row.event_type)}</span>
{/snippet}

{#snippet nodeRef(node: RoamingEvent['from_node'])}
	{#if node}
		{#if node.eero_id}
			<a href="/eeros/{node.eero_id}">{node.name}</a>
		{:else}
			{node.name}
		{/if}
	{:else}
		&mdash;
	{/if}
{/snippet}

{#snippet changeCell(row: RoamingEvent)}
	<span class="change-cell">
		{@render nodeRef(row.from_node)}
		<span class="change-arrow" aria-hidden="true">&rarr;</span>
		<span class="sr-only"> to </span>
		{@render nodeRef(row.to_node)}
	</span>
{/snippet}

<Card title="Roaming events" meta="Devices moving between eeros">
	{#snippet actions()}
		<TimeRangeSelector
			options={ROAMING_RANGE_OPTIONS}
			value={roamingState.range}
			onChange={(range) => roamingStore.setRange(range)}
		/>
	{/snippet}

	<div class="stack">
		{#if !isDeviceMode && topRoamers.length > 0}
			<div class="stack-sm">
				<span class="t-label" id="top-roamers-label">Most roaming devices</span>
				<!-- A block wrapper keeps the control at its own width (the column would stretch it);
				     its block padding leaves room for the buttons' focus ring. -->
				<div class="roamer-filter">
					<SegmentedControl
						label="Filter by most roaming device"
						items={roamerItems}
						value={selectedDeviceId ?? ALL_DEVICES}
						onChange={onRoamerFilter}
					/>
				</div>
			</div>
		{/if}

		{#if !isDeviceMode && selectedDeviceId}
			<p class="row text-sm">
				<span>Showing {selectedDeviceName}</span>
				<Button size="sm" variant="ghost" onclick={clearFilter}>Clear</Button>
			</p>
		{/if}

		{#if roamingState.error}
			<!--
				Shown whenever an error is set, even when stale `data` from the same scope is still
				around (a failed retry/range-change) - as a banner above the stale table rather than
				hiding the failure behind data that may no longer be current.
			-->
			<ErrorState message={roamingState.error} onRetry={retry} />
		{/if}

		{#if roamingState.error && events.length === 0}
			<!-- No stale data to fall back to - the error above is the whole story. -->
		{:else if roamingState.loading && events.length === 0}
			<Skeleton variant="table-rows" rows={5} columns={isDeviceMode ? 3 : 4} />
			{#if slow}
				<p class="t-meta" role="status">
					Still working: roaming events for the last {roamingState.range} take a moment to compute.
				</p>
			{/if}
		{:else if events.length === 0}
			<EmptyState compact title="No roaming events" description={emptyMessage} />
		{:else}
			<DataTable
				id={isDeviceMode ? 'roaming-events-device' : 'roaming-events-network'}
				label="Roaming events"
				{columns}
				rows={visibleEvents}
				{getRowId}
				loading={roamingState.loading}
				showColumnToggle={false}
				emptyTitle="No roaming events"
			/>
			{#if hiddenCount > 0}
				<div class="row-between">
					<p class="t-meta" role="status">
						Showing {visibleEvents.length} of {events.length} events
					</p>
					<Button size="sm" onclick={() => (shownCount += PAGE_SIZE)}>
						Show {Math.min(PAGE_SIZE, hiddenCount)} more
					</Button>
				</div>
			{/if}
			<p class="t-meta">
				Times are accurate to one collection cycle (~{formatResolution(
					roamingState.data?.resolution_seconds ?? 60
				)}): an event is stamped at the first sample where the new state was seen.
			</p>
			{#if roamingState.data?.truncated}
				<p class="t-meta">
					Showing the newest {events.length} of {roamingState.data.total_events} events.
				</p>
			{/if}
		{/if}
	</div>
</Card>

<style>
	.roamer-filter {
		padding-block: var(--space-1);
	}

	.change-cell {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}

	.change-arrow {
		color: var(--color-text-muted);
	}
</style>
