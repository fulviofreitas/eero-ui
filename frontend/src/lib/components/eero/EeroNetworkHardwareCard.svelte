<!--
  EeroNetworkHardwareCard

  Eero detail "Network" facts (span-4) and "Hardware" (span-6): model, firmware, power, and the
  Lights controls (status light and brightness).
-->
<script lang="ts">
	import type { EeroDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import EeroLightsControls from './EeroLightsControls.svelte';

	interface Props {
		eero: EeroDetail;
		loading?: boolean;
		onToggleLed?: () => void;
		onSetLedBrightness?: (brightness: number) => void;
	}

	let { eero, loading = false, onToggleLed, onSetLedBrightness }: Props = $props();

	const POWER: Record<string, string> = { ac: 'Mains (AC)', dc: 'DC', poe: 'PoE', usb: 'USB' };

	function sentence(value: string | null | undefined): string {
		if (!value) return '—';
		if (POWER[value.toLowerCase()]) return POWER[value.toLowerCase()];
		const words = value.replace(/[_-]+/g, ' ').toLowerCase();
		return words.charAt(0).toUpperCase() + words.slice(1);
	}
</script>

<Card title="Network" class="span-4">
	<dl class="kv">
		<div>
			<dt>IP address</dt>
			<dd class="mono">{eero.ip_address || '—'}</dd>
		</div>
		<div>
			<dt>MAC address</dt>
			<dd class="mono">{eero.mac_address || '—'}</dd>
		</div>
		<div>
			<dt>Serial number</dt>
			<dd class="mono">{eero.serial || '—'}</dd>
		</div>
		<div>
			<dt>Other MACs</dt>
			<dd class="mono">
				{eero.ethernet_addresses && eero.ethernet_addresses.length > 1
					? eero.ethernet_addresses.slice(1).join(', ')
					: '—'}
			</dd>
		</div>
		<div>
			<dt>Network</dt>
			<dd>{eero.network_name || '—'}</dd>
		</div>
	</dl>
</Card>

<Card title="Hardware" class="span-6">
	<dl class="kv">
		<div>
			<dt>Model</dt>
			<dd>{eero.model || '—'}</dd>
		</div>
		<div>
			<dt>Model number</dt>
			<dd class="mono">{eero.model_number || '—'}</dd>
		</div>
		<div>
			<dt>Firmware</dt>
			<dd class="mono">{eero.firmware_version || eero.os_version || '—'}</dd>
		</div>
		<div>
			<dt>Power source</dt>
			<dd>{sentence(eero.power_source)}</dd>
		</div>
		<div>
			<dt>Power saving</dt>
			<dd>
				{eero.power_saving_active === null ? '—' : eero.power_saving_active ? 'Active' : 'Off'}
			</dd>
		</div>
	</dl>
	{#if onToggleLed}
		<div class="subsection">
			<h3 class="t-eyebrow">Lights</h3>
			<EeroLightsControls
				ledOn={eero.led_on}
				ledBrightness={eero.led_brightness}
				{loading}
				{onToggleLed}
				{onSetLedBrightness}
			/>
		</div>
	{/if}
</Card>
