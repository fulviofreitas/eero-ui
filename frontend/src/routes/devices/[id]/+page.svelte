<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { api } from '$api/client';
	import type { DeviceDetail, ProfileSummary } from '$api/types';
	import { uiStore, devicesStore } from '$stores';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import DetailHeader from '$components/common/DetailHeader.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Card from '$components/common/Card.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Icon from '$components/common/Icon.svelte';
	import Dropdown from '$components/common/Dropdown.svelte';
	import PremiumGroup from '$components/common/PremiumGroup.svelte';
	import { deviceStatus } from '$components/device/device-status';
	import { deviceTypeLabel } from '$components/device/device-type';
	import { bandLabel } from '$components/device/signal';
	import BandwidthChart from '#lib/components/charts/BandwidthChart.svelte';
	import Button from '$components/common/Button.svelte';
	import DeviceProfileSelector from '#lib/components/device/DeviceProfileSelector.svelte';
	import DeviceTypePicker from '#lib/components/device/DeviceTypePicker.svelte';
	import DeviceIdentificationCard from '#lib/components/device/DeviceIdentificationCard.svelte';
	import DeviceConnectionCard from '#lib/components/device/DeviceConnectionCard.svelte';
	import DeviceStatusCard from '#lib/components/device/DeviceStatusCard.svelte';
	import TechnicalCard from '$components/common/TechnicalCard.svelte';
	import DeviceSecondaryWanToggle from '#lib/components/device/DeviceSecondaryWanToggle.svelte';
	import InsightsCard from '#lib/components/common/InsightsCard.svelte';
	import DataUsageMiniCard from '#lib/components/common/DataUsageMiniCard.svelte';
	import PremiumGate from '$components/common/PremiumGate.svelte';
	import RoamingEventsCard from '#lib/components/network/RoamingEventsCard.svelte';
	import RenameModal from '#lib/components/common/RenameModal.svelte';

	let device = $state<DeviceDetail | null>(null);
	let loading = $state(true);
	let error: string | null = $state(null);
	let actionLoading = $state(false);
	let showRenameModal = $state(false);

	// Profile management
	let profiles: ProfileSummary[] = $state([]);
	let loadingProfiles = $state(false);
	let changingProfile = $state(false);
	let changingDeviceType = $state(false);
	let deviceId = $derived(page.params.id);
	let displayName = $derived(
		device?.display_name || device?.nickname || device?.hostname || device?.mac || 'Unknown Device'
	);

	let currentStatus = $derived(device ? deviceStatus(device) : null);
	let updatedAt = $state<Date | null>(null);

	let subtitle = $derived(
		device
			? [
					device.manufacturer,
					device.device_type ? deviceTypeLabel(device.device_type) : null,
					device.mac,
					updatedAt
						? `updated ${updatedAt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
						: null
				]
					.filter(Boolean)
					.join(' · ')
			: ''
	);

	async function copyMac() {
		if (!device?.mac) return;
		try {
			await navigator.clipboard.writeText(device.mac);
			uiStore.success(`Copied ${device.mac}`);
		} catch {
			uiStore.error('Could not copy the MAC address');
		}
	}

	onMount(async () => {
		await fetchDevice();
		await loadProfiles();
	});

	async function fetchDevice(refresh = false) {
		if (!deviceId) {
			error = 'Invalid device ID';
			loading = false;
			return;
		}

		// Stale-while-revalidate: keep the previous `device` on screen while this
		// refetch is in flight rather than blanking the page.
		loading = true;
		error = null;
		try {
			const result = await api.devices.get(deviceId, refresh);
			device = result;
			updatedAt = new Date();
		} catch (err) {
			console.error('Failed to load device:', err);
			error = err instanceof Error ? err.message : 'Failed to load device details';
		} finally {
			loading = false;
		}
	}

	async function loadProfiles() {
		loadingProfiles = true;
		try {
			profiles = await api.profiles.list();
		} catch (err) {
			console.error('Failed to load profiles:', err);
		} finally {
			loadingProfiles = false;
		}
	}

	/**
	 * Move the device into `profileId`, or out of its profile when it is `null`. The device is
	 * then read back from eero: success is only reported when the read-back shows the new
	 * profile, since eero can accept a profile write without applying it, and the shared devices
	 * store is set to what the read-back shows. Resolves `false` when the change failed, so the
	 * selector snaps back to the real profile.
	 */
	async function handleProfileChange(
		profileId: string | null,
		profileName: string
	): Promise<boolean> {
		if (!device?.id) return false;
		const id = device.id;
		const currentProfileId = device.profile_id;
		if (profileId === currentProfileId) return true;
		if (profileId === null && !currentProfileId) return true;

		changingProfile = true;

		try {
			if (profileId === null) {
				await devicesStore.removeFromProfile([id], currentProfileId!);
			} else {
				await devicesStore.assignToProfile([id], profileId, profileName);
			}

			// Read back without fetchDevice: a failed read here must not replace the page with
			// an error state, since the write itself succeeded.
			let readBack: DeviceDetail;
			try {
				readBack = await api.devices.get(id, true);
			} catch {
				uiStore.warning(
					'The change was sent, but the device could not be read back to confirm it. Refresh to check.'
				);
				return true;
			}
			device = readBack;
			updatedAt = new Date();
			devicesStore.syncProfile(id, readBack.profile_id ?? null, readBack.profile_name ?? null);

			if ((readBack.profile_id ?? null) !== profileId) {
				uiStore.error(
					profileId === null
						? 'eero accepted the change but the device is still in a profile. Try again.'
						: `eero accepted the change but the device is not in "${profileName}" yet. Refresh to check again.`
				);
				return false;
			}
			uiStore.success(
				profileId === null
					? 'Device removed from its profile'
					: `Device assigned to "${profileName}"`
			);
			return true;
		} catch (err) {
			uiStore.error(err instanceof Error ? err.message : 'Failed to change profile');
			return false;
		} finally {
			changingProfile = false;
		}
	}

	/**
	 * Set the device's type. Verified write -
	 * optimistic with rollback, matching the LED-toggle pattern
	 * on the eero detail page.
	 */
	async function handleDeviceTypeChange(newType: string) {
		if (!device?.id) return;
		const deviceId = device.id;
		const previous = device.device_type;

		device = { ...device, device_type: newType };
		changingDeviceType = true;

		try {
			await devicesStore.setDeviceType(deviceId, newType);
			uiStore.success(`Device type set to "${newType}".`);
		} catch (err) {
			if (device) device = { ...device, device_type: previous };
			uiStore.error(err instanceof Error ? err.message : 'Failed to set device type');
		} finally {
			changingDeviceType = false;
		}
	}

	async function handleBlock() {
		if (!device?.id) return;

		uiStore.confirm({
			title: 'Block Device',
			message: `Are you sure you want to block "${displayName}"? This device will be disconnected from the network.`,
			confirmText: 'Block Device',
			danger: true,
			onConfirm: async () => {
				actionLoading = true;
				try {
					await devicesStore.blockDevice(device!.id!);
					uiStore.success(`${displayName} has been blocked.`);
					await fetchDevice(true);
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to block device');
				} finally {
					actionLoading = false;
				}
			}
		});
	}

	async function handleUnblock() {
		if (!device?.id) return;

		actionLoading = true;
		try {
			await devicesStore.unblockDevice(device.id);
			uiStore.success(`${displayName} has been unblocked.`);
			await fetchDevice(true);
		} catch (err) {
			uiStore.error(err instanceof Error ? err.message : 'Failed to unblock device');
		} finally {
			actionLoading = false;
		}
	}

	function handleRename(name: string) {
		showRenameModal = false;
		if (!device?.id) return;
		devicesStore
			.setNickname(device.id, name)
			.then(() => {
				uiStore.success('Device renamed successfully.');
				fetchDevice(true);
			})
			.catch((err) => uiStore.error(err.message));
	}
</script>

<!--
  Device detail

  Header (Rename, Block or Unblock, More), then the summary (profile, device type, where it is
  connected), Connectivity (connection facts, signal history, roaming events), Details, Usage
  (eero Plus), Technical, and the Danger zone (settings-class secondary WAN access).
  Data fetching and composition only; skeleton-first with stale-while-revalidate.
-->
<svelte:head><title>{displayName} | Eero Dashboard</title></svelte:head>

{#if loading && !device}
	<Skeleton variant="card" height="96px" />
	<div class="grid">
		<div class="span-6"><Skeleton variant="card" height="240px" /></div>
		<div class="span-6"><Skeleton variant="card" height="240px" /></div>
	</div>
{:else if error}
	<ErrorState
		title="Could not load this device"
		message={error}
		onRetry={() => fetchDevice(true)}
		retryLabel="Try again"
	/>
{:else if device}
	<DetailHeader title={displayName} {subtitle}>
		{#snippet status()}
			{#if currentStatus}
				<StatusBadge status={currentStatus.status} label={currentStatus.label} />
			{/if}
		{/snippet}
		{#snippet actions()}
			<Button
				variant="secondary"
				icon="edit"
				onclick={() => (showRenameModal = true)}
				disabled={actionLoading}
			>
				Rename
			</Button>
			{#if device!.blocked}
				<Button variant="secondary" icon="check" onclick={handleUnblock} loading={actionLoading}>
					Unblock
				</Button>
			{:else}
				<Button variant="danger-outline" icon="lock" onclick={handleBlock} loading={actionLoading}>
					Block
				</Button>
			{/if}
			<Dropdown
				label="More actions"
				items={[
					{
						id: 'copy-mac',
						label: 'Copy MAC address',
						icon: 'copy',
						disabled: !device!.mac,
						onSelect: copyMac
					},
					{ id: 'refresh', label: 'Refresh', icon: 'refresh', onSelect: () => fetchDevice(true) }
				]}
				triggerClass="btn btn-secondary dropdown-trigger"
			>
				{#snippet trigger()}
					<Icon name="more-vertical" size={16} /> More
				{/snippet}
			</Dropdown>
		{/snippet}
	</DetailHeader>

	<section class="card" aria-label="Device summary">
		<div class="card-body summary">
			<DeviceProfileSelector
				profileName={device.profile_name}
				profileId={device.profile_id}
				{profiles}
				{loadingProfiles}
				{changingProfile}
				onSelect={handleProfileChange}
			/>
			<DeviceTypePicker
				deviceType={device.device_type}
				changing={changingDeviceType}
				onSelect={handleDeviceTypeChange}
			/>
			<div class="stat">
				<span class="stat-label"><Icon name="eeros" size={16} />Connected to</span>
				{#if device.connected && device.connected_to_eero}
					<span>
						{#if device.connected_to_eero_id}
							<a href="/eeros/{device.connected_to_eero_id}">{device.connected_to_eero}</a>
						{:else}
							{device.connected_to_eero}
						{/if}
						{#if device.wireless && device.frequency}
							· {bandLabel(device.frequency)}{device.channel ? ` · channel ${device.channel}` : ''}
						{:else if !device.wireless}
							· Wired
						{/if}
					</span>
					<span class="stat-meta">
						{device.connected_to_eero_model ?? ''}
						<a href="/topology">Show on map</a>
					</span>
				{:else}
					<span class="text-muted">—</span>
				{/if}
			</div>
		</div>
	</section>

	<section class="section" aria-labelledby="connectivity">
		<div class="section-header">
			<h2 class="t-section-title" id="connectivity">Connectivity</h2>
		</div>
		<div class="grid">
			<DeviceConnectionCard
				{device}
				class={device.connected && device.mac ? 'span-5' : 'span-12'}
			/>
			{#if device.connected && device.mac}
				<BandwidthChart deviceMac={device.mac} class="span-7" />
			{/if}
		</div>
		{#if device.id && device.network_id}
			<RoamingEventsCard networkId={device.network_id} deviceId={device.id} />
		{/if}
	</section>

	<section class="section" aria-labelledby="details">
		<div class="section-header">
			<h2 class="t-section-title" id="details">Details</h2>
		</div>
		<div class="grid">
			<DeviceIdentificationCard {device} />
			<DeviceStatusCard {device} />
		</div>
	</section>

	{#if device.id}
		<section class="section" aria-labelledby="usage">
			<div class="section-header">
				<h2 class="t-section-title" id="usage">Usage</h2>
				<span class="badge badge-premium">eero Plus</span>
			</div>
			<PremiumGroup>
				{#if device.mac}
					<PremiumGate feature="Data usage">
						<div class="span-6 stack">
							<DataUsageMiniCard
								networkId={device.network_id ?? ''}
								entity="device"
								entityId={device.mac}
								title="Data usage"
							/>
						</div>
					</PremiumGate>
				{/if}
				<PremiumGate feature="Device insights">
					<div class="span-6 stack">
						<InsightsCard scope="device" id={device.id} />
					</div>
				</PremiumGate>
			</PremiumGroup>
		</section>
	{/if}

	<TechnicalCard
		ids={[
			{ label: 'Device ID', value: device.id },
			{ label: 'Network ID', value: device.network_id }
		]}
	/>

	{#if device.id}
		<Card title="Danger zone" danger flush>
			<div class="setting-list">
				<DeviceSecondaryWanToggle deviceId={device.id} />
			</div>
		</Card>
	{/if}

	<RenameModal
		open={showRenameModal}
		title="Rename Device"
		initialValue={device.nickname || device.hostname || ''}
		onClose={() => (showRenameModal = false)}
		onSubmit={handleRename}
	/>
{/if}

<style>
	.summary {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: var(--space-4);
	}
</style>
