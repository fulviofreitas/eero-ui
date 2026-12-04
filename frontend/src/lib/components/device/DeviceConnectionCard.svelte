<!--
  DeviceConnectionCard

  Device detail "Connection": status, type, the eero it is connected to, network name, band,
  channel, signal (bars plus a word, never bars alone) and authentication, as `.kv` facts.
-->
<script lang="ts">
	import type { DeviceDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import Icon from '$components/common/Icon.svelte';
	import { bandLabel, signalQuality } from './signal';
	import { deviceStatus } from './device-status';

	interface Props {
		device: DeviceDetail;
		class?: string;
	}

	let { device, class: className }: Props = $props();

	let status = $derived(deviceStatus(device));
	let signal = $derived(device.signal_strength ? signalQuality(device.signal_strength) : null);
</script>

<Card title="Connection" class={className}>
	<dl class="kv">
		<div>
			<dt>Status</dt>
			<dd><StatusBadge variant="status" status={status.status} label={status.label} /></dd>
		</div>
		<div>
			<dt>Type</dt>
			<dd>
				<Icon name={device.wireless ? 'wifi' : 'ethernet'} size={14} />
				{device.wireless ? 'Wireless' : 'Wired'}
			</dd>
		</div>
		<div>
			<dt>Connected to</dt>
			<dd>
				{#if device.connected_to_eero}
					{#if device.connected_to_eero_id}
						<a href="/eeros/{device.connected_to_eero_id}">{device.connected_to_eero}</a>
					{:else}
						{device.connected_to_eero}
					{/if}
					{#if device.connected_to_eero_model}
						<span class="text-muted">{device.connected_to_eero_model}</span>
					{/if}
				{:else}
					—
				{/if}
			</dd>
		</div>
		{#if device.wireless}
			<div>
				<dt>Network name</dt>
				<dd>{device.ssid || '—'}</dd>
			</div>
			<div>
				<dt>Band</dt>
				<dd>
					{bandLabel(device.frequency) ?? '—'}
					{#if device.frequency_mhz}
						<span class="text-muted">({device.frequency_mhz} MHz)</span>
					{/if}
				</dd>
			</div>
			<div>
				<dt>Channel</dt>
				<dd class="num">{device.channel ?? '—'}</dd>
			</div>
			<div>
				<dt>Signal</dt>
				<dd>
					{#if signal}
						<span class="signal" data-level={signal.level} aria-hidden="true">
							<i></i><i></i><i></i><i></i>
						</span>
						{signal.label} · {device.signal_strength} dBm
					{:else}
						—
					{/if}
				</dd>
			</div>
		{/if}
		<div>
			<dt>Authentication</dt>
			<dd>{device.auth || '—'}</dd>
		</div>
	</dl>
</Card>
