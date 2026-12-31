<!--
  Topology

  Visual map of the eero mesh and the devices connected to it. The header carries the counts
  and Refresh, like every other page; the map card owns its view options, canvas and the
  selected-node panel.
-->
<script lang="ts">
	import NetworkMap from '#lib/components/topology/NetworkMap.svelte';
	import SwitchSettings from '#lib/components/topology/SwitchSettings.svelte';
	import PageHeader from '$components/common/PageHeader.svelte';
	import Button from '$components/common/Button.svelte';
	import { topologyStore } from '#lib/stores/topology.js';

	let eeroCount = $derived($topologyStore.eeros.length);
	let onlineClients = $derived($topologyStore.devices.filter((d) => d.connected).length);
	let meta = $derived(
		eeroCount === 0
			? 'Your eero mesh and the devices connected to it'
			: `${eeroCount} eero${eeroCount !== 1 ? 's' : ''} · ${onlineClients} online client${onlineClients !== 1 ? 's' : ''}`
	);
</script>

<svelte:head>
	<title>Topology | Eero Dashboard</title>
</svelte:head>

<PageHeader title="Topology" {meta}>
	{#snippet actions()}
		<SwitchSettings />
		<Button
			variant="secondary"
			icon="refresh"
			onclick={() => topologyStore.loadTopology()}
			loading={$topologyStore.loading}
		>
			Refresh
		</Button>
	{/snippet}
</PageHeader>

<NetworkMap />
