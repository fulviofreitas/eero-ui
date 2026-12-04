<script lang="ts">
	import { shellInventory } from '#lib/components/shell/inventory.js';
	import { onMount, onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { api } from '$api/client';
	import type { EeroDetail } from '$api/types';
	import { uiStore, selectedNetworkId } from '$stores';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import DetailHeader from '$components/common/DetailHeader.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Button from '$components/common/Button.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Dropdown from '$components/common/Dropdown.svelte';
	import Icon from '$components/common/Icon.svelte';
	import RenameModal from '$components/common/RenameModal.svelte';
	import PremiumGroup from '$components/common/PremiumGroup.svelte';
	import { eeroRole, eeroStatusKey } from '$components/eero/mesh-quality';
	import { experimentalWrites } from '#lib/stores/entitlements.js';
	import EeroStatusClientsCard from '#lib/components/eero/EeroStatusClientsCard.svelte';
	import EeroNetworkHardwareCard from '#lib/components/eero/EeroNetworkHardwareCard.svelte';
	import EeroPerformanceHistoryCard from '#lib/components/eero/EeroPerformanceHistoryCard.svelte';
	import EeroRadiosCard from '#lib/components/eero/EeroRadiosCard.svelte';
	import EeroPortsCard from '#lib/components/eero/EeroPortsCard.svelte';
	import EeroActionsCard from '#lib/components/eero/EeroActionsCard.svelte';
	import EeroConnectionsCard from '#lib/components/eero/EeroConnectionsCard.svelte';
	import DataUsageMiniCard from '#lib/components/common/DataUsageMiniCard.svelte';
	import TechnicalCard from '$components/common/TechnicalCard.svelte';
	import PremiumGate from '$components/common/PremiumGate.svelte';

	let eero = $state<EeroDetail | null>(null);
	let loading = $state(true);
	let error: string | null = $state(null);
	let actionLoading = $state(false);
	let lastNetworkId: string | null = $state(null);
	/** Last confirmed brightness - the rollback target if a debounced commit fails. */
	let confirmedLedBrightness: number | null = null;
	let ledBrightnessTimer: ReturnType<typeof setTimeout> | null = null;
	const LED_BRIGHTNESS_DEBOUNCE_MS = 300;

	let eeroId = $derived(page.params.id);
	let showRenameModal = $state(false);
	let updatedAt = $state<Date | null>(null);
	let eeroName = $derived(eero?.location || eero?.model || 'Unknown');
	let subtitle = $derived(
		eero
			? [
					eero.model,
					eero.mac_address,
					updatedAt
						? `updated ${updatedAt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
						: null
				]
					.filter(Boolean)
					.join(' · ')
			: ''
	);

	// The rename dialog closes if the experimental-writes gate turns off mid-edit.
	$effect(() => {
		if (!$experimentalWrites) showRenameModal = false;
	});

	function handleRenameSubmit(name: string) {
		showRenameModal = false;
		handleSetLocation(name);
	}

	onMount(async () => {
		lastNetworkId = $selectedNetworkId;
		await fetchEero();
	});

	async function fetchEero(refresh = false) {
		if (!eeroId) {
			error = 'Invalid eero ID';
			loading = false;
			return;
		}

		// Stale-while-revalidate: keep the previous `eero` on screen while this
		// refetch is in flight rather than blanking the page.
		loading = true;
		error = null;
		try {
			const result = await api.eeros.get(eeroId, refresh);
			eero = result;
			updatedAt = new Date();
		} catch (err) {
			console.error('Failed to load eero:', err);
			error = err instanceof Error ? err.message : 'Failed to load eero details';
		} finally {
			loading = false;
		}
	}

	async function handleReboot() {
		if (!eero?.id) return;

		const eeroName = eero.location || eero.model || 'Eero';

		uiStore.confirm({
			title: 'Reboot Eero',
			message: `Are you sure you want to reboot "${eeroName}"? This will temporarily disconnect all devices connected to this node.`,
			confirmText: 'Reboot',
			danger: true,
			onConfirm: async () => {
				actionLoading = true;
				try {
					const result = await api.eeros.reboot(eero!.id);
					if (result.success) {
						uiStore.success(`${eeroName} is rebooting. It will be back online in a few minutes.`);
					}
				} catch (err) {
					console.error('Failed to reboot eero:', err);
					uiStore.error('Failed to reboot eero');
				} finally {
					actionLoading = false;
				}
			}
		});
	}

	async function handleToggleLed() {
		if (!eero?.id) return;

		const newState = !eero.led_on;
		actionLoading = true;

		try {
			// Optimistic update
			eero = { ...eero, led_on: newState };

			const result = await api.eeros.setLed(eero.id, newState);
			if (result.success) {
				uiStore.success(`LED ${newState ? 'turned on' : 'turned off'}`);
			}
		} catch (err) {
			console.error('Failed to toggle LED:', err);
			// Rollback
			eero = { ...eero, led_on: !newState };
			uiStore.error('Failed to toggle LED');
		} finally {
			actionLoading = false;
		}
	}

	/**
	 * LED brightness slider. Verified write -
	 * optimistic on every drag tick for a responsive slider, but only
	 * committed to the API once 300ms have passed with no further input
	 * (debounced), so dragging across the whole range does not fire a PUT
	 * per pixel. The commit reconciles against the backend's read-back
	 * (which can legitimately differ slightly from the requested value) and
	 * rolls back to the last confirmed value on failure.
	 */
	function handleSetLedBrightness(brightness: number) {
		if (!eero?.id) return;
		if (confirmedLedBrightness === null) confirmedLedBrightness = eero.led_brightness;

		// Optimistic - immediate visual feedback while dragging.
		eero = { ...eero, led_brightness: brightness };

		if (ledBrightnessTimer) clearTimeout(ledBrightnessTimer);
		const eeroId = eero.id;
		ledBrightnessTimer = setTimeout(async () => {
			try {
				const result = await api.eeros.setLedBrightness(eeroId, brightness);
				confirmedLedBrightness = result.led_brightness ?? brightness;
				if (eero) {
					eero = { ...eero, led_brightness: confirmedLedBrightness };
				}
			} catch (err) {
				console.error('Failed to set LED brightness:', err);
				if (eero) {
					eero = { ...eero, led_brightness: confirmedLedBrightness };
				}
				uiStore.error('Failed to set LED brightness');
			}
		}, LED_BRIGHTNESS_DEBOUNCE_MS);
	}

	onDestroy(() => {
		if (ledBrightnessTimer) clearTimeout(ledBrightnessTimer);
	});

	/**
	 * Rename the eero's descriptive location label. Unverified write - pessimistic, behind
	 * a `ConfirmDialog` naming "not verified end-to-end". Updates this
	 * page's own `eero` state on success; there is no dedicated eeros-list
	 * store to sync (the eeros list route fetches directly via `api.eeros.list`).
	 */
	function handleSetLocation(location: string) {
		if (!eero?.id) return;
		const eeroId = eero.id;

		uiStore.confirm({
			title: 'Rename Eero',
			message: `Rename this eero to "${location}"?`,
			details: ['This action is not verified end-to-end against the eero cloud.'],
			confirmText: 'Rename',
			onConfirm: async () => {
				actionLoading = true;
				try {
					const result = await api.eeros.setLocation(eeroId, location);
					if (!result.changed) {
						uiStore.info('No changes to apply.');
						return;
					}
					if (eero) {
						eero = { ...eero, location: result.location ?? location };
					}
					void shellInventory.refresh();
					uiStore.success(`Eero renamed to "${result.location ?? location}"`);
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to rename eero');
				} finally {
					actionLoading = false;
				}
			}
		});
	}

	// React to network changes
	$effect(() => {
		if ($selectedNetworkId && $selectedNetworkId !== lastNetworkId && lastNetworkId !== null) {
			lastNetworkId = $selectedNetworkId;
			fetchEero(true);
		}
	});
</script>

<!--
  Eero detail

  Header (Rename, Reboot, More), then one grid of standard cards: Status / Connected clients /
  Network, Hardware / Lights / History, System / Wi-Fi radios / IPv6 addresses, Connections (a
  height-capped table) and Ethernet ports; then Data usage (eero Plus), Technical, and the
  Danger zone (Reboot, node action). Writes keep their class:
  LED and brightness are verified and optimistic; rename, port and node actions are unverified,
  gated on the experimental-writes flag and confirmed; reboot is confirmed.
-->
<svelte:head><title>{eero?.location || eero?.model || 'Eero'} | Eero Dashboard</title></svelte:head>

{#if loading && !eero}
	<Skeleton variant="card" height="96px" />
	<div class="grid">
		<div class="span-4"><Skeleton variant="card" height="200px" /></div>
		<div class="span-4"><Skeleton variant="card" height="200px" /></div>
		<div class="span-4"><Skeleton variant="card" height="200px" /></div>
	</div>
{:else if error}
	<ErrorState
		title="Could not load this eero"
		message={error}
		onRetry={() => fetchEero(true)}
		retryLabel="Try again"
	/>
{:else if eero}
	<DetailHeader title={eeroName} {subtitle}>
		{#snippet status()}
			<span class="badge {eero!.is_gateway ? 'badge-info' : 'badge-outline'}">
				{eeroRole(eero!)}
			</span>
			<StatusBadge status={eeroStatusKey(eero!.status)} />
		{/snippet}
		{#snippet actions()}
			{#if $experimentalWrites}
				<Button
					variant="secondary"
					icon="edit"
					onclick={() => (showRenameModal = true)}
					disabled={actionLoading}
				>
					Rename
				</Button>
			{:else}
				<Button
					variant="secondary"
					icon="edit"
					disabled
					aria-describedby="eero-rename-reason"
					title="Disabled by operator"
				>
					Rename
				</Button>
				<span class="sr-only" id="eero-rename-reason">
					Disabled by operator: set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable.
				</span>
			{/if}
			<Button
				variant="danger-outline"
				icon="refresh"
				onclick={handleReboot}
				loading={actionLoading}
			>
				Reboot
			</Button>
			<Dropdown
				label="More actions"
				items={[
					{ id: 'refresh', label: 'Refresh', icon: 'refresh', onSelect: () => fetchEero(true) }
				]}
				triggerClass="btn btn-secondary dropdown-trigger"
			>
				{#snippet trigger()}
					<Icon name="more-vertical" size={16} /> More
				{/snippet}
			</Dropdown>
		{/snippet}
	</DetailHeader>

	<div class="grid">
		<EeroStatusClientsCard {eero} />
		<EeroNetworkHardwareCard
			{eero}
			loading={actionLoading}
			onToggleLed={handleToggleLed}
			onSetLedBrightness={handleSetLedBrightness}
		/>
		<EeroPerformanceHistoryCard {eero} />
		<EeroRadiosCard {eero} />
		<EeroConnectionsCard eeroId={eero.id} />
		<EeroPortsCard eeroId={eero.id} ports={eero.ethernet_ports} />
	</div>

	{#if $selectedNetworkId}
		<PremiumGroup>
			<PremiumGate feature="Data usage">
				<div class="span-12">
					<DataUsageMiniCard
						networkId={$selectedNetworkId}
						entity="eero"
						entityId={eero.id}
						title="Data usage"
					/>
				</div>
			</PremiumGate>
		</PremiumGroup>
	{/if}

	<TechnicalCard
		ids={[
			{ label: 'Eero ID', value: eero.id },
			{ label: 'Network ID', value: $selectedNetworkId }
		]}
		apiUrl={eero.url}
	/>

	<EeroActionsCard
		eeroId={eero.id}
		name={eeroName}
		isGateway={eero.is_gateway}
		loading={actionLoading}
		onReboot={handleReboot}
	/>

	{#if $experimentalWrites}
		<RenameModal
			open={showRenameModal}
			title="Rename Eero"
			label="Location"
			initialValue={eero.location ?? ''}
			onClose={() => (showRenameModal = false)}
			onSubmit={handleRenameSubmit}
		/>
	{/if}
{/if}
