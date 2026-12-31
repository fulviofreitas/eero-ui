<!--
  EeroRadiosCard

  Eero detail "Wi-Fi radios" (one row per band with its BSSID) and, when the eero reports any,
  "IPv6 addresses" as a card of its own. Radios take span-8 when there is no IPv6 card beside
  them, so the row stays full.
-->
<script lang="ts">
	import type { EeroDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import { formatBand } from '#lib/utils/eero-format.js';

	interface Props {
		eero: EeroDetail;
	}

	let { eero }: Props = $props();

	let ipv6 = $derived((eero.ipv6_addresses ?? []).filter((a) => a.address));

	function scopeLabel(addr: { scope?: string | null; interface?: string | null }): string {
		if (addr.scope) return addr.scope.charAt(0).toUpperCase() + addr.scope.slice(1).toLowerCase();
		return addr.interface ?? '—';
	}
</script>

<Card title="Wi-Fi radios" class={ipv6.length > 0 ? 'span-4' : 'span-8'}>
	{#if eero.bssids_with_bands && eero.bssids_with_bands.length > 0}
		<dl class="kv">
			{#each eero.bssids_with_bands as bssid (bssid.band + bssid.ethernet_address)}
				<div>
					<dt>{formatBand(bssid.band)}</dt>
					<dd class="mono">{bssid.ethernet_address}</dd>
				</div>
			{/each}
		</dl>
	{:else}
		<p class="t-meta">This eero reports no radios.</p>
	{/if}
</Card>

{#if ipv6.length > 0}
	<Card title="IPv6 addresses" class="span-4">
		<dl class="kv">
			{#each ipv6 as addr (addr.address)}
				<div>
					<dt>{scopeLabel(addr)}</dt>
					<dd class="mono">{addr.address}</dd>
				</div>
			{/each}
		</dl>
	</Card>
{/if}
