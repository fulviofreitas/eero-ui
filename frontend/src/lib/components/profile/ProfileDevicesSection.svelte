<!--
  ProfileDevicesSection

  Profile detail "Devices" card: the profile's unique devices (the page dedupes them with
  `uniqueProfileDevices`) in the shared DataTable (id `profile-devices`), whose Detailed /
  Compact / List switch is the card's only view control. Each name links to the device page;
  the manufacturer shows under it only when the name does not already say it. The IP comes from
  the profile payload, else from the network's device list (`devicesStore`, loaded by the root
  layout), matched by id then MAC, since profile entries do not always carry an address. Pausing a device
  goes through `onPauseDevice`, which owns the confirm. Table sort is local presentational
  state.
-->
<script lang="ts">
	import type { ProfileDevice } from '$api/types';
	import Icon from '$components/common/Icon.svelte';
	import DataTable, {
		type DataTableColumn,
		type SortDirection
	} from '$components/common/DataTable.svelte';
	import Card from '$components/common/Card.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Button from '$components/common/Button.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import { devicesStore, ipv4SortKey } from '$stores';

	interface Props {
		devices: ProfileDevice[];
		deviceCount: number;
		loading: boolean;
		onPauseDevice: (device: ProfileDevice) => void;
		onRefresh: () => void;
	}

	let { devices, deviceCount, loading, onPauseDevice, onRefresh }: Props = $props();

	// Default sort is name ascending (house rule); DataTable is driven in controlled mode so the
	// header reflects that default instead of only the data.
	let sortBy: string | null = $state('name');
	let sortDirection: SortDirection = $state('ascending');

	function handleSort(key: string | null, direction: SortDirection) {
		sortBy = key;
		sortDirection = direction;
	}

	function deviceName(device: ProfileDevice): string {
		return device.display_name || device.nickname || device.hostname || 'Unknown device';
	}

	/** The manufacturer as a second line, unless the name already carries it ("Apple iPhone"). */
	function secondaryManufacturer(device: ProfileDevice): string | null {
		const maker = device.manufacturer?.trim();
		if (!maker) return null;
		return deviceName(device).toLowerCase().includes(maker.toLowerCase()) ? null : maker;
	}

	// Network device addresses by id and by MAC, for profile entries that carry no IP.
	let knownIps = $derived.by(() => {
		// A plain record: keys are prefixed, so they never meet Object.prototype names.
		const byKey: Record<string, string> = {};
		for (const d of $devicesStore.devices) {
			if (!d.ip) continue;
			if (d.id) byKey[`id:${d.id}`] = d.ip;
			if (d.mac) byKey[`mac:${d.mac.toLowerCase()}`] = d.ip;
		}
		return byKey;
	});

	function deviceIp(device: ProfileDevice): string | null {
		return (
			device.ip ||
			(device.id ? knownIps[`id:${device.id}`] : undefined) ||
			(device.mac ? knownIps[`mac:${device.mac.toLowerCase()}`] : undefined) ||
			null
		);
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
	{@const maker = secondaryManufacturer(device)}
	<div class="cell-primary">
		{#if device.id}
			<a href="/devices/{device.id}">{deviceName(device)}</a>
		{:else}
			<span>{deviceName(device)}</span>
		{/if}
		{#if maker}
			<span class="sub">{maker}</span>
		{/if}
	</div>
{/snippet}

{#snippet deviceIpCell(device: ProfileDevice)}
	<span class="mono">{deviceIp(device) || '—'}</span>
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
		variant="secondary"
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

<Card title="Devices" {meta} flush={devices.length > 0}>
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
					<Button variant="secondary" icon="refresh" onclick={onRefresh}>Refresh</Button>
				{:else}
					<p class="text-muted">Assign devices to this profile using the eero app.</p>
				{/if}
			{/snippet}
		</EmptyState>
	{:else}
		<div class="devices-table">
			<DataTable
				id="profile-devices"
				label="Profile devices"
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
						accessor: (d) => ipv4SortKey(deviceIp(d)),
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
		</div>
	{/if}
</Card>

<style>
	/* Paused and offline rows use secondary text (no opacity, still 4.5:1); the status cell keeps
	   its own colours and its label says why. */
	:global(.profile-device-row.paused td:not(:has(.status))),
	:global(.profile-device-row.offline td:not(:has(.status))) {
		color: var(--color-text-secondary);
	}
</style>
