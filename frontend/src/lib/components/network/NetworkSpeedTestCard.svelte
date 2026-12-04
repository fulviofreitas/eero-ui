<!--
  NetworkSpeedTestCard

  Diagnostics: the latest speed test and the Run test action (the one primary action here).
  While a test runs, the button keeps its label with a spinner and a progress line counts up to
  the 90 s ceiling.
-->
<script lang="ts">
	import type { SpeedTestResult } from '$api/types';
	import Button from '$components/common/Button.svelte';
	import Card from '$components/common/Card.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';

	interface Props {
		speedTest: SpeedTestResult | null;
		loading: boolean;
		elapsedSeconds: number;
		/** Set once a run fails or times out (see stores/networks.ts's SpeedTestState.error). */
		error?: string | null;
		onRunTest: () => void;
		class?: string;
	}

	let {
		speedTest,
		loading,
		elapsedSeconds,
		error = null,
		onRunTest,
		class: className
	}: Props = $props();

	const MAX_SECONDS = 90;
	const uid = $props.id();
	const progressId = `speed-progress-${uid}`;

	function formatSpeed(mbps: number | null): string {
		return mbps === null || mbps === undefined ? '—' : mbps.toFixed(1);
	}

	function formatDate(dateStr: string | null): string {
		if (!dateStr) return '—';
		return new Date(dateStr).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
	}

	let hasResult = $derived(!!speedTest && !!(speedTest.download_mbps || speedTest.upload_mbps));
</script>

<Card title="Speed test" meta="Measured by the gateway eero" class={className}>
	{#snippet actions()}
		<Button variant="primary" icon="play" onclick={onRunTest} {loading}>
			{loading ? 'Running…' : 'Run test'}
		</Button>
	{/snippet}

	<div class="stack">
		{#if loading}
			<div class="stack-sm">
				<div class="row-between">
					<span class="t-label" id={progressId}>
						Running · {Math.min(elapsedSeconds, MAX_SECONDS)} s of up to {MAX_SECONDS} s
					</span>
					<span class="t-meta">Keep this page open</span>
				</div>
				<progress
					class="speed-progress"
					max={MAX_SECONDS}
					value={Math.min(elapsedSeconds, MAX_SECONDS)}
					aria-labelledby={progressId}
				></progress>
			</div>
		{:else if error}
			<p class="field-error" role="alert">{error}</p>
		{/if}

		{#if hasResult && speedTest}
			<div class="row speed-stats">
				<div class="stat">
					<span class="stat-label">Download</span>
					<span class="t-stat">
						{formatSpeed(speedTest.download_mbps)}<span class="t-stat-unit"> Mbps</span>
					</span>
				</div>
				<div class="stat">
					<span class="stat-label">Upload</span>
					<span class="t-stat">
						{formatSpeed(speedTest.upload_mbps)}<span class="t-stat-unit"> Mbps</span>
					</span>
				</div>
			</div>
			{#if speedTest.timestamp}
				<p class="t-meta">Last tested · {formatDate(speedTest.timestamp)}</p>
			{/if}
		{:else if !loading}
			<EmptyState
				compact
				icon="bar-chart"
				title="No speed test yet"
				description="Run a test to measure this network's download and upload speed."
			/>
		{/if}
	</div>
</Card>

<style>
	.speed-stats {
		gap: var(--space-8);
	}

	.speed-progress {
		width: 100%;
		height: 6px;
		accent-color: var(--series-1);
	}
</style>
