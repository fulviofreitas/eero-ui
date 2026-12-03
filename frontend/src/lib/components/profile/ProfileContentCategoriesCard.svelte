<!--
  ProfileContentCategoriesCard

  Profile detail page card (eero-api 8.5.x PROFILE_CONTENT_FILTER_FLAGS): a
  profile's content-category toggles (`GET /profiles/{id}/dns-policies`,
  `PUT /profiles/{id}/content-filters`). Premium-gated - wrapped in
  `<PremiumGate>` by the caller.

  States, driven by the ungated read:
  - `dns_policies_enabled === true`  -> per-flag toggles (writes inside
    `ExperimentalGate`, every change through a `ConfirmDialog`).
  - `capable === true` but not enabled -> informational note, NO controls:
    the network supports DNS policies but they are not enabled, so a write
    would be silently ignored.
  - otherwise -> "not available" note.

  The write is unverified AND uncharacterised: its effect on the network
  (including whether nodes restart) is unknown, and a success response may
  not mean the change applied. Pessimistic - the toggle only moves to the
  server's read-back, and `applied === false` surfaces a persistent warning.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { ApiClientError } from '$api/client';
	import { PROFILE_CONTENT_FILTER_FLAGS, type ProfileContentFilterFlag } from '$api/types';
	import { profileDnsPoliciesStore, uiStore } from '$stores';
	import Card from '$components/common/Card.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import { experimentalWrites } from '$stores';

	interface Props {
		profileId: string;
	}

	let { profileId }: Props = $props();

	let cardState = $derived($profileDnsPoliciesStore);
	let policies = $derived(cardState.policies);

	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';
	const UNCHARACTERISED_DETAIL =
		'The effect of this write on the network is not characterised - including whether eero nodes restart. A success response may not mean the change was applied; the result is read back and shown afterwards.';

	const FLAG_LABELS: Record<ProfileContentFilterFlag, string> = {
		block_gaming_content: 'Gaming',
		block_illegal_content: 'Illegal content',
		block_messaging_content: 'Messaging',
		block_pornographic_content: 'Adult content',
		block_shopping_content: 'Shopping',
		block_social_content: 'Social media',
		block_streaming_content: 'Streaming',
		block_violent_content: 'Violence',
		safe_search_enabled: 'SafeSearch',
		youtube_restricted: 'YouTube Restricted Mode'
	};

	let flags = $derived(
		PROFILE_CONTENT_FILTER_FLAGS.filter(
			(flag) =>
				!policies ||
				policies.available_flags.length === 0 ||
				policies.available_flags.includes(flag)
		)
	);

	function load() {
		profileDnsPoliciesStore.fetch(profileId);
	}

	onMount(() => {
		profileDnsPoliciesStore.clear();
		load();
	});

	function requestToggle(flag: ProfileContentFilterFlag, next: boolean, input: HTMLInputElement) {
		// Pessimistic: snap the checkbox back to the stored value until the write is confirmed
		// and read back.
		input.checked = policies?.filters[flag] === true;
		const label = FLAG_LABELS[flag];
		uiStore.confirm({
			title: `${next ? 'Enable' : 'Disable'} ${label}`,
			message: `${next ? 'Enable' : 'Disable'} the "${label}" content category for this profile?`,
			details: [NOT_VERIFIED_DETAIL, UNCHARACTERISED_DETAIL],
			confirmText: next ? 'Enable' : 'Disable',
			onConfirm: async () => {
				try {
					const outcome = await profileDnsPoliciesStore.setFilters(profileId, { [flag]: next });
					if (outcome.applied) {
						uiStore.success(`${label} ${next ? 'enabled' : 'disabled'}`);
					} else {
						uiStore.warning(
							`The eero cloud did not apply the "${label}" change. The setting shown is the read-back.`
						);
					}
				} catch (err) {
					if (err instanceof ApiClientError && err.type === 'dns_policies_disabled') {
						uiStore.error(
							'DNS policies are not enabled on this network - the change was not made.'
						);
					} else if (err instanceof ApiClientError && err.status === 403) {
						uiStore.error('Content-category writes are disabled by the operator.');
					} else {
						uiStore.error(err instanceof Error ? err.message : 'Failed to update content category');
					}
				}
			}
		});
	}
</script>

<Card title="Content Categories">
	{#if cardState.loading && !policies}
		<Skeleton variant="card" height="160px" />
	{:else if cardState.error && !policies}
		<ErrorState message={cardState.error} onRetry={load} />
	{:else if policies}
		{#if policies.dns_policies_enabled === true}
			{#if cardState.lastResult && !cardState.lastResult.applied}
				<p class="applied-warning text-sm" role="alert">
					The eero cloud did not apply the last change. The settings below are what the cloud
					reports.
				</p>
			{/if}
			{#if !$experimentalWrites}
				<ul class="flag-readout text-sm text-muted" aria-label="Current content categories">
					{#each flags as flag (flag)}
						<li>
							{FLAG_LABELS[flag]}:
							{policies.filters[flag] === null ? 'unknown' : policies.filters[flag] ? 'on' : 'off'}
						</li>
					{/each}
				</ul>
			{/if}
			<ExperimentalGate>
				<ul class="flag-list">
					{#each flags as flag (flag)}
						<li>
							<label class="flag-row">
								<span>{FLAG_LABELS[flag]}</span>
								<input
									type="checkbox"
									checked={policies.filters[flag] === true}
									disabled={cardState.applying}
									onchange={(e) => requestToggle(flag, e.currentTarget.checked, e.currentTarget)}
								/>
							</label>
						</li>
					{/each}
				</ul>
			</ExperimentalGate>
		{:else if policies.capable === true}
			<p class="info-note text-sm" role="note">
				Content categories are available on this network, but DNS policies are not enabled - changes
				would be ignored.
			</p>
		{:else}
			<p class="info-note text-sm" role="note">
				Content categories are not available on this network.
			</p>
		{/if}
	{/if}
</Card>

<style>
	.flag-list,
	.flag-readout {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.flag-list {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.flag-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		font-size: var(--text-sm);
	}

	.flag-readout {
		margin-bottom: var(--space-3);
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-3);
	}

	.applied-warning {
		margin: 0 0 var(--space-3);
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-md);
		border: 1px solid var(--color-warning, var(--color-border));
		background-color: var(--color-bg-secondary);
	}

	.info-note {
		margin: 0;
		padding: var(--space-3);
		border: 1px dashed var(--color-border);
		border-radius: var(--radius-md);
		background-color: var(--color-bg-secondary);
	}
</style>
