<!--
  ProfileContentFilterCard

  Profile detail page card (phase-6.0-revamp.md § 7 WP7, family 10): the
  profile-scoped content-filter allow/block writes (`POST/DELETE /networks/
  {id}/content-filter/allow-for-profiles` and `.../block-for-profiles`).
  These are network resources scoped by a `profiles` id list in the body,
  not a profile resource, so this card resolves the network id from the
  currently-selected network (`selectedNetworkId`) rather than a prop, and
  defaults the profiles multi-select to just the profile whose page this is
  on - the operator can add other profiles from the network's own list.

  Unlike the network-wide allow/block routes, these return only `{success}`
  (no updated list) - there is nothing to display as a current state, only
  a form and a result toast. Premium-gated (Plus/Secure); wrapped in
  `<PremiumGate>` by the caller. Unverified, non-settings write (plan § 5):
  pessimistic, gated on `EERO_DASHBOARD_EXPERIMENTAL_WRITES`, every write
  goes through a `ConfirmDialog` naming "not verified end-to-end".
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { api } from '$api/client';
	import type { ProfileSummary } from '$api/types';
	import { contentFilterStore, selectedNetworkId, uiStore } from '$stores';
	import { isValidContentFilterDomain } from '#lib/utils/network-forms.js';
	import Button from '$components/common/Button.svelte';
	import Card from '$components/common/Card.svelte';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';

	interface Props {
		profileId: string;
	}

	let { profileId }: Props = $props();

	let cardState = $derived($contentFilterStore);

	let domainValue = $state('');
	let mode = $state<'allow' | 'block'>('block');
	// Defaults to just this profile once, on mount - not a `$derived` of
	// `profileId`, since the operator can add/remove other profiles
	// afterwards and a derived would fight that local edit.
	let selectedProfileIds = $state<string[]>([]);
	let profiles = $state<ProfileSummary[]>([]);

	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';

	onMount(async () => {
		selectedProfileIds = [profileId];
		try {
			const result = await api.profiles.list();
			profiles = Array.isArray(result) ? result : [];
		} catch {
			profiles = [];
		}
	});

	function toggleProfile(id: string) {
		selectedProfileIds = selectedProfileIds.includes(id)
			? selectedProfileIds.filter((p) => p !== id)
			: [...selectedProfileIds, id];
	}

	function requestSubmit() {
		const networkId = $selectedNetworkId;
		const domain = domainValue.trim();
		if (!networkId || !isValidContentFilterDomain(domain) || selectedProfileIds.length === 0) {
			uiStore.error('Enter a valid hostname and select at least one profile before submitting.');
			return;
		}
		const label = mode === 'allow' ? 'Allow' : 'Block';
		uiStore.confirm({
			title: `${label} Domain for Profiles`,
			message: `${label} "${domain}" for ${selectedProfileIds.length} profile(s)?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: label,
			onConfirm: async () => {
				try {
					const success =
						mode === 'allow'
							? await contentFilterStore.allowDomainForProfiles(networkId, {
									domain,
									profiles: selectedProfileIds
								})
							: await contentFilterStore.blockDomainForProfiles(networkId, {
									domain,
									profiles: selectedProfileIds
								});
					if (success) {
						domainValue = '';
						uiStore.success(
							`"${domain}" ${mode === 'allow' ? 'allowed' : 'blocked'} for the selected profiles`
						);
					} else {
						uiStore.error('The eero cloud did not confirm this write.');
					}
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : `Failed to ${mode} domain`);
				}
			}
		});
	}
</script>

<Card title="Content filter" level={3} meta="Allow or block one domain">
	<ExperimentalGate>
		<form class="stack" onsubmit={(e) => (e.preventDefault(), requestSubmit())}>
			<div class="field">
				<label class="field-label" for="pcf-mode">Action</label>
				<select id="pcf-mode" class="select" bind:value={mode} disabled={cardState.applying}>
					<option value="block">Block</option>
					<option value="allow">Allow</option>
				</select>
			</div>
			<div class="field">
				<label class="field-label" for="pcf-domain">Domain</label>
				<input
					id="pcf-domain"
					class="input"
					type="text"
					bind:value={domainValue}
					disabled={cardState.applying}
					placeholder="example.com"
				/>
			</div>
			<fieldset class="field">
				<legend class="field-label">Apply to profiles</legend>
				<div class="row">
					{#each profiles.filter((p) => p.id) as p (p.id)}
						{@const id = p.id as string}
						<label class="check">
							<input
								type="checkbox"
								checked={selectedProfileIds.includes(id)}
								onchange={() => toggleProfile(id)}
								disabled={cardState.applying}
							/>
							{p.name}
						</label>
					{/each}
				</div>
			</fieldset>
			<div>
				<Button
					type="submit"
					disabled={cardState.applying || !domainValue.trim() || selectedProfileIds.length === 0}
				>
					{mode === 'allow' ? 'Allow' : 'Block'} for selected profiles
				</Button>
			</div>
		</form>
	</ExperimentalGate>
</Card>

<style>
	fieldset {
		margin: 0;
		padding: 0;
		border: none;
	}

	legend {
		padding: 0;
		margin-bottom: var(--space-1);
	}
</style>
