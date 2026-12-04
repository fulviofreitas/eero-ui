<!--
  SpeedTestCard

  Dashboard speed test: the latest download and upload (series colours, never status colours),
  a Run test action, and a link to the history on the network's Diagnostics section.
-->
<script lang="ts">
	import type { NetworkDetail, SpeedTestResult } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import Button from '$components/common/Button.svelte';
	import Icon from '$components/common/Icon.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import { formatShortDateTime } from '#lib/utils/format-datetime.js';

	interface Props {
		network: NetworkDetail;
		/** Best available result; when omitted the card falls back to `network.speed_test`. */
		speedTest?: SpeedTestResult | null;
		loading: boolean;
		/** Whole seconds elapsed since the run started (see stores/networks.ts's speedTestFor). */
		elapsedSeconds?: number;
		/** Set once a run fails or times out. */
		error?: string | null;
		onRunTest: () => void;
		class?: string;
	}

	let {
		network,
		speedTest = undefined,
		loading,
		elapsedSeconds = 0,
		error = null,
		onRunTest,
		class: className
	}: Props = $props();

	// The page hands in the best available result (poll result, then the network detail, then
	// the latest history entry); `network.speed_test` stays the fallback.
	let result = $derived(speedTest === undefined ? network.speed_test : speedTest);

	function mbps(value: number | null | undefined): string | null {
		return value ? value.toFixed(value >= 100 ? 0 : 1) : null;
	}

	let download = $derived(mbps(result?.download_mbps));
	let upload = $derived(mbps(result?.upload_mbps));
	let hasResult = $derived(download !== null || upload !== null);

	let meta = $derived.by(() => {
		if (!result?.timestamp) return undefined;
		const parts = [`Last run ${formatShortDateTime(result.timestamp)}`];
		if (result.latency_ms) parts.push(`latency ${result.latency_ms} ms`);
		return parts.join(' · ');
	});
</script>

<Card title="Speed test" {meta} class={className}>
	{#snippet actions()}
		<Button size="sm" icon="play" onclick={onRunTest} {loading}>Run test</Button>
	{/snippet}
	{#if loading}
		<p class="t-meta" role="status">Running… {elapsedSeconds}s (this can take up to 90 seconds)</p>
		<progress
			class="speed-test-progress"
			max={90}
			value={Math.min(elapsedSeconds, 90)}
			aria-label="Speed test progress"
			aria-valuenow={Math.min(elapsedSeconds, 90)}
			aria-valuemin={0}
			aria-valuemax={90}
		></progress>
	{:else if error}
		<p class="field-error" role="alert">{error}</p>
	{:else if hasResult}
		<div class="speed-results">
			<div class="stat">
				<span class="stat-label">
					<span class="series-download"><Icon name="download" size={16} /></span>Download
				</span>
				<span class="t-stat">{download ?? '—'}<span class="t-stat-unit">&nbsp;Mbps</span></span>
			</div>
			<div class="stat">
				<span class="stat-label">
					<span class="series-upload"><Icon name="arrow-up" size={16} /></span>Upload
				</span>
				<span class="t-stat">{upload ?? '—'}<span class="t-stat-unit">&nbsp;Mbps</span></span>
			</div>
		</div>
	{:else}
		<EmptyState
			compact
			icon="bar-chart"
			title="No speed test yet"
			description="Run a test to see your network speed."
		/>
	{/if}
	<a href="/network/{network.id}/diagnostics" class="t-meta row">
		Speed test history<Icon name="chevron-right" size={14} />
	</a>
</Card>

<style>
	.speed-results {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-4);
	}

	.series-download {
		display: inline-flex;
		color: var(--series-download);
	}

	.series-upload {
		display: inline-flex;
		color: var(--series-upload);
	}

	.speed-test-progress {
		width: 100%;
		accent-color: var(--color-accent);
	}
</style>
