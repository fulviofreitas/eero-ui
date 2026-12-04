<!--
  ChannelUtilizationCard

  Network Diagnostics tab card:
  Wi-Fi channel utilisation (`GET /networks/{id}/channel-utilization`) with a
  band selector, an eero selector and a time range. `eero_id` is an integer
  in the backend, distinct from the eero's opaque `id`/`url` string - options
  are built from `api.eeros.list()`, mapping each eero's numeric id from its
  `id` (if numeric) or the trailing digits of its `url`, and omitting any
  eero neither yields a numeric id for (no `eerosStore` exists to reuse; this
  is a plain on-mount fetch, matching `+page.svelte` routes elsewhere).

  A plan limit is not a failure: when the eero cloud answers that the feature needs eero Plus,
  the card shows a neutral locked note without Retry. Retry stays for real errors.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { api } from '$api/client';
	import type { ChannelUtilizationBand, EeroSummary } from '$api/types';
	import {
		channelUtilizationStore,
		type ChannelUtilizationRange
	} from '$stores/channelUtilization';
	import Card from '$components/common/Card.svelte';
	import TimeRangeSelector from '$components/common/TimeRangeSelector.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Icon from '$components/common/Icon.svelte';
	import RecordTable from './RecordTable.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	const rangeOptions: { value: ChannelUtilizationRange; label: string }[] = [
		{ value: '24h', label: '24h' },
		{ value: '7d', label: '7d' },
		{ value: '30d', label: '30d' }
	];

	const bandOptions: { value: ChannelUtilizationBand; label: string }[] = [
		{ value: 'band_2_4GHz', label: '2.4 GHz' },
		{ value: 'band_5GHz_low', label: '5 GHz (low)' },
		{ value: 'band_5GHz_high', label: '5 GHz (high)' },
		{ value: 'band_5GHz_full', label: '5 GHz (full)' },
		{ value: 'band_6GHz', label: '6 GHz' }
	];

	let cu = $derived($channelUtilizationStore);
	let eeroOptions: { value: string; label: string; numericId: number }[] = $state([]);

	/** Numeric backend id from `eero.id` if numeric, else the trailing digits of `eero.url`. */
	function numericIdOf(eero: EeroSummary): number | null {
		const fromId = Number(eero.id);
		if (Number.isFinite(fromId) && String(fromId) === eero.id) return fromId;
		const match = eero.url?.match(/(\d+)\s*$/);
		if (match) {
			const fromUrl = Number(match[1]);
			if (Number.isFinite(fromUrl)) return fromUrl;
		}
		return null;
	}

	async function loadEeroOptions() {
		try {
			const eeros = await api.eeros.list();
			eeroOptions = eeros
				.map((eero) => {
					const numericId = numericIdOf(eero);
					return numericId === null
						? null
						: { value: String(numericId), label: eero.location || eero.model, numericId };
				})
				.filter((o): o is { value: string; label: string; numericId: number } => o !== null);
		} catch {
			// Eero selector is a nice-to-have - a failed list load just leaves it
			// empty; the card still works with band/range alone.
			eeroOptions = [];
		}
	}

	function load(
		range: ChannelUtilizationRange = cu.range,
		band: ChannelUtilizationBand | null = cu.band,
		eeroId: number | null = cu.eeroId
	) {
		channelUtilizationStore.fetch(networkId, { range, band, eeroId });
	}

	function handleBandChange(value: string) {
		load(cu.range, value === '' ? null : (value as ChannelUtilizationBand));
	}

	function handleEeroChange(value: string) {
		load(cu.range, cu.band, value === '' ? null : Number(value));
	}

	// The store keeps only the error message, so a 402 is recognised by the backend's fixed
	// premium message (app/main.py) or the client's own 402 fallback.
	const PLAN_LIMIT = /requires an eero Plus/i;
	let planLimited = $derived(!!cu.error && PLAN_LIMIT.test(cu.error));

	const records = $derived.by((): Record<string, unknown>[] => {
		if (!cu.data) return [];
		// The dict itself may already be a single record, or carry a list under
		// a `series`/`values`/`utilization` key - shape is undocumented upstream.
		for (const key of ['series', 'values', 'utilization', 'data']) {
			const value = cu.data[key];
			if (Array.isArray(value)) {
				return value.filter((v): v is Record<string, unknown> => !!v && typeof v === 'object');
			}
		}
		return [cu.data];
	});

	onMount(() => {
		loadEeroOptions();
		load();
	});
</script>

<Card title="Channel utilisation">
	{#snippet actions()}
		{#if !planLimited}
			<TimeRangeSelector
				options={rangeOptions}
				value={cu.range}
				onChange={(r) => load(r)}
				label="Channel utilisation time range"
			/>
		{/if}
	{/snippet}

	{#if !planLimited}
		<div class="row filters">
			<div class="field">
				<label class="field-label" for="cu-band">Band</label>
				<select
					id="cu-band"
					class="select select-auto"
					value={cu.band ?? ''}
					onchange={(e) => handleBandChange(e.currentTarget.value)}
				>
					<option value="">All bands</option>
					{#each bandOptions as option (option.value)}
						<option value={option.value}>{option.label}</option>
					{/each}
				</select>
			</div>
			{#if eeroOptions.length > 0}
				<div class="field">
					<label class="field-label" for="cu-eero">eero</label>
					<select
						id="cu-eero"
						class="select select-auto"
						value={cu.eeroId === null ? '' : String(cu.eeroId)}
						onchange={(e) => handleEeroChange(e.currentTarget.value)}
					>
						<option value="">All eeros</option>
						{#each eeroOptions as option (option.value)}
							<option value={option.value}>{option.label}</option>
						{/each}
					</select>
				</div>
			{/if}
		</div>
	{/if}

	{#if cu.loading && !cu.data}
		<Skeleton variant="table-rows" rows={3} columns={3} />
	{:else if cu.unavailable}
		<EmptyState compact title="Channel utilisation is not available on this network right now" />
	{:else if planLimited}
		<div class="locked" role="note">
			<Icon name="lock" />
			<span class="locked-text">Channel utilisation needs an eero Plus subscription.</span>
			<span class="badge badge-premium">eero Plus</span>
		</div>
	{:else if cu.error}
		<ErrorState message={cu.error} onRetry={() => load()} />
	{:else}
		<RecordTable
			id="channel-utilisation"
			label="Channel utilisation"
			{records}
			emptyTitle="No channel utilisation data"
		/>
	{/if}
</Card>

<style>
	.locked-text {
		flex: 1;
		min-width: 0;
	}

	.filters {
		flex-wrap: wrap;
		margin-bottom: var(--space-4);
	}
</style>
