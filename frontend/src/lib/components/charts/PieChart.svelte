<!--
  PieChart Component

  Displays data as a donut/pie chart using Chart.js.
  Used for distribution visualizations like connection types, WiFi bands, etc.

  Registration and theme-aware options come from `#lib/charts/defaults`. Previously this
  component passed `var(--color-bg-secondary)` straight into the canvas border colour
  (PieChart.svelte:66 pre-refactor) — canvas cannot parse CSS custom properties, so the border
  silently rendered as nothing. `doughnutChartOptions()`/`readThemeColors()` resolve the token
  to an actual colour via `getComputedStyle` before it reaches Chart.js.
-->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Chart as ChartJS } from 'chart.js';
	import {
		registerCharts,
		doughnutChartOptions,
		readThemeColors,
		onThemeChange
	} from '#lib/charts/defaults.js';
	import Skeleton from '$components/common/Skeleton.svelte';

	registerCharts();

	interface DataItem {
		label: string;
		value: number;
		color: string;
	}

	interface Props {
		title?: string;
		data?: DataItem[];
		loading?: boolean;
		showLegend?: boolean;
		cutout?: string;
		/**
		 * Show `title` above the chart. Off by default: the card header already names the chart,
		 * so `title` stays the accessible name only.
		 */
		showTitle?: boolean;
		/** Text in the middle of the ring, e.g. the total and its unit. */
		centerValue?: string | number;
		centerUnit?: string;
		/** Plot height (CSS length). */
		height?: string;
	}

	let {
		title = '',
		data = [],
		loading = false,
		showLegend = true,
		cutout = '60%',
		showTitle = false,
		centerValue,
		centerUnit,
		height = '200px'
	}: Props = $props();

	let canvasElement: HTMLCanvasElement | null = null;
	let chart: ChartJS | null = null;

	const hasData = $derived(data.length > 0 && data.some((d) => d.value > 0));
	const total = $derived(data.reduce((sum, d) => sum + d.value, 0));

	// A8: accessible label for the canvas, since Chart.js draws to a <canvas> with no text content
	// for assistive tech to read. Built from the same data driving the chart, so it stays in sync.
	const ariaLabel = $derived.by(() => {
		if (!hasData) return `${title}: no data`;
		return `${title}: ${data.map((d) => `${d.label} ${d.value}`).join(', ')}`;
	});

	function createChart(canvas: HTMLCanvasElement) {
		if (chart) {
			chart.destroy();
			chart = null;
		}

		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		const colors = readThemeColors();

		const base = doughnutChartOptions({ cutout, showLegend, colors });

		chart = new ChartJS(ctx, {
			type: 'doughnut',
			data: {
				labels: data.map((d) => d.label),
				datasets: [
					{
						data: data.map((d) => d.value),
						backgroundColor: data.map((d) => d.color),
						borderColor: colors.surface,
						borderWidth: 2,
						hoverOffset: 4
					}
				]
			},
			options: {
				...base,
				plugins: {
					...base.plugins,
					tooltip: {
						...base.plugins?.tooltip,
						callbacks: {
							label: (context) => {
								const value = context.raw as number;
								const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
								return `${context.label}: ${value} (${percentage}%)`;
							}
						}
					}
				}
			}
		});
	}

	function updateChart() {
		if (!chart) return;

		const colors = readThemeColors();
		chart.data.labels = data.map((d) => d.label);
		chart.data.datasets[0].data = data.map((d) => d.value);
		chart.data.datasets[0].backgroundColor = data.map((d) => d.color);
		chart.data.datasets[0].borderColor = colors.surface;
		chart.update('none');
	}

	function handleCanvas(node: HTMLCanvasElement) {
		canvasElement = node;
		createChart(node);

		return {
			destroy() {
				if (chart) {
					chart.destroy();
					chart = null;
				}
				canvasElement = null;
			}
		};
	}

	$effect(() => {
		const _data = data;
		if (chart && canvasElement) {
			updateChart();
		}
	});

	const unsubscribeTheme = onThemeChange(() => updateChart());

	onDestroy(() => {
		unsubscribeTheme();
		if (chart) {
			chart.destroy();
			chart = null;
		}
	});
</script>

<div class="pie-chart">
	{#if title && showTitle}
		<p class="t-label chart-title">{title}</p>
	{/if}

	<div class="chart-container" style:min-height={height} style:height>
		{#if loading && !hasData}
			<Skeleton variant="card" height="100%" />
		{:else if !hasData}
			<div class="chart-empty">
				<span>No data available</span>
			</div>
		{:else}
			<!-- A8: canvas has no implicit role; role="img" + aria-label is the documented MDN
			     pattern for giving a <canvas> chart an accessible name. Svelte's a11y check flags
			     it as a noninteractive-role-on-non-interactive-element false positive. -->
			<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
			<canvas use:handleCanvas role="img" aria-label={ariaLabel}></canvas>
			{#if centerValue !== undefined}
				<span class="chart-center" aria-hidden="true">
					<span class="chart-center-value">{centerValue}</span>
					{#if centerUnit}<span class="chart-center-unit">{centerUnit}</span>{/if}
				</span>
			{/if}
			{#if loading}
				<span class="chart-refreshing" role="status" aria-label="Refreshing chart data">
					<span class="loading-spinner"></span>
				</span>
			{/if}
		{/if}
	</div>
</div>

<style>
	.pie-chart {
		display: flex;
		flex-direction: column;
		height: 100%;
	}

	.chart-title {
		margin: 0 0 var(--space-3) 0;
	}

	.chart-container {
		position: relative;
		flex: 1;
	}

	.chart-empty {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		color: var(--color-text-muted);
		font-size: var(--text-sm);
	}

	.chart-center {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		pointer-events: none;
	}

	.chart-center-value {
		font-size: var(--text-md);
		font-weight: var(--weight-semibold);
		font-variant-numeric: tabular-nums;
	}

	.chart-center-unit {
		font-size: var(--text-xs);
		color: var(--color-text-secondary);
	}

	.chart-refreshing {
		position: absolute;
		top: var(--space-2);
		right: var(--space-2);
		display: inline-flex;
	}

	canvas {
		width: 100% !important;
		height: 100% !important;
	}
</style>
