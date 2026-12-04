<!--
  DeviceInsightsSection

  Dashboard "Device insights": connection type and Wi-Fi band as small rings with a key/value
  legend (series colours), and the top manufacturers as meters.
-->
<script lang="ts">
	import Card from '$components/common/Card.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import PieChart from '#lib/components/charts/PieChart.svelte';

	interface ChartDatum {
		label: string;
		value: number;
		/** Resolved colour for the canvas. */
		color: string;
		/** The same colour as a CSS value for the HTML legend, e.g. `var(--series-1)`. */
		css: string;
	}

	interface RankItem {
		label: string;
		value: number;
	}

	interface Props {
		connectionTypeData: ChartDatum[];
		wifiBandData: ChartDatum[];
		topManufacturers: RankItem[];
	}

	let { connectionTypeData, wifiBandData, topManufacturers }: Props = $props();

	const sum = (data: ChartDatum[]) => data.reduce((total, d) => total + d.value, 0);
	let maxManufacturer = $derived(Math.max(1, ...topManufacturers.map((m) => m.value)));
</script>

{#snippet ring(title: string, data: ChartDatum[], unit: string)}
	<Card {title} level={3} class="span-4">
		<div class="ring-row">
			<div class="ring">
				<PieChart
					{title}
					{data}
					showTitle={false}
					showLegend={false}
					cutout="72%"
					height="120px"
					centerValue={sum(data)}
					centerUnit={unit}
				/>
			</div>
			<dl class="kv ring-legend">
				{#each data as d (d.label)}
					<div>
						<dt>
							<span class="row"><i class="swatch" style:background={d.css}></i>{d.label}</span>
						</dt>
						<dd class="num">{d.value}</dd>
					</div>
				{/each}
			</dl>
		</div>
	</Card>
{/snippet}

<section class="section" aria-labelledby="device-insights">
	<div class="section-header">
		<h2 class="t-section-title" id="device-insights">Device insights</h2>
	</div>
	<div class="grid">
		{@render ring('Connection type', connectionTypeData, 'devices')}
		{@render ring('Wi-Fi band', wifiBandData, 'wireless')}
		<Card title="Top manufacturers" level={3} class="span-4">
			{#if topManufacturers.length === 0}
				<EmptyState
					compact
					title="No manufacturers yet"
					description="Connected devices appear here."
				/>
			{:else}
				<ol class="rank-list manufacturers">
					{#each topManufacturers as m (m.label)}
						<li class="stack-sm">
							<div class="row-between">
								<span>{m.label}</span><span class="num text-muted">{m.value}</span>
							</div>
							<div class="meter" aria-hidden="true">
								<span style:width="{(m.value / maxManufacturer) * 100}%"></span>
							</div>
						</li>
					{/each}
				</ol>
			{/if}
		</Card>
	</div>
</section>

<style>
	.ring-row {
		display: flex;
		align-items: center;
		gap: var(--space-4);
	}

	.ring {
		width: 120px;
		flex: none;
	}

	.ring-legend {
		flex: 1;
		min-width: 0;
	}

	.manufacturers {
		gap: var(--space-3);
	}
</style>
