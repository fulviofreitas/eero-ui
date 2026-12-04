<!--
  ProfileBlockedApplicationsCard

  Profile detail page card: a
  profile's blocked-application policy (`GET/PUT /profiles/{id}/
  blocked-applications`). Premium-gated (Plus/Secure) - wrapped in
  `<PremiumGate>` by the caller.

  The write sends the FULL desired application-identifier list (read-first
  from the store), matching the backend's own "set the whole list" shape -
  an unverified, non-settings write: pessimistic, gated on
  `EERO_DASHBOARD_EXPERIMENTAL_WRITES`, every write goes through a
  `ConfirmDialog` naming "not verified end-to-end". Application identifier
  shape is undocumented upstream; treated as an opaque string per chip.

  A profile can block dozens of applications: the card shows the first
  `COLLAPSED_LIMIT` chips and a "Show all (N)" disclosure, so it stays level with
  the other Filtering cards beside it.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { blockedApplicationsStore, uiStore } from '$stores';
	import Card from '$components/common/Card.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Icon from '$components/common/Icon.svelte';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import Button from '$components/common/Button.svelte';

	interface Props {
		profileId: string;
	}

	let { profileId }: Props = $props();

	let cardState = $derived($blockedApplicationsStore);
	let newAppValue = $state('');
	let showAll = $state(false);

	/** Chips shown before "Show all": about three short rows in a span-4 card. */
	const COLLAPSED_LIMIT = 12;

	let total = $derived(cardState.applications.length);
	let visibleApplications = $derived(
		showAll ? cardState.applications : cardState.applications.slice(0, COLLAPSED_LIMIT)
	);

	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';

	function load() {
		blockedApplicationsStore.fetch(profileId);
	}

	onMount(load);

	function appLabel(entry: unknown): string {
		if (typeof entry === 'string') return entry;
		if (entry && typeof entry === 'object') {
			const record = entry as Record<string, unknown>;
			const value = record.id ?? record.name ?? record.application_id;
			if (typeof value === 'string') return value;
		}
		return JSON.stringify(entry);
	}

	function currentIds(): string[] {
		return cardState.applications.map((entry) => appLabel(entry));
	}

	function requestAdd() {
		const app = newAppValue.trim();
		if (!app) return;
		const next = [...new Set([...currentIds(), app])];
		uiStore.confirm({
			title: 'Block Application',
			message: `Add "${app}" to this profile's blocked applications?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Block',
			onConfirm: async () => {
				try {
					await blockedApplicationsStore.setApplications(profileId, next);
					newAppValue = '';
					uiStore.success(`"${app}" added to blocked applications`);
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to block application');
				}
			}
		});
	}

	function requestRemove(entry: unknown) {
		const app = appLabel(entry);
		const next = currentIds().filter((id) => id !== app);
		uiStore.confirm({
			title: 'Unblock Application',
			message: `Remove "${app}" from this profile's blocked applications?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Remove',
			danger: true,
			onConfirm: async () => {
				try {
					await blockedApplicationsStore.setApplications(profileId, next);
					uiStore.success(`"${app}" removed from blocked applications`);
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to unblock application');
				}
			}
		});
	}
</script>

<Card
	title="Blocked applications"
	level={3}
	meta={cardState.premiumRequired
		? undefined
		: `${cardState.applications.length} app${cardState.applications.length !== 1 ? 's' : ''}`}
>
	{#if cardState.premiumRequired}
		<div class="locked" role="note">
			<Icon name="lock" size={16} />
			<div>
				<p class="callout-title">Blocked applications requires eero Plus/Secure</p>
				<p class="text-muted">Upgrade the network's subscription to unlock this card.</p>
			</div>
		</div>
	{:else if cardState.loading && cardState.applications.length === 0}
		<Skeleton variant="card" height="120px" />
	{:else if cardState.error}
		<ErrorState message={cardState.error} onRetry={load} />
	{:else}
		<div class="stack">
			<ExperimentalGate>
				<form class="input-group" onsubmit={(e) => (e.preventDefault(), requestAdd())}>
					<input
						class="input"
						type="text"
						bind:value={newAppValue}
						disabled={cardState.applying}
						placeholder="Application identifier"
						aria-label="Application identifier"
					/>
					<Button
						type="submit"
						variant="secondary"
						disabled={cardState.applying || !newAppValue.trim()}
					>
						Block
					</Button>
				</form>
			</ExperimentalGate>
			{#if cardState.applications.length === 0}
				<p class="text-muted">No applications blocked.</p>
			{:else}
				<ul class="row chip-list" id="blocked-apps-{profileId}">
					{#each visibleApplications as entry, i (i)}
						<li class="chip">
							<span>{appLabel(entry)}</span>
							<ExperimentalGate silent>
								<button
									type="button"
									class="chip-remove"
									onclick={() => requestRemove(entry)}
									disabled={cardState.applying}
									aria-label={`Remove ${appLabel(entry)}`}
								>
									<Icon name="x" size={12} />
								</button>
							</ExperimentalGate>
						</li>
					{/each}
				</ul>
				{#if total > COLLAPSED_LIMIT}
					<div>
						<Button
							variant="ghost"
							size="sm"
							icon={showAll ? 'chevron-up' : 'chevron-down'}
							aria-expanded={showAll}
							aria-controls="blocked-apps-{profileId}"
							onclick={() => (showAll = !showAll)}
						>
							{showAll ? 'Show fewer' : `Show all (${total})`}
						</Button>
					</div>
				{/if}
			{/if}
		</div>
	{/if}
</Card>

<style>
	.chip-list {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.locked p {
		margin: 0;
	}
</style>
