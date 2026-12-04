<!--
  EeroPerformanceHistoryCard

  Eero detail "History": uptime and the last heartbeat, reboot and join dates, then the current
  load (CPU, memory, temperature) and system facts.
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

	const yesNo = (v: boolean | null) => (v === null ? '—' : v ? 'Yes' : 'No');
	const sentence = (v: string | null) =>
		v ? v.charAt(0).toUpperCase() + v.slice(1).toLowerCase().replace(/_/g, ' ') : '—';
</script>

<Card title="History" class="span-6">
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
	<div class="subsection">
		<h3 class="t-eyebrow">Load</h3>
		<dl class="kv">
			<div>
				<dt>CPU</dt>
				<dd class="num">{formatPercentage(eero.cpu_usage)}</dd>
			</div>
			<div>
				<dt>Memory</dt>
				<dd class="num">{formatPercentage(eero.memory_usage)}</dd>
			</div>
			<div>
				<dt>Temperature</dt>
				<dd class="num">{formatTemperature(eero.temperature)}</dd>
			</div>
		</dl>
	</div>
	<div class="subsection">
		<h3 class="t-eyebrow">System</h3>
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
		</dl>
	</div>
</Card>
