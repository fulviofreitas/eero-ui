<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import {
		devicesStore,
		deviceFilters,
		filteredDevices,
		deviceCounts,
		isDevicesLoading,
		selectionMode,
		selectedDevices,
		toggleSelectionMode,
		clearSelection,
		hasDeviceFilterParams,
		deviceFiltersToSearchParams,
		deviceFiltersFromSearchParams,
		deviceFiltersFromStorage,
		defaultDeviceFilters,
		DEVICE_FILTERS_STORAGE_KEY
	} from '$stores';
	import type { DeviceSummary } from '$api/types';
	import { api } from '$api/client';
	import { uiStore } from '$stores';
	import DataTable, {
		type DataTableColumn,
		type SortDirection
	} from '$components/common/DataTable.svelte';
	import VirtualBody from '$components/common/VirtualBody.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import PageHeader from '$components/common/PageHeader.svelte';
	import SegmentedControl from '$components/common/SegmentedControl.svelte';
	import DeviceRow from './DeviceRow.svelte';
	import ExportMenu from '$components/common/ExportMenu.svelte';
	import Icon from '$components/common/Icon.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import { deviceTypeLabel } from './device-type';
	import Dropdown, { type DropdownItem } from '$components/common/Dropdown.svelte';
	import Button from '$components/common/Button.svelte';

	/** Above this many filtered rows, DataTable renders VirtualBody instead of its own `<tbody>`. */
	const VIRTUALIZE_THRESHOLD = 60;

	let refreshing = $state(false);
	let profiles: { id: string; name: string }[] = $state([]);
	let loadingProfiles = $state(false);
	let assigningProfile = $state(false);

	// Mirrors DataTable's resolved visible-column set (see DataTable's `onVisibleColumnsChange`)
	// so the name column can suppress its manufacturer sub-label once the Manufacturer column
	// itself is shown, without DataTable needing to know anything about device-list semantics.
	let visibleColumnKeys = $state(
		new Set(['name', 'ip', 'mac', 'connection', 'connectedTo', 'status', 'actions'])
	);

	let selectedCount = $derived($selectedDevices.size);

	let hasActiveFilters = $derived(
		!!$deviceFilters.search ||
			$deviceFilters.status !== 'all' ||
			$deviceFilters.connectionType !== 'all' ||
			$deviceFilters.frequency !== 'all'
	);

	function clearFilters() {
		deviceFilters.set({ ...defaultDeviceFilters });
	}

	// --- URL-encoded, debounced, persisted filters (WP9 § 6.2 Tier 3) -----------------------
	//
	// Initial state prefers the URL (so a shared/bookmarked link wins) and falls back to
	// localStorage, then the plain defaults. Every subsequent change to `$deviceFilters` -
	// whichever UI control caused it - is mirrored back to both, debounced by 250ms so a fast
	// typist in the search box doesn't spam `goto()`/localStorage on every keystroke.

	let filtersInitialized = false;
	let syncTimer: ReturnType<typeof setTimeout> | undefined;

	function loadInitialFilters(): typeof $deviceFilters {
		const url = page.url;
		if (hasDeviceFilterParams(url.searchParams)) {
			return deviceFiltersFromSearchParams(url.searchParams);
		}
		if (typeof localStorage !== 'undefined') {
			return deviceFiltersFromStorage(localStorage.getItem(DEVICE_FILTERS_STORAGE_KEY));
		}
		return { ...defaultDeviceFilters };
	}

	$effect(() => {
		const filters = $deviceFilters;
		if (!filtersInitialized) return; // skip the initial store value - nothing to sync yet

		clearTimeout(syncTimer);
		syncTimer = setTimeout(() => {
			// String concatenation, not `new URL(...)` - the eslint svelte/prefer-svelte-reactivity
			// rule flags mutable URL instances in components, and there's nothing reactive to gain
			// here anyway (this is a one-shot target string for `goto`).
			const params = deviceFiltersToSearchParams(filters);
			const search = params.toString();
			const pathname = page.url.pathname;
			goto(search ? `${pathname}?${search}` : pathname, {
				replace: true,
				reset: false
			});

			if (typeof localStorage !== 'undefined') {
				try {
					localStorage.setItem(DEVICE_FILTERS_STORAGE_KEY, JSON.stringify(filters));
				} catch {
					// Storage can be unavailable (private mode quota, etc.) - filters just won't persist.
				}
			}
		}, 250);
	});

	onDestroy(() => clearTimeout(syncTimer));

	async function loadProfiles() {
		if (profiles.length > 0) return;
		loadingProfiles = true;
		try {
			const result = await api.profiles.list();
			profiles = result.map((p) => ({ id: p.id || '', name: p.name })).filter((p) => p.id);
		} catch (_error) {
			uiStore.error('Failed to load profiles');
		} finally {
			loadingProfiles = false;
		}
	}

	let profileItems: DropdownItem[] = $derived(
		loadingProfiles
			? [{ id: '__loading', label: 'Loading profiles…', onSelect: () => {}, disabled: true }]
			: profiles.length === 0
				? [{ id: '__empty', label: 'No profiles available', onSelect: () => {}, disabled: true }]
				: profiles.map((profile) => ({
						id: profile.id,
						label: profile.name,
						onSelect: () => assignToProfile(profile.id, profile.name)
					}))
	);

	async function assignToProfile(profileId: string, profileName: string) {
		if (selectedCount === 0) return;

		const ids = Array.from($selectedDevices);
		assigningProfile = true;

		try {
			await devicesStore.assignToProfile(ids, profileId, profileName);
			uiStore.success(`Assigned ${ids.length} device(s) to "${profileName}"`);
			clearSelection();
			toggleSelectionMode();
			await devicesStore.fetch(true);
		} catch (_error) {
			uiStore.error(
				_error instanceof Error ? _error.message : 'Failed to assign devices to profile'
			);
		} finally {
			assigningProfile = false;
		}
	}

	let bulkActionRunning = $state(false);

	function deviceLabel(id: string): string {
		const device = $filteredDevices.find((d) => d.id === id);
		if (!device) return id;
		return device.display_name || device.nickname || device.hostname || device.mac || id;
	}

	function summarizeBulkResult(
		verb: string,
		result: { ok: string[]; failed: { id: string; message: string }[] }
	): void {
		if (result.failed.length === 0) {
			uiStore.success(`${verb} ${result.ok.length} device(s).`);
			return;
		}
		const names = result.failed.map((f) => deviceLabel(f.id)).join(', ');
		uiStore.warning(`${verb} ${result.ok.length}, failed ${result.failed.length}: ${names}`, 8000);
	}

	/**
	 * Bulk block (WP9 § 6.2 Tier 3). Pessimistic and unverified, same as the single-device path
	 * (plan § 5 / devicesStore.blockDevice) - runs sequentially so each row's own busy/rollback
	 * behaviour still applies, and confirms once up front rather than once per device.
	 */
	function handleBulkBlock() {
		if (selectedCount === 0) return;
		const ids = Array.from($selectedDevices);

		uiStore.confirm({
			title: 'Block Devices',
			message: `Block ${ids.length} selected device(s)? Each will be disconnected from the network.`,
			details: [
				'Blocking is not verified end-to-end by the eero SDK - the change is not rolled back ' +
					'automatically here, so confirm the devices show as blocked afterwards.'
			],
			confirmText: `Block ${ids.length} Device(s)`,
			danger: true,
			onConfirm: async () => {
				bulkActionRunning = true;
				try {
					const result = await devicesStore.blockMany(ids);
					summarizeBulkResult('Blocked', result);
					clearSelection();
				} finally {
					bulkActionRunning = false;
				}
			}
		});
	}

	/** Bulk unblock. Verified (plan § 5) - still confirmed once, since it affects several devices at once. */
	function handleBulkUnblock() {
		if (selectedCount === 0) return;
		const ids = Array.from($selectedDevices);

		uiStore.confirm({
			title: 'Unblock Devices',
			message: `Unblock ${ids.length} selected device(s)?`,
			confirmText: `Unblock ${ids.length} Device(s)`,
			onConfirm: async () => {
				bulkActionRunning = true;
				try {
					const result = await devicesStore.unblockMany(ids);
					summarizeBulkResult('Unblocked', result);
					clearSelection();
				} finally {
					bulkActionRunning = false;
				}
			}
		});
	}

	// Prefetch profiles as soon as there's a selection to assign, so the Dropdown's item list is
	// ready (not empty) by the time the user opens it - Dropdown itself has no "on open" hook.
	$effect(() => {
		if ($selectionMode && selectedCount > 0) {
			loadProfiles();
		}
	});

	onMount(() => {
		deviceFilters.set(loadInitialFilters());
		filtersInitialized = true;
		devicesStore.fetch();
	});

	async function handleRefresh() {
		refreshing = true;
		await devicesStore.fetch(true);
		refreshing = false;
	}

	function handleSearch(event: Event) {
		const input = event.target as HTMLInputElement;
		deviceFilters.update((f) => ({ ...f, search: input.value }));
	}

	function handleClearSearch() {
		deviceFilters.update((f) => ({ ...f, search: '' }));
	}

	function handleStatusFilter(status: typeof $deviceFilters.status) {
		deviceFilters.update((f) => ({ ...f, status }));
	}

	function handleConnectionFilter(connectionType: typeof $deviceFilters.connectionType) {
		deviceFilters.update((f) => ({ ...f, connectionType }));
	}

	function handleFrequencyFilter(frequency: typeof $deviceFilters.frequency) {
		deviceFilters.update((f) => ({ ...f, frequency }));
	}

	// DataTable's column `key` for the "last active" column is `lastActive` (matches the other
	// column ids); the filter store's sortBy uses the API field name `last_active`. Translate
	// both ways rather than renaming one side and drifting from the other.
	function toFilterSortBy(key: string): typeof $deviceFilters.sortBy {
		return (key === 'lastActive' ? 'last_active' : key) as typeof $deviceFilters.sortBy;
	}

	function toColumnKey(sortBy: string): string {
		return sortBy === 'last_active' ? 'lastActive' : sortBy;
	}

	function handleSort(key: string | null, direction: SortDirection) {
		const sortBy = key ? toFilterSortBy(key) : $deviceFilters.sortBy;
		deviceFilters.update((f) => ({
			...f,
			sortBy,
			sortOrder: direction === 'descending' ? 'desc' : 'asc'
		}));
	}

	function displayName(device: DeviceSummary): string {
		return (
			device.display_name || device.nickname || device.hostname || device.mac || 'Unknown Device'
		);
	}

	/** Blocked, then paused, then connected or offline: one status per row, humanised. */
	function deviceStatus(device: DeviceSummary): { status: string; label: string } {
		if (device.blocked) return { status: 'blocked', label: 'Blocked' };
		if (device.paused) return { status: 'paused', label: 'Paused' };
		if (device.connected) return { status: 'connected', label: 'Connected' };
		return { status: 'offline', label: 'Offline' };
	}

	/** "5GHz" → "5 GHz". */
	function bandLabel(frequency: string | null): string | null {
		return frequency ? frequency.replace(/\s*GHz$/i, ' GHz') : null;
	}

	/** Manufacturer and humanised device type under the name ("Ring · Security camera"). */
	function nameSubline(device: DeviceSummary): string {
		const parts: string[] = [];
		if (device.manufacturer && !visibleColumnKeys.has('manufacturer')) {
			parts.push(device.manufacturer);
		}
		if (device.device_type && !visibleColumnKeys.has('deviceType')) {
			parts.push(deviceTypeLabel(device.device_type));
		}
		return parts.join(' · ');
	}

	/** Four-bar level for an RSSI in dBm. */
	function signalLevel(strength: number): 1 | 2 | 3 | 4 {
		if (strength >= -50) return 4;
		if (strength >= -60) return 3;
		if (strength >= -70) return 2;
		return 1;
	}

	const statusItems = $derived([
		{ id: 'all' as const, label: 'All', count: $deviceCounts.total },
		{ id: 'connected' as const, label: 'Connected', count: $deviceCounts.connected },
		{ id: 'disconnected' as const, label: 'Offline', count: $deviceCounts.disconnected },
		{ id: 'blocked' as const, label: 'Blocked', count: $deviceCounts.blocked }
	]);
	const connectionItems = $derived([
		{ id: 'all' as const, label: 'All types' },
		{
			id: 'wireless' as const,
			label: 'Wireless',
			icon: 'wifi' as const,
			count: $deviceCounts.wireless
		},
		{ id: 'wired' as const, label: 'Wired', icon: 'ethernet' as const, count: $deviceCounts.wired }
	]);
	const bandItems = $derived([
		{ id: 'all' as const, label: 'All bands' },
		{ id: '2.4GHz' as const, label: '2.4 GHz', count: $deviceCounts.freq24 },
		{ id: '5GHz' as const, label: '5 GHz', count: $deviceCounts.freq5 },
		{ id: '6GHz' as const, label: '6 GHz', count: $deviceCounts.freq6 }
	]);

	let headerMeta = $derived(
		[
			`${$deviceCounts.total} ${$deviceCounts.total === 1 ? 'device' : 'devices'}`,
			`${$deviceCounts.connected} connected`,
			`${$deviceCounts.disconnected} offline`,
			`${$deviceCounts.blocked} blocked`,
			$devicesStore.lastUpdated
				? `updated ${new Date($devicesStore.lastUpdated).toLocaleTimeString()}`
				: null
		]
			.filter(Boolean)
			.join(' · ')
	);

	function ipSortKey(ip: string | null): string {
		if (!ip) return '';
		return ip
			.split('.')
			.map((n) => Number(n).toString().padStart(3, '0'))
			.join('.');
	}

	function deviceRowClass(device: DeviceSummary): string {
		const classes = ['device-row'];
		if (device.blocked) classes.push('blocked');
		if (!device.connected) classes.push('disconnected');
		if (device.id && $selectedDevices.has(device.id)) classes.push('is-selected');
		return classes.join(' ');
	}
</script>

<!--
  Device list

  The Devices page: header (counts, Export, Refresh), a toolbar with the field-scoped search and
  its syntax help, Select, the three segmented filters with live counts and Reset filters, the
  bulk bar in selection mode, then the shared DataTable (Columns and Detailed / Compact / List).
  Every write keeps its class: block is unverified and confirms, unblock and rename are
  verified, profile assignment is optimistic with rollback.
-->

{#snippet nameCell(device: DeviceSummary)}
	{@const sub = nameSubline(device)}
	<div class="cell-primary">
		{#if device.id}
			<a href="/devices/{device.id}">{displayName(device)}</a>
		{:else}
			<span>{displayName(device)}</span>
		{/if}
		{#if sub}<span class="sub">{sub}</span>{/if}
	</div>
{/snippet}

{#snippet ipCell(device: DeviceSummary)}
	<span class="mono">{device.ip || '—'}</span>
{/snippet}

{#snippet macCell(device: DeviceSummary)}
	<span class="mono text-muted">{device.mac || '—'}</span>
{/snippet}

{#snippet hostnameCell(device: DeviceSummary)}
	{device.hostname || '—'}
{/snippet}

{#snippet manufacturerCell(device: DeviceSummary)}
	{device.manufacturer || '—'}
{/snippet}

{#snippet deviceTypeCell(device: DeviceSummary)}
	{deviceTypeLabel(device.device_type)}
{/snippet}

{#snippet connectionCell(device: DeviceSummary)}
	{#if device.connected}
		<span class="row nowrap">
			<Icon name={device.wireless ? 'wifi' : 'ethernet'} size={14} />
			{device.wireless ? (bandLabel(device.frequency) ?? 'Wireless') : 'Wired'}
		</span>
	{:else}
		<span class="text-muted">—</span>
	{/if}
{/snippet}

{#snippet signalCell(device: DeviceSummary)}
	{#if device.connected && device.wireless && device.signal_strength}
		<span class="row nowrap">
			<span class="signal" data-level={signalLevel(device.signal_strength)} aria-hidden="true">
				<i></i><i></i><i></i><i></i>
			</span>
			<span class="num">{device.signal_strength} dBm</span>
		</span>
	{:else}
		<span class="text-muted">—</span>
	{/if}
{/snippet}

{#snippet frequencyCell(device: DeviceSummary)}
	{bandLabel(device.frequency) ?? '—'}
{/snippet}

{#snippet connectedToCell(device: DeviceSummary)}
	{device.connected_to_eero || '—'}
{/snippet}

{#snippet profileCell(device: DeviceSummary)}
	{device.profile_name || '—'}
{/snippet}

{#snippet lastActiveCell(device: DeviceSummary)}
	<span class="text-muted">
		{device.last_active ? new Date(device.last_active).toLocaleString() : '—'}
	</span>
{/snippet}

{#snippet statusCell(device: DeviceSummary)}
	{@const st = deviceStatus(device)}
	<StatusBadge variant="status" status={st.status} label={st.label} />
{/snippet}

{#snippet actionsCell(device: DeviceSummary)}
	<DeviceRow {device} />
{/snippet}

<!--
  Virtualized body. Only above VIRTUALIZE_THRESHOLD rows - small lists keep DataTable's own
  <tbody> with `animate:flip`, since a virtual list recycles DOM nodes across unrelated rows.
-->
{#snippet virtualDeviceBody({
	rows,
	columns
}: {
	rows: DeviceSummary[];
	columns: DataTableColumn<DeviceSummary>[];
})}
	<VirtualBody
		{rows}
		{columns}
		getRowId={(d) => d.id || d.mac || ''}
		selectable={$selectionMode}
		selected={$selectedDevices}
		onSelectionChange={(s) => selectedDevices.set(s)}
		rowClass={deviceRowClass}
	/>
{/snippet}

<PageHeader title="Devices" meta={headerMeta}>
	{#snippet actions()}
		<ExportMenu data={$filteredDevices} filename="devices" disabled={$isDevicesLoading} />
		<Button
			icon="refresh"
			loading={refreshing}
			onclick={handleRefresh}
			disabled={$isDevicesLoading}
		>
			Refresh
		</Button>
	{/snippet}
</PageHeader>

<section class="card" aria-label="Device list">
	<div class="card-body flush">
		<div class="toolbar search-toolbar">
			<div class="field search-field">
				<label class="sr-only" for="device-search">Search devices</label>
				<div class="search-input">
					<Icon name="search" size={16} />
					<input
						id="device-search"
						type="search"
						class="input"
						placeholder="Search by name, IP, MAC, vendor…"
						aria-describedby="device-search-help"
						value={$deviceFilters.search}
						oninput={handleSearch}
					/>
					{#if $deviceFilters.search}
						<button
							type="button"
							class="btn btn-ghost btn-icon btn-sm search-clear"
							onclick={handleClearSearch}
							title="Clear search"
							aria-label="Clear search"
						>
							<Icon name="close" size={14} />
						</button>
					{/if}
				</div>
				<span class="field-help" id="device-search-help">
					Narrow to one field with <code>ip=192.168.4</code> <code>device=phone</code>
					<code>mac=02:00</code> <code>vendor=apple</code> <code>eero=office</code>
				</span>
			</div>
			<div class="push-end row">
				<Button
					variant={$selectionMode ? 'primary' : 'secondary'}
					icon={$selectionMode ? 'x' : 'checkbox-on'}
					aria-pressed={$selectionMode}
					onclick={toggleSelectionMode}
				>
					{$selectionMode ? 'Cancel selection' : 'Select'}
				</Button>
			</div>
		</div>

		<div class="toolbar">
			<SegmentedControl
				label="Status filter"
				items={statusItems}
				value={$deviceFilters.status}
				onChange={handleStatusFilter}
			/>
			<SegmentedControl
				label="Connection type filter"
				items={connectionItems}
				value={$deviceFilters.connectionType}
				onChange={handleConnectionFilter}
			/>
			<SegmentedControl
				label="Band filter"
				items={bandItems}
				value={$deviceFilters.frequency}
				onChange={handleFrequencyFilter}
			/>
			{#if hasActiveFilters}
				<Button variant="ghost" size="sm" icon="x" onclick={clearFilters}>Reset filters</Button>
			{/if}
			<span class="t-meta push-end" role="status">
				Showing {$filteredDevices.length} of {$deviceCounts.total}
			</span>
		</div>

		{#if $selectionMode}
			<div class="bulk-bar" role="region" aria-label="Bulk actions">
				<span class="t-label">{selectedCount} selected</span>
				<Dropdown
					label={`Assign to profile (${selectedCount})`}
					items={profileItems}
					align="left"
					disabled={assigningProfile || selectedCount === 0}
					triggerClass="btn btn-sm"
				>
					{#snippet trigger()}
						<Icon name="folder" size={14} /> Assign to profile
						<Icon name="chevron-down" size={14} />
					{/snippet}
				</Dropdown>
				<Button
					size="sm"
					variant="danger-outline"
					icon="lock"
					onclick={handleBulkBlock}
					disabled={bulkActionRunning || selectedCount === 0}
				>
					Block selected
				</Button>
				<Button
					size="sm"
					icon="check"
					onclick={handleBulkUnblock}
					disabled={bulkActionRunning || selectedCount === 0}
				>
					Unblock selected
				</Button>
				<span class="tag-safety tag-unverified hide-mobile">
					Block and profile changes are not verified · a confirm dialog opens
				</span>
			</div>
		{/if}

		<div class="device-table">
			{#if $devicesStore.error && $devicesStore.devices.length === 0}
				<ErrorState
					title="Could not load devices"
					message={$devicesStore.error}
					onRetry={handleRefresh}
				/>
			{:else if $filteredDevices.length === 0 && !$isDevicesLoading && hasActiveFilters}
				<EmptyState
					icon="search"
					title="No devices match your filters"
					description="Change the search or filters to see more devices."
				>
					{#snippet action()}
						<Button onclick={clearFilters}>Clear filters</Button>
					{/snippet}
				</EmptyState>
			{:else}
				<DataTable
					id="devices"
					label="Devices"
					columns={[
						{
							key: 'name',
							header: 'Device',
							required: true,
							primary: true,
							sortable: true,
							accessor: (d) => d.display_name ?? '',
							render: nameCell
						},
						{
							key: 'ip',
							header: 'IP address',
							sortable: true,
							accessor: (d) => ipSortKey(d.ip),
							render: ipCell
						},
						{
							key: 'mac',
							header: 'MAC address',
							sortable: true,
							accessor: (d) => d.mac ?? '',
							render: macCell
						},
						{
							key: 'hostname',
							header: 'Hostname',
							sortable: true,
							visible: false,
							accessor: (d) => d.hostname ?? '',
							render: hostnameCell
						},
						{
							key: 'manufacturer',
							header: 'Manufacturer',
							sortable: true,
							visible: false,
							accessor: (d) => d.manufacturer ?? '',
							render: manufacturerCell
						},
						{
							key: 'deviceType',
							header: 'Device type',
							sortable: true,
							visible: false,
							accessor: (d) => d.device_type ?? '',
							render: deviceTypeCell
						},
						{
							key: 'connection',
							header: 'Connection',
							sortable: true,
							accessor: (d) => d.connection_type ?? '',
							render: connectionCell
						},
						{
							key: 'signal',
							header: 'Signal',
							sortable: true,
							visible: false,
							accessor: (d) => (d.signal_strength != null ? -d.signal_strength : 100),
							render: signalCell
						},
						{
							key: 'frequency',
							header: 'Band',
							sortable: false,
							visible: false,
							render: frequencyCell
						},
						{
							key: 'connectedTo',
							header: 'Connected to',
							sortable: true,
							accessor: (d) => d.connected_to_eero ?? '',
							render: connectedToCell
						},
						{
							key: 'profile',
							header: 'Profile',
							sortable: true,
							accessor: (d) => d.profile_name ?? '',
							render: profileCell
						},
						{
							key: 'lastActive',
							header: 'Last active',
							sortable: true,
							visible: false,
							accessor: (d) => d.last_active ?? '',
							render: lastActiveCell
						},
						{
							key: 'status',
							header: 'Status',
							sortable: false,
							render: statusCell
						},
						{
							key: 'actions',
							header: 'Actions',
							required: true,
							actions: true,
							align: 'right',
							render: actionsCell
						}
					] as DataTableColumn<DeviceSummary>[]}
					rows={$filteredDevices}
					getRowId={(d) => d.id || d.mac || ''}
					loading={$isDevicesLoading}
					emptyTitle="No devices on this network yet"
					emptyDescription="Devices appear here once they join the network."
					sortBy={toColumnKey($deviceFilters.sortBy)}
					sortDirection={$deviceFilters.sortOrder === 'asc' ? 'ascending' : 'descending'}
					onSort={handleSort}
					selectable={$selectionMode}
					selected={$selectedDevices}
					onSelectionChange={(s) => selectedDevices.set(s)}
					stickyHeader
					stickyActionsColumn
					rowClass={deviceRowClass}
					onVisibleColumnsChange={(v) => (visibleColumnKeys = v)}
					virtualized={$filteredDevices.length > VIRTUALIZE_THRESHOLD}
					body={$filteredDevices.length > VIRTUALIZE_THRESHOLD ? virtualDeviceBody : undefined}
				/>
			{/if}
		</div>
	</div>
</section>

<style>
	.search-toolbar {
		align-items: flex-start;
	}

	.search-field {
		flex: 1 1 320px;
		max-width: 480px;
	}

	.search-field .search-input {
		flex: none;
		max-width: none;
	}

	.search-clear {
		position: absolute;
		right: var(--space-1);
		top: 50%;
		transform: translateY(-50%);
	}

	.nowrap {
		flex-wrap: nowrap;
		white-space: nowrap;
	}

	/* DataTable's own toolbar (Columns, view switch) sits inside this flush card: give it the
	   card's inset. */
	.device-table :global(.data-table-toolbar) {
		margin: 0;
		padding: var(--space-3) var(--space-4);
	}

	/* Rows rendered by DataTable's `<tr class={rowClass(row)}>`: :global() because DataTable
	   owns the element. Offline and blocked rows are dimmed per cell, but the status cell stays
	   at full strength so the status reads at a glance. */
	:global(.device-row.blocked td),
	:global(.device-row.disconnected td) {
		opacity: 0.7;
	}

	:global(.device-row.blocked td[data-col='status']),
	:global(.device-row.disconnected td[data-col='status']) {
		opacity: 1;
	}
</style>
