<!--
  ProfileDevicesSection

  Profile detail "Devices" card: a List/Grid segmented control in the card header, the
  DataTable list (default) and a grid of compact device cards. Pausing a device goes through
  `onPauseDevice`, which owns the confirm. View mode and table sort are local presentational
  state.
-->
<script lang="ts">
	import type { ProfileDevice } from '$api/types';
	import Icon from '$components/common/Icon.svelte';
	import { getDeviceTypeIcon } from '#lib/deviceIcons.js';
	import DataTable, {
		type DataTableColumn,
		type SortDirection
	} from '$components/common/DataTable.svelte';
	import Card from '$components/common/Card.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Button from '$components/common/Button.svelte';
	import SegmentedControl from '$components/common/SegmentedControl.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';

	interface Props {
		devices: ProfileDevice[];
		deviceCount: number;
		loading: boolean;
		onPauseDevice: (device: ProfileDevice) => void;
		onGoToDevice: (device: ProfileDevice) => void;
		onRefresh: () => void;
	}

	let { devices, deviceCount, loading, onPauseDevice, onGoToDevice, onRefresh }: Props = $props();

	let viewMode: 'list' | 'grid' = $state('list');

	// Default sort is name ascending (house rule); DataTable is driven in controlled mode so the
	// header reflects that default instead of only the data.
	let sortBy: string | null = $state('name');
	let sortDirection: SortDirection = $state('ascending');

	function handleSort(key: string | null, direction: SortDirection) {
		sortBy = key;
		sortDirection = direction;
	}

	function getDeviceKey(device: ProfileDevice, index: number): string {
		return device.id || device.mac || `device-${index}`;
	}

	function deviceName(device: ProfileDevice): string {
		return device.display_name || device.nickname || device.hostname || 'Unknown device';
	}

	function deviceStatus(device: ProfileDevice): string {
		return device.paused ? 'paused' : device.connected ? 'online' : 'offline';
	}

	let online = $derived(devices.filter((d) => d.connected && !d.paused).length);
	let meta = $derived(
		devices.length === 0
			? undefined
			: `${devices.length}${deviceCount !== devices.length ? ` of ${deviceCount}` : ''} device${deviceCount !== 1 ? 's' : ''} · ${online} online`
	);
</script>

{#snippet deviceNameCell(device: ProfileDevice)}
	<div class="cell-primary">
		<!-- The row carries no interactive role; the device name is the click target. -->
		<button type="button" class="device-name-link" onclick={() => onGoToDevice(device)}>
			{deviceName(device)}
		</button>
		{#if device.manufacturer}
			<span class="sub">{device.manufacturer}</span>
		{/if}
	</div>
{/snippet}

{#snippet deviceIpCell(device: ProfileDevice)}
	<span class="mono">{device.ip || '—'}</span>
{/snippet}

{#snippet deviceStatusCell(device: ProfileDevice)}
	<StatusBadge variant="status" status={deviceStatus(device)} />
{/snippet}

{#snippet deviceConnectionCell(device: ProfileDevice)}
	<span class="row">
		<Icon name={device.wireless ? 'wifi' : 'ethernet'} size={14} />
		{device.wireless ? 'Wireless' : 'Wired'}
	</span>
{/snippet}

{#snippet pauseButton(device: ProfileDevice)}
	<Button
		size="sm"
		variant={device.paused ? 'primary' : 'secondary'}
		icon={device.paused ? 'play' : 'pause'}
		onclick={(e) => {
			e.preventDefault();
			e.stopPropagation();
			onPauseDevice(device);
		}}
	>
		{device.paused ? 'Resume' : 'Pause'}
	</Button>
{/snippet}

<Card title="Devices" {meta} flush={viewMode === 'list' && devices.length > 0}>
	{#snippet actions()}
		<SegmentedControl
			label="Devices layout"
			iconOnly
			items={[
				{ id: 'list', label: 'List', icon: 'view-list' },
				{ id: 'grid', label: 'Grid', icon: 'dashboard' }
			]}
			value={viewMode}
			onChange={(v) => (viewMode = v)}
		/>
	{/snippet}

	{#if loading && devices.length === 0}
		<Skeleton variant="table-rows" rows={4} columns={5} />
	{:else if devices.length === 0}
		<EmptyState icon="devices" title="No devices found for this profile.">
			{#snippet action()}
				{#if deviceCount > 0}
					<p class="text-muted">
						This profile has {deviceCount} assigned devices, but they may not be in the current device
						cache.
					</p>
					<Button icon="refresh" onclick={onRefresh}>Refresh</Button>
				{:else}
					<p class="text-muted">Assign devices to this profile using the eero app.</p>
				{/if}
			{/snippet}
		</EmptyState>
	{:else if viewMode === 'grid'}
		<div class="grid">
			{#each devices as device, index (getDeviceKey(device, index))}
				<article class="tile span-4 device-tile" class:dimmed={device.paused || !device.connected}>
					<div class="row-between">
						<span class="row">
							<Icon name={getDeviceTypeIcon(null, device.wireless)} size={16} />
							{#if device.id}
								<a href="/devices/{device.id}">{deviceName(device)}</a>
							{:else}
								{deviceName(device)}
							{/if}
						</span>
						<StatusBadge variant="status" status={deviceStatus(device)} />
					</div>
					<span class="sub mono">{device.ip || device.mac || '—'}</span>
					<span class="sub">
						{device.wireless ? 'Wireless' : 'Wired'}{device.manufacturer
							? ` · ${device.manufacturer}`
							: ''}
					</span>
					<div>{@render pauseButton(device)}</div>
				</article>
			{/each}
		</div>
	{:else}
		<DataTable
			id="profile-devices"
			label="Profile devices"
			showViewSwitch={false}
			columns={[
				{
					key: 'name',
					header: 'Device',
					required: true,
					sortable: true,
					primary: true,
					accessor: (d) => deviceName(d).toLowerCase(),
					render: deviceNameCell
				},
				{
					key: 'ip',
					header: 'IP address',
					sortable: true,
					accessor: (d) => d.ip ?? '',
					render: deviceIpCell
				},
				{
					key: 'connection',
					header: 'Connection',
					sortable: true,
					accessor: (d) => (d.wireless ? 'wireless' : 'wired'),
					render: deviceConnectionCell
				},
				{
					key: 'status',
					header: 'Status',
					sortable: true,
					accessor: (d) => deviceStatus(d),
					render: deviceStatusCell
				},
				{
					key: 'actions',
					header: 'Actions',
					required: true,
					actions: true,
					render: pauseButton
				}
			] as DataTableColumn<ProfileDevice>[]}
			rows={devices}
			getRowId={(d) => d.id || d.mac || ''}
			emptyTitle="No devices found for this profile."
			{sortBy}
			{sortDirection}
			onSort={handleSort}
			rowClass={(d) => {
				const classes = ['profile-device-row'];
				if (d.paused) classes.push('paused');
				if (!d.connected) classes.push('offline');
				return classes.join(' ');
			}}
		/>
	{/if}
</Card>

<style>
	.device-name-link {
		padding: 0;
		border: none;
		background: none;
		font: inherit;
		font-weight: 500;
		color: var(--color-accent);
		text-align: left;
		cursor: pointer;
	}

	.device-name-link:hover {
		text-decoration: underline;
	}

	.device-tile {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.device-tile.dimmed {
		color: var(--color-text-secondary);
	}

	/* Paused and offline rows use secondary text (no opacity, still 4.5:1); the status cell keeps
	   its own colours and its label says why. */
	:global(.profile-device-row.paused td:not(:has(.status))),
	:global(.profile-device-row.offline td:not(:has(.status))) {
		color: var(--color-text-secondary);
	}
</style>
