<script lang="ts">
	import { shellInventory } from '#lib/components/shell/inventory.js';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { api } from '$api/client';
	import type { ProfileSummary, ProfileDevice } from '$api/types';
	import { uiStore, selectedNetworkId } from '$stores';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import DetailHeader from '$components/common/DetailHeader.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Button from '$components/common/Button.svelte';
	import Card from '$components/common/Card.svelte';
	import Dropdown from '$components/common/Dropdown.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Icon from '$components/common/Icon.svelte';
	import SettingRow from '$components/common/SettingRow.svelte';
	import PremiumGroup from '$components/common/PremiumGroup.svelte';
	import { experimentalWrites } from '#lib/stores/entitlements.js';
	import ProfileStatusCard from '#lib/components/profile/ProfileStatusCard.svelte';
	import ProfileDevicesSection from '#lib/components/profile/ProfileDevicesSection.svelte';
	import ProfileSchedulesCard from '#lib/components/profile/ProfileSchedulesCard.svelte';
	import ProfileContentFilterCard from '#lib/components/profile/ProfileContentFilterCard.svelte';
	import ProfileContentCategoriesCard from '#lib/components/profile/ProfileContentCategoriesCard.svelte';
	import ProfileBlockedApplicationsCard from '#lib/components/profile/ProfileBlockedApplicationsCard.svelte';
	import RenameModal from '#lib/components/common/RenameModal.svelte';
	import InsightsCard from '#lib/components/common/InsightsCard.svelte';
	import DataUsageMiniCard from '#lib/components/common/DataUsageMiniCard.svelte';
	import TechnicalCard from '$components/common/TechnicalCard.svelte';
	import PremiumGate from '$components/common/PremiumGate.svelte';
	import {
		uniqueProfileDevices,
		profileDeviceCount
	} from '#lib/components/profile/profile-devices.js';

	let profile = $state<ProfileSummary | null>(null);
	let loading = $state(true);
	let error: string | null = $state(null);
	let actionLoading = $state(false);
	let showRenameModal = $state(false);
	let renaming = $state(false);

	let profileId = $derived(page.params.id);
	// One row per device: the API list can repeat a device (see profile-devices.ts).
	let devices = $derived(uniqueProfileDevices(profile?.devices));
	let onlineCount = $derived(devices.filter((d) => d.connected && !d.paused).length);
	let subtitle = $derived(
		`${devices.length} device${devices.length !== 1 ? 's' : ''} · ${onlineCount} online`
	);

	onMount(async () => {
		await fetchProfile();
	});

	async function fetchProfile(refresh = false) {
		if (!profileId) {
			error = 'Invalid profile ID';
			loading = false;
			return;
		}

		// Stale-while-revalidate: keep the previous `profile` on screen while this
		// refetch is in flight rather than blanking the page.
		loading = true;
		error = null;
		try {
			const result = await api.profiles.get(profileId, refresh);
			profile = result;
		} catch (err) {
			console.error('Failed to load profile:', err);
			error = err instanceof Error ? err.message : 'Failed to load profile details';
		} finally {
			loading = false;
		}
	}

	async function handleTogglePause() {
		if (!profile?.id) return;

		const profileId = profile.id;
		const action = profile.paused ? 'unpause' : 'pause';
		actionLoading = true;

		try {
			// Optimistic update
			profile = { ...profile, paused: !profile.paused };

			const result =
				action === 'pause'
					? await api.profiles.pause(profileId)
					: await api.profiles.unpause(profileId);

			if (result.success) {
				uiStore.success(result.message || `Profile ${action}d successfully`);
			}
		} catch (err) {
			console.error(`Failed to ${action} profile:`, err);
			// Rollback
			profile = { ...profile, paused: !profile.paused };
			uiStore.error(`Failed to ${action} profile`);
		} finally {
			actionLoading = false;
		}
	}

	async function handlePauseDevice(device: ProfileDevice) {
		if (!device.id) return;

		const deviceId = device.id;
		const action = device.paused ? 'unpause' : 'pause';
		const deviceName = device.display_name || device.nickname || device.hostname || 'Device';

		uiStore.confirm({
			title: `${action === 'pause' ? 'Pause' : 'Resume'} Device`,
			message: `Are you sure you want to ${action} "${deviceName}"?${action === 'pause' ? ' This will block internet access for this device.' : ''}`,
			confirmText: action === 'pause' ? 'Pause' : 'Resume',
			danger: action === 'pause',
			onConfirm: async () => {
				// Optimistic update
				if (profile) {
					profile = {
						...profile,
						devices: profile.devices.map((d) =>
							d.id === deviceId ? { ...d, paused: !d.paused } : d
						)
					};
				}

				try {
					const result = device.paused
						? await api.devices.unblock(deviceId)
						: await api.devices.block(deviceId);

					if (result.success) {
						uiStore.success(`${deviceName} ${action === 'pause' ? 'paused' : 'resumed'}`);
					}
				} catch (err) {
					console.error(`Failed to ${action} device:`, err);
					// Rollback
					if (profile) {
						profile = {
							...profile,
							devices: profile.devices.map((d) =>
								d.id === device.id ? { ...d, paused: device.paused } : d
							)
						};
					}
					uiStore.error(`Failed to ${action} device`);
				}
			}
		});
	}

	function openRenameModal() {
		showRenameModal = true;
	}

	async function handleRenameProfile(name: string) {
		const trimmed = name.trim();
		if (!trimmed || !profileId) return;
		renaming = true;
		try {
			profile = await api.profiles.rename(profileId, trimmed);
			void shellInventory.refresh();
			uiStore.success(`Profile renamed to "${trimmed}"`);
			showRenameModal = false;
		} catch (err) {
			uiStore.error(err instanceof Error ? err.message : 'Failed to rename profile');
		} finally {
			renaming = false;
		}
	}

	function handleDeleteProfile() {
		if (!profileId) return;
		uiStore.confirm({
			title: 'Delete Profile',
			message: 'Are you sure? Devices assigned to this profile will become unassigned.',
			confirmText: 'Delete',
			danger: true,
			onConfirm: async () => {
				try {
					await api.profiles.delete(profileId);
					void shellInventory.refresh();
					uiStore.success('Profile deleted');
					goto('/profiles');
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to delete profile');
				}
			}
		});
	}
</script>

<!--
  Profile detail

  Header (Rename, Pause or Resume internet, More), a paused callout, Devices, Schedules, the
  Filtering group (content filter, categories, blocked applications; eero Plus), Insights and
  data usage (eero Plus), Technical, and the Danger zone (Delete profile).
  Data fetching and composition only; skeleton-first with stale-while-revalidate.
-->
<svelte:head><title>{profile?.name || 'Profile'} | Eero Dashboard</title></svelte:head>

{#if loading && !profile}
	<Skeleton variant="card" height="96px" />
	<Skeleton variant="table-rows" rows={4} columns={5} />
{:else if error}
	<ErrorState
		title="Could not load this profile"
		message={error}
		onRetry={() => fetchProfile(true)}
		retryLabel="Try again"
	/>
{:else if profile}
	<DetailHeader title={profile.name || 'Unknown profile'} {subtitle}>
		{#snippet status()}
			<StatusBadge status={profile!.paused ? 'paused' : 'active'} />
		{/snippet}
		{#snippet actions()}
			<Button variant="secondary" icon="edit" onclick={openRenameModal} disabled={actionLoading}>
				Rename
			</Button>
			<Button
				variant="primary"
				icon={profile!.paused ? 'play' : 'pause'}
				aria-pressed={profile!.paused}
				onclick={handleTogglePause}
				loading={actionLoading}
			>
				{profile!.paused ? 'Resume internet' : 'Pause internet'}
			</Button>
			<Dropdown
				label="More actions"
				items={[
					{ id: 'refresh', label: 'Refresh', icon: 'refresh', onSelect: () => fetchProfile(true) }
				]}
				triggerClass="btn btn-secondary dropdown-trigger"
			>
				{#snippet trigger()}
					<Icon name="more-vertical" size={16} /> More
				{/snippet}
			</Dropdown>
		{/snippet}
	</DetailHeader>

	<ProfileStatusCard paused={profile.paused} name={profile.name ?? undefined} />

	<ProfileDevicesSection
		{devices}
		deviceCount={profileDeviceCount(profile)}
		{loading}
		onPauseDevice={handlePauseDevice}
		onRefresh={() => fetchProfile(true)}
	/>

	{#if profile.id}
		<ProfileSchedulesCard profileId={profile.id} onChanged={() => fetchProfile(true)} />

		<section class="section" aria-labelledby="filtering">
			<div class="section-header">
				<h2 class="t-section-title" id="filtering">Filtering</h2>
				<span class="badge badge-premium">eero Plus</span>
			</div>
			{#if $experimentalWrites}
				<div class="callout callout-info">
					<Icon name="help-circle" size={16} />
					<div>
						<p class="callout-title">Filtering writes are not verified</p>
						<p>
							Their effect on the network is not characterised, including whether eeros restart.
							Each change confirms first and the result is read back afterwards.
						</p>
					</div>
				</div>
			{/if}
			<PremiumGroup>
				<PremiumGate feature="Content filter">
					<div class="span-4 stack"><ProfileContentFilterCard profileId={profile.id} /></div>
				</PremiumGate>
				<PremiumGate feature="Content categories">
					<div class="span-4 stack"><ProfileContentCategoriesCard profileId={profile.id} /></div>
				</PremiumGate>
				<PremiumGate feature="Blocked applications">
					<div class="span-4 stack"><ProfileBlockedApplicationsCard profileId={profile.id} /></div>
				</PremiumGate>
			</PremiumGroup>
		</section>

		<section class="section" aria-labelledby="insights">
			<div class="section-header">
				<h2 class="t-section-title" id="insights">Insights and data usage</h2>
				<span class="badge badge-premium">eero Plus</span>
			</div>
			<PremiumGroup>
				<PremiumGate feature="Profile insights">
					<div class="span-6 stack"><InsightsCard scope="profile" id={profile.id} /></div>
				</PremiumGate>
				{#if $selectedNetworkId}
					<PremiumGate feature="Data usage">
						<div class="span-6 stack">
							<DataUsageMiniCard
								networkId={$selectedNetworkId}
								entity="profile"
								entityId={profile.id}
								title="Data usage"
							/>
						</div>
					</PremiumGate>
				{/if}
			</PremiumGroup>
		</section>
	{/if}

	<TechnicalCard
		ids={[
			{ label: 'Profile ID', value: profile.id },
			{ label: 'Network ID', value: $selectedNetworkId }
		]}
		apiUrl={profile.url}
	/>

	<Card title="Danger zone" danger flush>
		<div class="setting-list">
			<SettingRow
				label="Delete profile"
				help={`Removes ${profile.name || 'this profile'} and its schedules. Devices stay on the network without a profile.`}
			>
				{#snippet control()}
					<Button
						variant="danger-outline"
						size="sm"
						icon="trash"
						onclick={handleDeleteProfile}
						disabled={actionLoading}
					>
						Delete profile
					</Button>
				{/snippet}
			</SettingRow>
		</div>
	</Card>

	<RenameModal
		open={showRenameModal}
		title="Rename Profile"
		initialValue={profile?.name ?? ''}
		submitting={renaming}
		onClose={() => (showRenameModal = false)}
		onSubmit={handleRenameProfile}
	/>
{/if}

<style>
	.callout p {
		margin: 0;
	}
</style>
