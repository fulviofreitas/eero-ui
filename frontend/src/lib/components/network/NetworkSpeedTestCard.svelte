<!--
  NetworkSpeedTestCard

  The one speed-test card, on the Dashboard (through dashboard/SpeedTestCard) and on the
  network's Diagnostics section: the latest download and upload (series colours, never status
  colours), when it was last tested, and a Run test action in the card header. While a test
  runs, the button keeps its label with a spinner and a progress line counts up to the 90 s
  ceiling; the last result stays visible underneath. With `historyHref` the footer links to the
  full history.

  Run test is a verified write (no confirm); the page owns the handler.
-->
<script lang="ts">
	import type { SpeedTestResult } from '$api/types';
	import Button from '$components/common/Button.svelte';
	import Card from '$components/common/Card.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import Icon from '$components/common/Icon.svelte';
	import { formatMbpsValue } from '#lib/utils/format-rate.js';
	import { formatShortDateTime } from '#lib/utils/format-datetime.js';

	interface Props {
		speedTest: SpeedTestResult | null;
		loading: boolean;
		/** Whole seconds elapsed since the run started (see stores/networks.ts's speedTestFor). */
		elapsedSeconds?: number;
		/** Set once a run fails or times out (see stores/networks.ts's SpeedTestState.error). */
		error?: string | null;
		onRunTest: () => void;
		/** Link to the full speed test history, shown in the card footer. */
		historyHref?: string;
		class?: string;
	}

	let {
		speedTest,
		loading,
		elapsedSeconds = 0,
		error = null,
		onRunTest,
		historyHref,
		class: className
	}: Props = $props();

	const MAX_SECONDS = 90;
	// A script string keeps its leading space; Svelte trims one written at a tag's edge, even as &#32;.
	const rateUnit = ' Mbps';
	const uid = $props.id();
	const progressId = `speed-progress-${uid}`;

	let hasResult = $derived(
		!!speedTest && (speedTest.download_mbps != null || speedTest.upload_mbps != null)
	);

	let lastTested = $derived.by(() => {
		if (!speedTest?.timestamp) return null;
		const parts = [`Last tested ${formatShortDateTime(speedTest.timestamp)}`];
		if (speedTest.latency_ms != null) parts.push(`latency ${Math.round(speedTest.latency_ms)} ms`);
		return parts.join(' · ');
	});

	let elapsed = $derived(Math.min(elapsedSeconds, MAX_SECONDS));
</script>

{#snippet footer()}
	<a href={historyHref} class="t-meta row">
		Speed test history<Icon name="chevron-right" size={14} />
	</a>
{/snippet}

<Card
	title="Speed test"
	meta="Measured by the gateway eero"
	class={className}
	footer={historyHref ? footer : undefined}
>
	{#snippet actions()}
		<Button variant="secondary" size="sm" icon="play" onclick={onRunTest} {loading}>
			Run test
		</Button>
	{/snippet}

	{#if loading}
		<div class="stack-sm">
			<div class="row-between">
				<span class="t-label" id={progressId} role="status">
					Running · {elapsed} s of up to {MAX_SECONDS} s
				</span>
				<span class="t-meta">Keep this page open</span>
			</div>
			<progress
				class="speed-progress"
				max={MAX_SECONDS}
				value={elapsed}
				aria-labelledby={progressId}
			></progress>
		</div>
	{:else if error}
		<p class="field-error" role="alert">{error}</p>
	{/if}

	{#if hasResult && speedTest}
		<div class="speed-stats">
			<div class="stat">
				<span class="stat-label">
					<span class="series-download"><Icon name="download" size={16} /></span>Download
				</span>
				<span class="t-stat">
					{formatMbpsValue(speedTest.download_mbps)}<span class="t-stat-unit">{rateUnit}</span>
				</span>
			</div>
			<div class="stat">
				<span class="stat-label">
					<span class="series-upload"><Icon name="arrow-up" size={16} /></span>Upload
				</span>
				<span class="t-stat">
					{formatMbpsValue(speedTest.upload_mbps)}<span class="t-stat-unit">{rateUnit}</span>
				</span>
			</div>
		</div>
		{#if lastTested}
			<p class="t-meta">{lastTested}</p>
		{/if}
	{:else if !loading}
		<EmptyState
			compact
			icon="bar-chart"
			title="No speed test yet"
			description="Run a test to measure this network's download and upload speed."
		/>
	{/if}
</Card>

<style>
	.speed-stats {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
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

	.speed-progress {
		width: 100%;
		height: 6px;
		accent-color: var(--series-1);
	}
</style>
