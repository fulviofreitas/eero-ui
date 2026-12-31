<!--
  Network settings: Overview (`/network/:id`). The layout owns the fetch, header and rail.
-->
<script lang="ts">
	import { getNetworkPage } from '#lib/components/network/sections/network-context.svelte.js';
	import OverviewSection from '#lib/components/network/sections/OverviewSection.svelte';

	const networkPage = getNetworkPage();
</script>

{#if networkPage.network}
	<OverviewSection network={networkPage.network} />
{/if}
