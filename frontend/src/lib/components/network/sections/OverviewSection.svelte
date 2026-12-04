<!--
  OverviewSection

  `/network/:id`: summary cards, the eero Plus insights and data usage (each a slim locked row
  without a subscription), and the Technical card last.
-->
<script lang="ts">
	import type { NetworkDetail } from '$api/types';
	import OverviewCard from '../OverviewCard.svelte';
	import HardwareFeaturesCard from '../HardwareFeaturesCard.svelte';
	import LocationPremiumCard from '../LocationPremiumCard.svelte';
	import DataUsageCard from '../DataUsageCard.svelte';
	import InsightsCard from '$components/common/InsightsCard.svelte';
	import PremiumGate from '$components/common/PremiumGate.svelte';
	import TechnicalCard from '$components/common/TechnicalCard.svelte';

	interface Props {
		network: NetworkDetail;
	}

	let { network }: Props = $props();
</script>

<section class="grid" aria-label="Network summary">
	<OverviewCard {network} />
	<HardwareFeaturesCard {network} />
</section>
<section class="grid" aria-label="Location, subscription and system">
	<LocationPremiumCard {network} />
</section>
<PremiumGate feature="Network insights">
	<InsightsCard scope="network" id={network.id} />
</PremiumGate>
<PremiumGate feature="Data usage">
	<DataUsageCard networkId={network.id} />
</PremiumGate>
<TechnicalCard
	ids={[{ label: 'Network ID', value: network.id }]}
	apiUrl="/api/networks/{network.id}"
/>
