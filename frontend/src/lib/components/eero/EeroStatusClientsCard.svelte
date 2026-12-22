<!--
  EeroStatusClientsCard

  Eero detail "Status" and "Connected clients" facts (`.kv`), two span-4 cards of the page grid.
-->
<script lang="ts">
	import type { EeroDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import MeshQuality from './MeshQuality.svelte';
	import { eeroStatusKey, upstreamLabel, uplinkLabel } from './mesh-quality';
	import { getUniqueBands } from '#lib/utils/eero-format.js';
	import { formatShortDateTime } from '#lib/utils/format-datetime.js';

	interface Props {
		eero: EeroDetail;
	}

	let { eero }: Props = $props();

	let uplink = $derived(uplinkLabel(eero));
	let downstream = $derived(eero.downstream_eeros ?? []);
</script>

<Card title="Status" class="span-4">
	<dl class="kv">
		<div>
			<dt>Status</dt>
			<dd><StatusBadge variant="status" status={eeroStatusKey(eero.status)} /></dd>
		</div>
		<div>
			<dt>Uplink</dt>
			<dd>{uplink}</dd>
		</div>
		{#if !eero.is_gateway}
			<div>
				<dt>Upstream</dt>
				<dd>
					{#if eero.upstream_eero_id}
						<a href="/eeros/{eero.upstream_eero_id}">{upstreamLabel(eero)}</a>
					{:else if eero.upstream_location}
						{eero.upstream_location}
					{:else}
						<span title="The parent eero could not be identified with certainty">Unknown</span>
					{/if}
				</dd>
			</div>
		{/if}
		<div>
			<dt>Downstream</dt>
			<dd>
				{#each downstream as child, i (child.id)}<a href="/eeros/{child.id}">
						{child.location || child.id}
					</a>{#if i < downstream.length - 1},&nbsp;{/if}{:else}None{/each}
			</dd>
		</div>
		<div>
			<dt>Mesh quality</dt>
			<dd><MeshQuality bars={eero.mesh_quality_bars} /></dd>
		</div>
		<div>
			<dt>Heartbeat</dt>
			<dd>
				{#if eero.heartbeat_ok === null}
					—
				{:else}
					<StatusBadge
						variant="status"
						status={eero.heartbeat_ok ? 'online' : 'error'}
						label={eero.heartbeat_ok
							? `OK${eero.last_heartbeat ? ` · ${formatShortDateTime(eero.last_heartbeat)}` : ''}`
							: 'Failed'}
					/>
				{/if}
			</dd>
		</div>
		<div>
			<dt>Firmware update</dt>
			<dd>
				{#if eero.update_available}
					<span class="badge badge-warning">Update available</span>
				{:else if eero.update_available === false}
					Up to date
				{:else}
					—
				{/if}
			</dd>
		</div>
	</dl>
</Card>

<Card title="Connected clients" class="span-4">
	<dl class="kv">
		<div>
			<dt>Total</dt>
			<dd class="num">{eero.connected_clients_count ?? 0}</dd>
		</div>
		<div>
			<dt>Wireless</dt>
			<dd class="num">{eero.connected_wireless_clients_count ?? '—'}</dd>
		</div>
		<div>
			<dt>Wired</dt>
			<dd class="num">{eero.connected_wired_clients_count ?? '—'}</dd>
		</div>
		<div>
			<dt>Provides Wi-Fi</dt>
			<dd>{eero.provides_wifi === null ? '—' : eero.provides_wifi ? 'Yes' : 'No'}</dd>
		</div>
		<div>
			<dt>Wi-Fi bands</dt>
			<dd>
				{#if eero.bands && eero.bands.length > 0}
					{#each getUniqueBands(eero.bands) as band (band)}
						<span class="badge">{band}</span>
					{/each}
				{:else}
					—
				{/if}
			</dd>
		</div>
	</dl>
</Card>
