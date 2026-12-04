<!--
  DnsSection

  `/network/:id/dns`: DNS servers and caching (settings-class, outside the experimental-writes
  flag by decision), the premium DNS summary and the eero Plus content filter.
-->
<script lang="ts">
	import type { NetworkDetail } from '$api/types';
	import DnsSettingsCard from '../DnsSettingsCard.svelte';
	import PremiumDnsCard from '../PremiumDnsCard.svelte';
	import ContentFilterCard from '../ContentFilterCard.svelte';
	import PremiumGate from '$components/common/PremiumGate.svelte';
	import RestartCallout from './RestartCallout.svelte';

	interface Props {
		network: NetworkDetail;
	}

	let { network }: Props = $props();
</script>

<RestartCallout eeroCount={network.eero_count} />
<DnsSettingsCard networkId={network.id} />
<PremiumDnsCard {network} />
<PremiumGate feature="Content filtering">
	<ContentFilterCard networkId={network.id} />
</PremiumGate>
