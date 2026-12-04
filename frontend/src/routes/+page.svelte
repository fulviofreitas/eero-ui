<!--
  Dashboard

  Status strip (Internet, Devices, Eeros, Profiles: linked stat cards whose numbers come from
  the same stores as their pages), speed test and connected clients, eero health and device
  insights. Data fetching and composition only; the cards live in lib/components/dashboard.
  Skeleton-first loading with stale-while-revalidate.
-->
<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { api } from '$api/client';
	import type { NetworkDetail, EeroSummary, ProfileSummary, DeviceSummary } from '$api/types';
	import {
		devicesStore,
		deviceCounts,
		uiStore,
		selectedNetworkId,
		networksStore,
		speedTestFor,
		speedTestHistoryStore,
		countDevicesInProfiles
	} from '$stores';
	import PageHeader from '$components/common/PageHeader.svelte';
	import Button from '$components/common/Button.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import ClientCountChart from '#lib/components/charts/ClientCountChart.svelte';
	import StatCard from '#lib/components/dashboard/StatCard.svelte';
	import SpeedTestCard from '#lib/components/dashboard/SpeedTestCard.svelte';
	import DeviceInsightsSection from '#lib/components/dashboard/DeviceInsightsSection.svelte';
	import EeroHealthSection from '#lib/components/dashboard/EeroHealthSection.svelte';
	import { eeroStatusKey } from '$components/eero/mesh-quality';
	import { seriesToken } from '#lib/charts/defaults.js';

	let network = $state<NetworkDetail | null>(null);
	let eeros: EeroSummary[] = $state([]);
	let profiles: ProfileSummary[] = $state([]);
	let loading = $state(true);
	let updatedAt = $state<Date | null>(null);
	let speedTestLoading = $state(false);
	let lastNetworkId: string | null = $state(null);
	// `speedTestFor` always returns a store (falling back to its own defaultSpeedTestState when
	// the id has no entry yet), so a placeholder id when no network is selected is safe - it just
	// resolves to the same "not running, no result" default and keeps every consumer below
	// non-nullable instead of needing a `speedTestProgress ? ... : ...` guard at each read.
	let speedTestProgress = $derived.by(() => speedTestFor(network?.id ?? '__no-network__'));

	// Bug-fix follow-up (6.0.0): the best available result for the Speed Test card - the
	// poll result of a run on this page, else the network detail's own value, else the latest
	// history entry (loaded alongside the network so a reload shows the last test too).
	let effectiveSpeedTest = $derived(
		$speedTestProgress.result ?? network?.speed_test ?? $speedTestHistoryStore.results[0] ?? null
	);

	onMount(async () => {
		lastNetworkId = $selectedNetworkId;
		await Promise.all([loadNetworkData(), devicesStore.fetch()]);
	});

	async function loadNetworkData() {
		// Stale-while-revalidate: keep showing the previous `network`/`eeros`/`profiles` while
		// this refetch is in flight rather than blanking the page.
		loading = true;
		try {
			let networkId = $selectedNetworkId;
			if (!networkId) {
				// Fallback: get first network
				const networks = await api.networks.list();
				networkId = networks[0]?.id ?? null;
			}
			if (!networkId) return;

			// Speed-test history is fetched alongside so the Speed Test card can show the last
			// result even when the network detail carries none (bug-fix follow-up, 6.0.0).
			void speedTestHistoryStore.fetch(networkId, 10);

			// WP9 perf (plan § 6.1): these three reads are independent of each other (eeros/
			// profiles are scoped server-side to the already-selected network, not to the
			// `network` detail response), so fetch them concurrently instead of one at a time.
			// Each result is handled individually so one failure doesn't blank the other cards.
			const [networkResult, eerosResult, profilesResult] = await Promise.allSettled([
				api.networks.get(networkId),
				api.eeros.list(),
				api.profiles.list()
			]);

			if (networkResult.status === 'fulfilled') {
				network = networkResult.value;
			} else {
				console.error('Failed to load network:', networkResult.reason);
			}
			if (eerosResult.status === 'fulfilled') {
				eeros = eerosResult.value;
			} else {
				console.error('Failed to load eeros:', eerosResult.reason);
			}
			if (profilesResult.status === 'fulfilled') {
				profiles = profilesResult.value;
			} else {
				console.error('Failed to load profiles:', profilesResult.reason);
			}
		} catch (_error) {
			console.error('Failed to load network data:', _error);
		} finally {
			loading = false;
			updatedAt = new Date();
		}
	}

	function refresh() {
		void loadNetworkData();
		void devicesStore.fetch(true);
	}

	// NOTE (6.0 revamp, frontend SME): `POST /speedtest` now only starts the
	// test (202, no result) - the result is fetched separately by polling
	// history (plan decision 4). Routed through `networksStore.runSpeedTest`,
	// the same helper the network detail page uses, rather than duplicating
	// the poll loop here.
	/** Cancelled on unmount (REVIEWER finding, Medium) so an in-flight poll loop stops immediately rather than leaking past navigation. */
	let speedTestController: AbortController | null = null;

	onDestroy(() => {
		speedTestController?.abort();
	});

	async function runSpeedTest() {
		if (!network) return;

		speedTestController?.abort();
		const controller = new AbortController();
		speedTestController = controller;

		speedTestLoading = true;
		uiStore.info('Starting speed test... this can take up to 90 seconds.');

		try {
			const result = await networksStore.runSpeedTest(network.id, { signal: controller.signal });
			network = { ...network, speed_test: result };
			uiStore.success('Speed test completed!');
			void speedTestHistoryStore.fetch(network.id, 10);
		} catch (error) {
			const isAbort = error instanceof Error && error.name === 'AbortError';
			const isSuperseded = error instanceof Error && error.message.includes('superseded');
			if (!isAbort && !isSuperseded) {
				uiStore.error('Speed test failed. Please try again.');
			}
		} finally {
			if (speedTestController === controller) {
				speedTestLoading = false;
			}
		}
	}

	// React to network changes
	$effect(() => {
		if ($selectedNetworkId && $selectedNetworkId !== lastNetworkId && lastNetworkId !== null) {
			lastNetworkId = $selectedNetworkId;
			loadNetworkData();
			devicesStore.fetch(true);
		}
	});
	// Profiles: each currently known device counts once (decision 4), so the figure can never
	// exceed the Devices card's total.
	let devicesInProfiles = $derived(countDevicesInProfiles(profiles, $devicesStore.devices));
	let pausedProfiles = $derived(profiles.filter((p) => p.paused));

	let eerosOnline = $derived(eeros.filter((e) => eeroStatusKey(e.status) === 'online').length);
	let gatewayName = $derived(eeros.find((e) => e.is_gateway)?.location ?? null);
	let firmware = $derived(
		eeros.find((e) => e.is_gateway)?.firmware_version ?? eeros[0]?.firmware_version ?? null
	);
	let hasUpdate = $derived(network?.updates?.has_update === true);

	let headerMeta = $derived(
		[
			network?.name,
			updatedAt
				? `updated ${updatedAt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
				: null
		]
			.filter(Boolean)
			.join(' · ')
	);

	// Insights use the data series tokens (never status colours).
	let connectionTypeData = $derived([
		{
			label: 'Wireless',
			value: $deviceCounts.wireless,
			color: seriesToken(1),
			css: 'var(--series-1)'
		},
		{ label: 'Wired', value: $deviceCounts.wired, color: seriesToken(4), css: 'var(--series-4)' }
	]);
	let wifiBandData = $derived([
		{
			label: '2.4 GHz',
			value: $deviceCounts.freq24,
			color: seriesToken(2),
			css: 'var(--series-2)'
		},
		{ label: '5 GHz', value: $deviceCounts.freq5, color: seriesToken(1), css: 'var(--series-1)' },
		{ label: '6 GHz', value: $deviceCounts.freq6, color: seriesToken(3), css: 'var(--series-3)' }
	]);
	// Top manufacturers among connected devices.
	let topManufacturers = $derived.by(() => {
		// Plain Map for an intermediate computation (not reactive state).
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const counts = new Map<string, number>();
		for (const d of $devicesStore.devices as DeviceSummary[]) {
			if (d.connected && d.manufacturer) {
				counts.set(d.manufacturer, (counts.get(d.manufacturer) ?? 0) + 1);
			}
		}
		return Array.from(counts, ([label, value]) => ({ label, value }))
			.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
			.slice(0, 5);
	});
</script>

<svelte:head>
	<title>Dashboard | Eero Dashboard</title>
</svelte:head>

<PageHeader title="Dashboard" meta={headerMeta || undefined}>
	{#snippet actions()}
		<Button icon="refresh" onclick={refresh} loading={loading && !!network}>Refresh</Button>
	{/snippet}
</PageHeader>

{#if loading && !network}
	<section class="grid stats" aria-label="Network summary" aria-busy="true">
		{#each [0, 1, 2, 3] as i (i)}
			<div class="span-3"><Skeleton variant="card" height="150px" /></div>
		{/each}
	</section>
{:else if network}
	<section class="grid stats" aria-label="Network summary">
		<StatCard label="Internet" icon="globe" href="/network/{network.id}">
			{#snippet value()}
				{@const online = network?.status === 'online'}
				<span class="status status-lg {online ? 'status-success' : 'status-danger'}">
					<span class="dot"></span>{online ? 'Online' : 'Offline'}
				</span>
			{/snippet}
			{#snippet meta()}
				{network?.isp_name || '—'}{#if network?.public_ip}&nbsp;·&#32;<span class="mono">
						{network.public_ip}
					</span>{/if}
			{/snippet}
			{#snippet badges()}
				{#if network?.ipv6_upstream}<span class="badge">IPv6</span>{/if}
				{#if network?.wpa3}<span class="badge">WPA3</span>{/if}
				{#if network?.band_steering}<span class="badge">Band steering</span>{/if}
				{#if network?.sqm}<span class="badge">SQM</span>{/if}
				{#if gatewayName}<span class="badge">Gateway: {gatewayName}</span>{/if}
			{/snippet}
		</StatCard>

		<StatCard
			label="Devices"
			icon="devices"
			href="/devices"
			meta="{$deviceCounts.connected} connected · {$deviceCounts.disconnected} offline · {$deviceCounts.blocked} blocked"
		>
			{#snippet value()}
				<span class="t-stat">
					{$deviceCounts.connected}<span class="t-stat-unit">{` / ${$deviceCounts.total}`}</span>
				</span>
			{/snippet}
			{#snippet badges()}
				<span class="badge">Wireless {$deviceCounts.wireless}</span>
				<span class="badge">Wired {$deviceCounts.wired}</span>
			{/snippet}
		</StatCard>

		<StatCard
			label="Eeros"
			icon="eeros"
			href="/eeros"
			meta={[firmware ? `Firmware ${firmware}` : null, hasUpdate ? 'update available' : null]
				.filter(Boolean)
				.join(' · ') || undefined}
		>
			{#snippet value()}
				<span class="t-stat">
					{eerosOnline}<span class="t-stat-unit">{` / ${eeros.length} online`}</span>
				</span>
			{/snippet}
			{#snippet badges()}
				{#if hasUpdate}<span class="badge badge-warning">Update available</span>{/if}
			{/snippet}
		</StatCard>

		<StatCard
			label="Profiles"
			icon="profiles"
			href="/profiles"
			meta="{devicesInProfiles} {devicesInProfiles === 1
				? 'device'
				: 'devices'} in profiles · {pausedProfiles.length} paused"
		>
			{#snippet value()}
				<span class="t-stat">{profiles.length}</span>
			{/snippet}
			{#snippet badges()}
				{#each pausedProfiles as p (p.id ?? p.name)}
					<span class="badge badge-warning">{p.name} paused</span>
				{/each}
			{/snippet}
		</StatCard>
	</section>

	<section class="grid" aria-label="Speed and clients">
		<SpeedTestCard
			class="span-4"
			{network}
			speedTest={effectiveSpeedTest}
			loading={speedTestLoading}
			elapsedSeconds={$speedTestProgress.elapsedSeconds}
			error={$speedTestProgress.error}
			onRunTest={runSpeedTest}
		/>
		<ClientCountChart class="span-8" />
	</section>

	<EeroHealthSection {eeros} />

	<DeviceInsightsSection {connectionTypeData} {wifiBandData} {topManufacturers} />
{:else}
	<EmptyState
		icon="network"
		title="No network data"
		description="The network could not be loaded. Try refreshing."
	>
		{#snippet action()}
			<Button onclick={refresh}>Refresh</Button>
		{/snippet}
	</EmptyState>
{/if}
