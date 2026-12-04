<!--
  RoamingSection

  `/network/:id/roaming`: devices moving between eeros (also reachable from the sidebar).
-->
<script lang="ts">
	import RoamingEventsCard from '../RoamingEventsCard.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();
</script>

<RoamingEventsCard {networkId} />
