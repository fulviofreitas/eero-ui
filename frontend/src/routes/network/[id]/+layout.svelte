<!--
  Network settings layout

  Owns everything the sections share, so moving between sections never refetches: the network
  fetch (NetworkPageState, handed to the sections through context), the page header (name,
  status, "ISP · role", Refresh and Rename) and the section rail (a list from 1024 px, a select
  below). `/network/:id` is Overview; `/network/:id/<section>` renders one section.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { uiStore, networksStore, userRole } from '$stores';
	import PageHeader from '$components/common/PageHeader.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Button from '$components/common/Button.svelte';
	import Icon from '$components/common/Icon.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import SafetyTag from '$components/common/SafetyTag.svelte';
	import RenameModal, { type RenameNote } from '$components/common/RenameModal.svelte';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import {
		NETWORK_SECTIONS,
		findNetworkSection,
		networkSectionHref,
		humanizeRole
	} from '#lib/components/network/sections/network-sections.js';
	import {
		NetworkPageState,
		setNetworkPage
	} from '#lib/components/network/sections/network-context.svelte.js';

	let { children }: { children: Snippet } = $props();

	const networkPage = setNetworkPage(new NetworkPageState());

	let networkId = $derived(page.params.id ?? '');
	let section = $derived(findNetworkSection(page.params.section));
	let network = $derived(networkPage.network);

	$effect(() => {
		const id = networkId;
		untrack(() => networkPage.load(id));
	});

	let showRenameModal = $state(false);
	let renaming = $state(false);

	let meta = $derived(
		[network?.isp_name, humanizeRole($userRole)].filter((part) => !!part).join(' · ')
	);
	let settingsSections = $derived(NETWORK_SECTIONS.filter((s) => !s.monitor));
	let monitorSections = $derived(NETWORK_SECTIONS.filter((s) => s.monitor));

	// Maintainer decision 3: the network rename is the one unverified rename, and a
	// settings-class write (plan § 5) that restarts every eero. Both consequences are shown
	// inline in the rename dialog, so Save performs the write directly - no second confirm.
	const RENAME_NOTES: RenameNote[] = [
		{
			kind: 'unverified',
			text: 'This change is not verified end to end; check the name after the restart.'
		},
		{
			kind: 'restarts',
			text: 'Renaming restarts every eero. You will be disconnected for a short time.'
		}
	];

	function closeRenameModal() {
		if (!renaming) showRenameModal = false;
	}

	async function handleRenameNetwork(name: string) {
		const trimmed = name.trim();
		const id = networkId;
		if (!trimmed || !id || renaming) return;

		// Pessimistic: the header keeps the old name until the write succeeds, and the store's
		// per-network settings lock refuses a second settings write while this one applies.
		renaming = true;
		try {
			const result = await networksStore.renameNetwork(id, trimmed);
			showRenameModal = false;
			if (!result.changed) {
				uiStore.info('No changes to apply.');
				return;
			}
			networkPage.patch({ name: result.name });
			uiStore.success(`Network renamed to "${result.name}"`);
		} catch (err) {
			uiStore.error(err instanceof Error ? err.message : 'Failed to rename network');
		} finally {
			renaming = false;
		}
	}

	function onSectionSelect(event: Event) {
		const value = (event.currentTarget as HTMLSelectElement).value;
		void goto(value);
	}
</script>

<svelte:head>
	<title>
		{section && section.id !== 'overview' ? `${section.title} · ` : ''}{network?.name || 'Network'} |
		Eero Dashboard
	</title>
</svelte:head>

{#if networkPage.loading && !network}
	<div class="stack" aria-busy="true">
		<Skeleton variant="card" height="72px" />
		<div class="grid">
			<div class="span-6"><Skeleton variant="card" height="220px" /></div>
			<div class="span-6"><Skeleton variant="card" height="220px" /></div>
		</div>
	</div>
{:else if networkPage.error && !network}
	<ErrorState
		title="Could not load this network"
		message={networkPage.error}
		onRetry={() => networkPage.refresh()}
	/>
{:else if !network}
	<EmptyState
		icon="network"
		title="No network data"
		description="The eero cloud returned nothing for this network."
	>
		{#snippet action()}
			<Button onclick={() => networkPage.refresh()}>Retry</Button>
		{/snippet}
	</EmptyState>
{:else}
	<PageHeader title={network.name} meta={meta || undefined}>
		{#snippet status()}
			<StatusBadge status={network!.status === 'online' ? 'connected' : 'disconnected'} />
		{/snippet}
		{#snippet actions()}
			<Button icon="refresh" onclick={() => networkPage.refresh()} loading={networkPage.loading}>
				Refresh
			</Button>
			<ExperimentalGate silent>
				<Button
					icon="edit"
					onclick={() => (showRenameModal = true)}
					disabled={networkPage.loading}
					aria-describedby="network-rename-note"
				>
					Rename
				</Button>
				<span id="network-rename-note" title="Renaming the network restarts every eero">
					<SafetyTag kind="restarts" />
				</span>
			</ExperimentalGate>
		{/snippet}
	</PageHeader>

	{#if networkPage.error}
		<ErrorState compact message={networkPage.error} onRetry={() => networkPage.refresh()} />
	{/if}

	<div class="with-rail">
		<nav class="rail" aria-label="Network settings sections">
			{#each settingsSections as item (item.id)}
				<a
					class="nav-item"
					href={networkSectionHref(networkId, item.id)}
					aria-current={section?.id === item.id ? 'page' : undefined}
				>
					<Icon name={item.icon} size={16} />
					<span>{item.title}</span>
				</a>
			{/each}
			<hr />
			{#each monitorSections as item (item.id)}
				<a
					class="nav-item"
					href={networkSectionHref(networkId, item.id)}
					aria-current={section?.id === item.id ? 'page' : undefined}
				>
					<Icon name={item.icon} size={16} />
					<span>{item.title}</span>
				</a>
			{/each}
		</nav>
		<div class="rail-select">
			<div class="field">
				<label class="field-label" for="network-section-select">Section</label>
				<select
					class="select"
					id="network-section-select"
					value={section ? networkSectionHref(networkId, section.id) : ''}
					onchange={onSectionSelect}
				>
					{#if !section}
						<option value="" disabled>Choose a section</option>
					{/if}
					{#each settingsSections as item (item.id)}
						<option value={networkSectionHref(networkId, item.id)}>{item.title}</option>
					{/each}
					<optgroup label="Monitor">
						{#each monitorSections as item (item.id)}
							<option value={networkSectionHref(networkId, item.id)}>{item.title}</option>
						{/each}
					</optgroup>
				</select>
			</div>
		</div>
		<div class="stack section-body">
			{@render children()}
		</div>
	</div>

	<RenameModal
		open={showRenameModal}
		title="Rename Network"
		initialValue={network.name ?? ''}
		submitting={renaming}
		notes={RENAME_NOTES}
		onClose={closeRenameModal}
		onSubmit={handleRenameNetwork}
	/>
{/if}

<style>
	/* The shell's sidebar styles its own `.nav-item`; the rail's items need the same anatomy
	   (ds.css section 5) until `.nav-item` is promoted to app.css. */
	.nav-item {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: 0 var(--space-2);
		border-radius: var(--radius-md);
		color: var(--color-text-secondary);
		font-weight: var(--weight-medium);
		text-decoration: none;
	}

	.nav-item:hover {
		background: var(--color-bg-muted);
		color: var(--color-text-primary);
	}

	.nav-item[aria-current='page'] {
		background: var(--color-accent-subtle);
		color: var(--color-text-primary);
	}

	.nav-item[aria-current='page'] :global(svg) {
		color: var(--color-accent);
	}

	.section-body {
		min-width: 0;
	}
</style>
