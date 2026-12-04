<!--
  LanSection

  `/network/:id/lan`: DHCP range and lease (one place), subnets, DHCP reservations and port
  forwards.
-->
<script lang="ts">
	import type { NetworkDetail } from '$api/types';
	import SecurityWanCard from '../SecurityWanCard.svelte';
	import ForwardsReservationsCard from '../ForwardsReservationsCard.svelte';
	import RestartCallout from './RestartCallout.svelte';

	interface Props {
		network: NetworkDetail;
	}

	let { network }: Props = $props();
</script>

<RestartCallout eeroCount={network.eero_count} />
<SecurityWanCard networkId={network.id} section="lan" {network} />
<ForwardsReservationsCard networkId={network.id} />
