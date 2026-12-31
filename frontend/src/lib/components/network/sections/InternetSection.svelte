<!--
  InternetSection

  `/network/:id/internet`: internet settings (WAN type, WAN IP, IPv6, SQM, UPnP, NAT, multi-static
  IP, dynamic DNS), secondary WAN access and the eero Plus backup internet.
-->
<script lang="ts">
	import type { NetworkDetail } from '$api/types';
	import SecurityWanCard from '../SecurityWanCard.svelte';
	import BackupInternetCard from '../BackupInternetCard.svelte';
	import PremiumGate from '$components/common/PremiumGate.svelte';
	import RestartCallout from './RestartCallout.svelte';

	interface Props {
		network: NetworkDetail;
	}

	let { network }: Props = $props();
</script>

<RestartCallout eeroCount={network.eero_count} />
<SecurityWanCard networkId={network.id} section="internet" {network} />
<div id="backup-internet">
	<PremiumGate feature="Backup internet">
		<BackupInternetCard networkId={network.id} />
	</PremiumGate>
</div>
