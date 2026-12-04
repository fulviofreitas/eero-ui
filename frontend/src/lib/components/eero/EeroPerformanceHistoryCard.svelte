<!--
  EeroPerformanceHistoryCard

  Eero detail "History" (uptime and the last heartbeat, reboot and join dates) and "System"
  (state, ISP, provisioning facts), two span-4 cards. CPU, memory and temperature join System
  only when the eero reports them: many models send null for all three, and a block of dashes
  says nothing.
-->
<script lang="ts">
	import type { EeroDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import { formatUptime, formatPercentage, formatTemperature } from '#lib/utils/eero-format.js';
	import { formatShortDateTime } from '#lib/utils/format-datetime.js';

	interface Props {
		eero: EeroDetail;
	}

	let { eero }: Props = $props();

	let load = $derived(
		[
			{ label: 'CPU', value: eero.cpu_usage, format: formatPercentage },
			{ label: 'Memory', value: eero.memory_usage, format: formatPercentage },
			{ label: 'Temperature', value: eero.temperature, format: formatTemperature }
		].filter((m) => m.value !== null && m.value !== undefined)
	);

	const yesNo = (v: boolean | null) => (v === null ? '—' : v ? 'Yes' : 'No');
	const sentence = (v: string | null) =>
		v ? v.charAt(0).toUpperCase() + v.slice(1).toLowerCase().replace(/_/g, ' ') : '—';
</script>

<Card title="History" class="span-4">
	<dl class="kv">
		<div>
			<dt>Uptime</dt>
			<dd>{formatUptime(eero.uptime)}</dd>
		</div>
		<div>
			<dt>Last heartbeat</dt>
			<dd>{formatShortDateTime(eero.last_heartbeat)}</dd>
		</div>
		<div>
			<dt>Last reboot</dt>
			<dd>{formatShortDateTime(eero.last_reboot)}</dd>
		</div>
		<div>
			<dt>Joined network</dt>
			<dd>{formatShortDateTime(eero.joined)}</dd>
		</div>
	</dl>
</Card>

<Card title="System" class="span-4">
	<dl class="kv">
		<div>
			<dt>State</dt>
			<dd>{sentence(eero.state)}</dd>
		</div>
		<div>
			<dt>ISP</dt>
			<dd>{eero.organization_name || '—'}</dd>
		</div>
		<div>
			<dt>Auto provisioned</dt>
			<dd>{yesNo(eero.auto_provisioned)}</dd>
		</div>
		<div>
			<dt>Retrograde capable</dt>
			<dd>{yesNo(eero.retrograde_capable)}</dd>
		</div>
		{#each load as metric (metric.label)}
			<div>
				<dt>{metric.label}</dt>
				<dd class="num">{metric.format(metric.value)}</dd>
			</div>
		{/each}
	</dl>
</Card>
