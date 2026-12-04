<!--
  ContentFilterCard

  Network DNS tab card: the
  network-wide advanced content-filter allow/block lists (`GET /networks/
  {id}/content-filter`). Premium-gated (Plus/Secure) - wrapped in
  `<PremiumGate>` by the caller, with the same internal `premiumRequired`
  fallback `BackupInternetCard` uses in case entitlements are stale.

  Add/remove on either list is an unverified, non-settings write:
  pessimistic, gated on `EERO_DASHBOARD_EXPERIMENTAL_WRITES`, every write
  goes through a `ConfirmDialog` naming "not verified end-to-end", and each list's add form
  carries the "Not verified" tag (the card header carries none). List
  element shapes are undocumented upstream and rendered defensively.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { contentFilterStore, uiStore } from '$stores';
	import { isValidContentFilterDomain } from '#lib/utils/network-forms.js';
	import Card from '$components/common/Card.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Icon from '$components/common/Icon.svelte';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import Button from '$components/common/Button.svelte';
	import SafetyTag from '$components/common/SafetyTag.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	let cardState = $derived($contentFilterStore);

	let allowDomainValue = $state('');
	let blockDomainValue = $state('');

	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';

	function load() {
		contentFilterStore.fetch(networkId);
	}

	onMount(load);

	function domainLabel(entry: unknown): string {
		if (typeof entry === 'string') return entry;
		if (entry && typeof entry === 'object') {
			const record = entry as Record<string, unknown>;
			const value = record.domain ?? record.name ?? record.host;
			if (typeof value === 'string') return value;
		}
		return JSON.stringify(entry);
	}

	function requestAllow() {
		const domain = allowDomainValue.trim();
		if (!isValidContentFilterDomain(domain)) {
			uiStore.error('Enter a bare hostname (no scheme or path), not an IP address.');
			return;
		}
		uiStore.confirm({
			title: 'Allow domain',
			message: `Add "${domain}" to the network-wide allow list?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Allow',
			onConfirm: async () => {
				try {
					await contentFilterStore.allowDomain(networkId, domain);
					allowDomainValue = '';
					uiStore.success(`"${domain}" added to the allow list`);
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to allow domain');
				}
			}
		});
	}

	function requestUnallow(entry: unknown) {
		const domain = domainLabel(entry);
		uiStore.confirm({
			title: 'Remove allowed domain',
			message: `Remove "${domain}" from the network-wide allow list?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Remove',
			danger: true,
			onConfirm: async () => {
				try {
					await contentFilterStore.unallowDomain(networkId, domain);
					uiStore.success(`"${domain}" removed from the allow list`);
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to remove domain');
				}
			}
		});
	}

	function requestBlock() {
		const domain = blockDomainValue.trim();
		if (!isValidContentFilterDomain(domain)) {
			uiStore.error('Enter a bare hostname (no scheme or path), not an IP address.');
			return;
		}
		uiStore.confirm({
			title: 'Block domain',
			message: `Add "${domain}" to the network-wide block list?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Block',
			onConfirm: async () => {
				try {
					await contentFilterStore.blockDomain(networkId, domain);
					blockDomainValue = '';
					uiStore.success(`"${domain}" added to the block list`);
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to block domain');
				}
			}
		});
	}

	function requestUnblock(entry: unknown) {
		const domain = domainLabel(entry);
		uiStore.confirm({
			title: 'Remove blocked domain',
			message: `Remove "${domain}" from the network-wide block list?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Remove',
			danger: true,
			onConfirm: async () => {
				try {
					await contentFilterStore.unblockDomain(networkId, domain);
					uiStore.success(`"${domain}" removed from the block list`);
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to remove domain');
				}
			}
		});
	}
</script>

{#snippet domainList(kind: 'allow' | 'block', entries: unknown[])}
	<section class="stack-sm" aria-labelledby="filter-{kind}-heading">
		<h3 id="filter-{kind}-heading" class="t-eyebrow">
			{kind === 'allow' ? 'Allow list' : 'Block list'}
		</h3>
		<ExperimentalGate>
			<form
				class="input-group"
				onsubmit={(e) => (e.preventDefault(), kind === 'allow' ? requestAllow() : requestBlock())}
			>
				{#if kind === 'allow'}
					<input
						class="input"
						type="text"
						bind:value={allowDomainValue}
						disabled={cardState.applying}
						placeholder="example.com"
						aria-label="Domain to allow"
					/>
				{:else}
					<input
						class="input"
						type="text"
						bind:value={blockDomainValue}
						disabled={cardState.applying}
						placeholder="example.com"
						aria-label="Domain to block"
					/>
				{/if}
				<Button
					type="submit"
					variant="primary"
					disabled={cardState.applying ||
						!(kind === 'allow' ? allowDomainValue : blockDomainValue).trim()}
				>
					{kind === 'allow' ? 'Allow' : 'Block'}
				</Button>
			</form>
			<SafetyTag kind="unverified" />
		</ExperimentalGate>
		{#if entries.length === 0}
			<p class="text-muted text-sm">
				{kind === 'allow' ? 'No domains allowed.' : 'No domains blocked.'}
			</p>
		{:else}
			<ul class="setting-list domain-list">
				{#each entries as entry, i (i)}
					<li class="setting-row">
						<span class="mono">{domainLabel(entry)}</span>
						<ExperimentalGate silent>
							<Button
								size="sm"
								variant="danger-outline"
								onclick={() => (kind === 'allow' ? requestUnallow(entry) : requestUnblock(entry))}
								disabled={cardState.applying}
							>
								Remove
							</Button>
						</ExperimentalGate>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/snippet}

<Card title="Content filter" meta="Domains allowed or blocked for every device">
	{#if cardState.premiumRequired}
		<div class="locked" role="note">
			<span class="icon"><Icon name="lock" size={20} /></span>
			<p>
				<strong>Content filtering requires eero Plus/Secure</strong><br />
				Upgrade the network's subscription to unlock this card.
			</p>
		</div>
	{:else if cardState.loading && cardState.allowedList.length === 0 && cardState.blockedList.length === 0}
		<Skeleton variant="card" height="160px" />
	{:else if cardState.error}
		<ErrorState message={cardState.error} onRetry={load} />
	{:else}
		<div class="stack">
			{@render domainList('allow', cardState.allowedList)}
			{@render domainList('block', cardState.blockedList)}
		</div>
	{/if}
</Card>

<style>
	.domain-list {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.locked p {
		margin: 0;
	}
</style>
