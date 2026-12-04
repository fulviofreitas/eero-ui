<!--
  EeroRadiosCard

  Eero detail "Wi-Fi radios": one row per band with its BSSID, and the eero's IPv6 addresses.
-->
<script lang="ts">
	import type { EeroDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import { formatBand } from '#lib/utils/eero-format.js';

	interface Props {
		eero: EeroDetail;
	}

	let { eero }: Props = $props();
</script>

<Card title="Wi-Fi radios" class="span-6">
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
	{#if eero.ipv6_addresses && eero.ipv6_addresses.some((a) => a.address)}
		<div class="subsection">
			<h3 class="t-eyebrow">IPv6 addresses</h3>
			<dl class="kv">
				{#each eero.ipv6_addresses.filter((a) => a.address) as addr (addr.address)}
					<div>
						<dt>
							{addr.scope
								? addr.scope.charAt(0).toUpperCase() + addr.scope.slice(1).toLowerCase()
								: (addr.interface ?? '—')}
						</dt>
						<dd class="mono">{addr.address}</dd>
					</div>
				{/each}
			</dl>
		</div>
	{/if}
</Card>
