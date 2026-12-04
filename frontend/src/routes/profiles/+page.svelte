<!--
  Profiles

  Profiles in the shared DataTable (id `profiles`), whose Detailed / Compact / List views are
  the page's only view control, the same as Eeros. Device and online counts are unique devices
  (`profile-devices.ts`), so a profile never reports more devices than the network has. Pause or
  Resume internet on each row (verified write: optimistic with rollback, the same as the
  profile page), and New profile as the page's primary action.
-->
<script lang="ts">
	import { shellInventory } from '#lib/components/shell/inventory.js';
	import { onMount } from 'svelte';
	import { api } from '$api/client';
	import type { ProfileSummary } from '$api/types';
	import { uiStore, selectedNetworkId } from '$stores';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import ExportMenu from '$components/common/ExportMenu.svelte';
	import DataTable, {
		type DataTableColumn,
		type SortDirection
	} from '$components/common/DataTable.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Modal from '$components/common/Modal.svelte';
	import Button from '$components/common/Button.svelte';
	import PageHeader from '$components/common/PageHeader.svelte';
	import {
		profileDeviceCount,
		profileOnlineCount
	} from '#lib/components/profile/profile-devices.js';

	let profiles: ProfileSummary[] = $state([]);
	let loading = $state(true);
	let error: string | null = $state(null);
	let updatedAt = $state<Date | null>(null);
	let pausing = $state<string | null>(null);
	let lastNetworkId: string | null = $state(null);
	let showCreateModal = $state(false);
	let newProfileName = $state('');
	let creating = $state(false);

	// Default sort is name ascending (house rule - see lessons-learned.md); DataTable is driven
	// in controlled mode so the header reflects that default instead of only the data.
	let sortBy: string | null = $state('name');
	let sortDirection: SortDirection = $state('ascending');

	function handleSort(key: string | null, direction: SortDirection) {
		sortBy = key;
		sortDirection = direction;
	}

	onMount(async () => {
		lastNetworkId = $selectedNetworkId;
		await fetchProfiles();
	});

	async function fetchProfiles(refresh = false) {
		loading = true;
		error = null;
		try {
			const result = await api.profiles.list(refresh);
			// Ensure we have an array and sort alphabetically by name
			profiles = Array.isArray(result)
				? result.sort((a, b) => {
						const nameA = (a.name || '').toLowerCase();
						const nameB = (b.name || '').toLowerCase();
						return nameA.localeCompare(nameB);
					})
				: [];
		} catch (err) {
			console.error('Failed to load profiles:', err);
			error = err instanceof Error ? err.message : 'Failed to load profiles';
			uiStore.error(error);
			profiles = [];
		} finally {
			loading = false;
			updatedAt = new Date();
		}
	}

	/** Same write class as the profile page: optimistic, rolled back on failure, no confirm. */
	async function togglePause(profile: ProfileSummary) {
		if (!profile.id || pausing) return;
		const id = profile.id;
		const action = profile.paused ? 'unpause' : 'pause';
		const setPaused = (paused: boolean) =>
			(profiles = profiles.map((p) => (p.id === id ? { ...p, paused } : p)));
		pausing = id;
		setPaused(!profile.paused);
		try {
			const result =
				action === 'pause' ? await api.profiles.pause(id) : await api.profiles.unpause(id);
			if (result.success) uiStore.success(result.message || `Profile ${action}d successfully`);
		} catch (err) {
			console.error(`Failed to ${action} profile:`, err);
			setPaused(profile.paused);
			uiStore.error(`Failed to ${action} profile`);
		} finally {
			pausing = null;
		}
	}

	function initial(name: string | null | undefined): string {
		return (name || '?').trim().charAt(0).toUpperCase();
	}

	let pausedCount = $derived(profiles.filter((p) => p.paused).length);
	let headerMeta = $derived(
		[
			`${profiles.length} ${profiles.length === 1 ? 'profile' : 'profiles'}`,
			`${pausedCount} paused`,
			updatedAt
				? `updated ${updatedAt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
				: null
		]
			.filter(Boolean)
			.join(' · ')
	);

	async function handleCreateProfile() {
		const name = newProfileName.trim();
		if (!name) return;
		creating = true;
		try {
			await api.profiles.create(name);
			void shellInventory.refresh();
			uiStore.success(`Profile "${name}" created`);
			showCreateModal = false;
			newProfileName = '';
			await fetchProfiles(true);
		} catch (err) {
			uiStore.error(err instanceof Error ? err.message : 'Failed to create profile');
		} finally {
			creating = false;
		}
	}
	// React to network changes
	$effect(() => {
		if ($selectedNetworkId && $selectedNetworkId !== lastNetworkId && lastNetworkId !== null) {
			lastNetworkId = $selectedNetworkId;
			fetchProfiles(true);
		}
	});
</script>

{#snippet avatar(profile: ProfileSummary)}
	<span class="avatar" aria-hidden="true">{initial(profile.name)}</span>
{/snippet}

{#snippet pauseButton(profile: ProfileSummary)}
	<Button
		size="sm"
		variant="secondary"
		icon={profile.paused ? 'play' : 'pause'}
		onclick={() => togglePause(profile)}
		loading={pausing === profile.id}
		disabled={!!pausing && pausing !== profile.id}
		aria-label="{profile.paused ? 'Resume' : 'Pause'} internet for {profile.name}"
	>
		{profile.paused ? 'Resume internet' : 'Pause internet'}
	</Button>
{/snippet}

{#snippet profileCell(profile: ProfileSummary)}
	<span class="row nowrap">
		{@render avatar(profile)}
		<a href="/profiles/{profile.id}">{profile.name || 'Unknown profile'}</a>
	</span>
{/snippet}

{#snippet devicesCell(profile: ProfileSummary)}
	{profileDeviceCount(profile)}
{/snippet}

{#snippet onlineCell(profile: ProfileSummary)}
	{profileOnlineCount(profile)}
{/snippet}

{#snippet statusCell(profile: ProfileSummary)}
	<StatusBadge
		variant="status"
		status={profile.paused ? 'paused' : 'active'}
		label={profile.paused ? 'Paused' : 'Active'}
	/>
{/snippet}

{#snippet actionsCell(profile: ProfileSummary)}
	{@render pauseButton(profile)}
{/snippet}

<svelte:head>
	<title>Profiles | Eero Dashboard</title>
</svelte:head>

<PageHeader title="Profiles" meta={profiles.length > 0 ? headerMeta : undefined}>
	{#snippet actions()}
		<ExportMenu data={profiles} filename="profiles" disabled={loading} />
		<Button variant="secondary" icon="refresh" onclick={() => fetchProfiles(true)} {loading}>
			Refresh
		</Button>
		<Button variant="primary" icon="profiles" onclick={() => (showCreateModal = true)}>
			New profile
		</Button>
	{/snippet}
</PageHeader>

{#if loading && profiles.length === 0}
	<Skeleton variant="table-rows" rows={4} columns={3} />
{:else if error}
	<ErrorState title="Could not load profiles" message={error} onRetry={() => fetchProfiles(true)} />
{:else if profiles.length === 0}
	<EmptyState
		icon="profiles"
		title="No profiles found."
		description="Group devices into a profile to pause them together or set schedules."
	>
		{#snippet action()}
			<Button variant="primary" onclick={() => (showCreateModal = true)}>New profile</Button>
		{/snippet}
	</EmptyState>
{:else}
	<section class="card list-card" aria-label="Profiles">
		<DataTable
			id="profiles"
			label="Profiles"
			columns={[
				{
					key: 'name',
					header: 'Profile',
					required: true,
					primary: true,
					sortable: true,
					accessor: (p) => (p.name || '').toLowerCase(),
					render: profileCell
				},
				{
					key: 'devices',
					header: 'Devices',
					sortable: true,
					align: 'right',
					accessor: (p) => profileDeviceCount(p),
					render: devicesCell
				},
				{
					key: 'online',
					header: 'Online',
					sortable: true,
					align: 'right',
					accessor: (p) => profileOnlineCount(p),
					render: onlineCell
				},
				{
					key: 'status',
					header: 'Status',
					sortable: true,
					accessor: (p) => (p.paused ? 'paused' : 'active'),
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
			] as DataTableColumn<ProfileSummary>[]}
			rows={profiles}
			getRowId={(p) => p.id || p.name || ''}
			emptyTitle="No profiles found."
			{sortBy}
			{sortDirection}
			onSort={handleSort}
		/>
	</section>
{/if}

<Modal open={showCreateModal} title="New Profile" onClose={() => (showCreateModal = false)}>
	<form
		class="stack"
		onsubmit={(e) => {
			e.preventDefault();
			handleCreateProfile();
		}}
	>
		<div class="field">
			<label class="field-label" for="new-profile-name">Profile name</label>
			<input
				id="new-profile-name"
				class="input"
				type="text"
				bind:value={newProfileName}
				placeholder="e.g. Kids"
				disabled={creating}
				aria-describedby="new-profile-help"
			/>
			<span class="field-help" id="new-profile-help">
				Add devices from the profile page or from the device list.
			</span>
		</div>
		<div class="row form-actions">
			<div class="row">
				<Button
					variant="secondary"
					type="button"
					onclick={() => (showCreateModal = false)}
					disabled={creating}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					variant="primary"
					disabled={!newProfileName.trim()}
					loading={creating}
				>
					Create profile
				</Button>
			</div>
		</div>
	</form>
</Modal>

<style>
	.nowrap {
		flex-wrap: nowrap;
	}

	.form-actions {
		justify-content: flex-end;
	}

	/* DataTable's toolbar (Columns, views) gets the card's inset, as on Devices. */
	.list-card :global(.data-table-toolbar) {
		margin: 0;
		padding: var(--space-3) var(--space-4);
	}

	.avatar {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
		width: 32px;
		height: 32px;
		border-radius: var(--radius-full);
		background: var(--color-bg-muted);
		font-size: var(--text-sm);
		font-weight: var(--weight-semibold);
	}
</style>
