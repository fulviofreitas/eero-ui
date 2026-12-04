<!--
  DeviceStatusCard

  Device detail "Status", "Activity" and (when eero reports them) "Transfer rates" facts. Status
  is always a dot plus a word, never colour alone. Link rates print in Mbps through the shared
  formatter ("72.2 Mbps"), whatever unit eero reports them in.
-->
<script lang="ts">
	import type { DeviceDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import { formatShortDateTime } from '#lib/utils/format-datetime.js';
	import { formatLinkRate } from './link-rate';

	interface Props {
		device: DeviceDetail;
	}

	let { device }: Props = $props();

	let hasRates = $derived(!!(device.rx_bitrate || device.tx_bitrate));
</script>

<Card title="Status" level={3} class="span-4">
	<dl class="kv">
		<div>
			<dt>Connection</dt>
			<dd>
				<StatusBadge
					variant="status"
					status={device.connected ? 'connected' : 'offline'}
					label={device.connected ? 'Connected' : 'Offline'}
				/>
			</dd>
		</div>
		<div>
			<dt>Access</dt>
			<dd>
				<StatusBadge
					variant="status"
					status={device.blocked ? 'blocked' : 'active'}
					label={device.blocked ? 'Blocked' : 'Allowed'}
				/>
			</dd>
		</div>
		<div>
			<dt>Internet</dt>
			<dd>
				<StatusBadge
					variant="status"
					status={device.paused ? 'paused' : 'active'}
					label={device.paused ? 'Paused' : 'Not paused'}
				/>
			</dd>
		</div>
		<div>
			<dt>Guest network</dt>
			<dd>{device.is_guest ? 'Yes' : 'No'}</dd>
		</div>
		<div>
			<dt>Private MAC</dt>
			<dd>{device.is_private ? 'Randomized' : 'No'}</dd>
		</div>
	</dl>
</Card>

<Card title="Activity" level={3} class={hasRates ? 'span-6' : 'span-12'}>
	<dl class="kv">
		<div>
			<dt>Last active</dt>
			<dd>{formatShortDateTime(device.last_active)}</dd>
		</div>
		<div>
			<dt>First seen</dt>
			<dd>{formatShortDateTime(device.first_active)}</dd>
		</div>
	</dl>
</Card>

{#if hasRates}
	<Card title="Transfer rates" meta="Negotiated link rate" level={3} class="span-6">
		<dl class="kv">
			<div>
				<dt>Transmit (TX)</dt>
				<dd class="num">{formatLinkRate(device.tx_bitrate)}</dd>
			</div>
			<div>
				<dt>Receive (RX)</dt>
				<dd class="num">{formatLinkRate(device.rx_bitrate)}</dd>
			</div>
		</dl>
	</Card>
{/if}
