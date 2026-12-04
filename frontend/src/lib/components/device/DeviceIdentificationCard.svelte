<!--
  DeviceIdentificationCard

  Device detail "Identification" and "Network" facts, as two `.kv` cards that sit in the page's
  12-column grid (`class` sets their span).
-->
<script lang="ts">
	import type { DeviceDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import { deviceTypeLabel } from './device-type';

	interface Props {
		device: DeviceDetail;
		class?: string;
	}

	let { device, class: className = 'span-4' }: Props = $props();

	const SUBNETS: Record<string, string> = { main: 'Main network', guest: 'Guest network' };
	let subnet = $derived(
		device.subnet_kind ? (SUBNETS[device.subnet_kind.toLowerCase()] ?? device.subnet_kind) : '—'
	);
</script>

<Card title="Identification" level={3} class={className}>
	<dl class="kv">
		<div>
			<dt>Display name</dt>
			<dd>{device.display_name || '—'}</dd>
		</div>
		<div>
			<dt>Nickname</dt>
			<dd>{device.nickname || '—'}</dd>
		</div>
		<div>
			<dt>Hostname</dt>
			<dd class="mono">{device.hostname || '—'}</dd>
		</div>
		<div>
			<dt>Manufacturer</dt>
			<dd>{device.manufacturer || '—'}</dd>
		</div>
		<div>
			<dt>Model</dt>
			<dd>{device.model_name || '—'}</dd>
		</div>
		<div>
			<dt>Device type</dt>
			<dd>{deviceTypeLabel(device.device_type)}</dd>
		</div>
	</dl>
</Card>

<Card title="Network" level={3} class={className}>
	<dl class="kv">
		<div>
			<dt>IP address</dt>
			<dd class="mono">{device.ip || '—'}</dd>
		</div>
		<div>
			<dt>IPv4</dt>
			<dd class="mono">{device.ipv4 || '—'}</dd>
		</div>
		{#if device.ips && device.ips.length > 1}
			<div>
				<dt>All IPs</dt>
				<dd class="mono">{device.ips.join(', ')}</dd>
			</div>
		{/if}
		<div>
			<dt>MAC address</dt>
			<dd class="mono">{device.mac || '—'}</dd>
		</div>
		<div>
			<dt>Subnet</dt>
			<dd>{subnet}</dd>
		</div>
	</dl>
</Card>
