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

	let categoriesMeta = $derived.by(() => {
		if (!policies || policies.dns_policies_enabled !== true) return undefined;
		const blockFlags = flags.filter((f) => f.startsWith('block_'));
		const blocked = blockFlags.filter((f) => policies?.filters[f] === true).length;
		return `${blocked} of ${blockFlags.length} blocked`;
	});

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

{#snippet flagValue(flag: ProfileContentFilterFlag)}
	{@const on = policies?.filters[flag]}
	{#if on === null || on === undefined}
		—
	{:else if flag.startsWith('block_')}
		{on ? 'Blocked' : 'Allowed'}
	{:else}
		{on ? 'On' : 'Off'}
	{/if}
{/snippet}

<Card
	title="Content categories"
	level={3}
	meta={categoriesMeta}
	flush={!!policies && policies.dns_policies_enabled === true}
>
	{#if cardState.loading && !policies}
		<Skeleton variant="card" height="160px" />
	{:else if cardState.error && !policies}
		<ErrorState message={cardState.error} onRetry={load} />
	{:else if policies}
		{#if policies.dns_policies_enabled === true}
			{#if cardState.lastResult && !cardState.lastResult.applied}
				<div class="callout callout-warning notice" role="alert">
					The eero cloud did not apply the last change. The settings below are what the cloud
					reports.
				</div>
			{/if}
			{#if $experimentalWrites}
				<div class="setting-list">
					{#each flags as flag (flag)}
						<label class="setting-row">
							<span class="setting-label">{FLAG_LABELS[flag]}</span>
							<span class="setting-control">
								<span class="setting-value">{@render flagValue(flag)}</span>
								<input
									type="checkbox"
									role="switch"
									class="switch"
									aria-label={FLAG_LABELS[flag]}
									checked={policies.filters[flag] === true}
									disabled={cardState.applying}
									onchange={(e) => requestToggle(flag, e.currentTarget.checked, e.currentTarget)}
								/>
							</span>
						</label>
					{/each}
				</div>
			{:else}
				<ul class="setting-list" aria-label="Current content categories">
					{#each flags as flag (flag)}
						<li class="setting-row is-readonly">
							<span class="setting-label">{FLAG_LABELS[flag]}</span>
							<span class="setting-value">{@render flagValue(flag)}</span>
						</li>
					{/each}
				</ul>
				<div class="notice"><ExperimentalGate>{null}</ExperimentalGate></div>
			{/if}
		{:else if policies.capable === true}
			<p class="callout callout-info" role="note">
				Content categories are available on this network, but DNS policies are not enabled - changes
				would be ignored.
			</p>
		{:else}
			<p class="callout callout-info" role="note">
				Content categories are not available on this network.
			</p>
		{/if}
	{/if}
</Card>

<style>
	ul.setting-list {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.notice {
		margin: var(--space-3) var(--space-4);
	}

	p.callout {
		margin: 0;
	}
</style>
