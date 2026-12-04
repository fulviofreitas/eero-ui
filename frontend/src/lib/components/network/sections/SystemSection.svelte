<!--
  SystemSection

  `/network/:id/system`: firmware (one card, one source), preferred update hour and Apply
  update, power saving and its schedules, Thread.
-->
<script lang="ts">
	import type { NetworkDetail } from '$api/types';
	import SecurityWanCard from '../SecurityWanCard.svelte';
	import PowerSavingSchedulesCard from '../PowerSavingSchedulesCard.svelte';
	import RestartCallout from './RestartCallout.svelte';

	interface Props {
		network: NetworkDetail;
	}

	let { network }: Props = $props();
</script>

<RestartCallout eeroCount={network.eero_count} />
<SecurityWanCard networkId={network.id} section="system" {network} />
<PowerSavingSchedulesCard networkId={network.id} />
