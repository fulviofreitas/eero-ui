<!--
  OverviewCard

  Network Overview: the network's own facts, then its internet connection, as one `.kv` list
  (no eyebrow sub-headings, like every other key/value card). Read-only; settings live in their
  sections.
-->
<script lang="ts">
	import type { NetworkDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import { formatDay, humanize } from './overview-format.js';

	interface Props {
		network: NetworkDetail;
	}

	let { network }: Props = $props();
</script>

<Card title="Overview" meta="Network and internet connection" class="span-6">
	<dl class="kv">
		<div>
			<dt>Name</dt>
			<dd>{network.name}</dd>
		</div>
		<div>
			<dt>Status</dt>
			<dd>
				<StatusBadge
					variant="status"
					status={network.status === 'online' ? 'connected' : 'disconnected'}
				/>
			</dd>
		</div>
		<div>
			<dt>Owner</dt>
			<dd>{network.owner || '—'}</dd>
		</div>
		{#if network.network_customer_type}
			<div>
				<dt>Type</dt>
				<dd>{humanize(network.network_customer_type)}</dd>
			</div>
		{/if}
		{#if network.created_at}
			<div>
				<dt>Created</dt>
				<dd>{formatDay(network.created_at)}</dd>
			</div>
		{/if}
		<div>
			<dt>Public IP</dt>
			<dd class="mono">{network.public_ip || '—'}</dd>
		</div>
		<div>
			<dt>Gateway IP</dt>
			<dd class="mono">{network.gateway_ip || '—'}</dd>
		</div>
		<div>
			<dt>WAN type</dt>
			<dd>{humanize(network.wan_type)}</dd>
		</div>
		<div>
			<dt>Gateway eero</dt>
			<dd class="mono">{network.gateway || '—'}</dd>
		</div>
		{#if network.ip_settings}
			<div>
				<dt>Double NAT</dt>
				<dd>
					<StatusBadge
						variant="status"
						status={network.ip_settings.double_nat ? 'warning' : 'online'}
						tone={network.ip_settings.double_nat ? 'warning' : 'success'}
						label={network.ip_settings.double_nat ? 'Detected' : 'Not detected'}
					/>
				</dd>
			</div>
		{/if}
		<div>
			<dt>ISP</dt>
			<dd>{network.isp_name || '—'}</dd>
		</div>
	</dl>
</Card>
