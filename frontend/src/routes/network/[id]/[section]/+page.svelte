<!--
  Network settings: one section (`/network/:id/<section>`). The layout owns the network fetch,
  the header and the rail, so moving between sections never refetches the network. An unknown
  section renders a not-found state with a way back to Overview.
-->
<script lang="ts">
	import { page } from '$app/state';
	import {
		findNetworkSection,
		networkSectionHref
	} from '#lib/components/network/sections/network-sections.js';
	import { getNetworkPage } from '#lib/components/network/sections/network-context.svelte.js';
	import ErrorState from '$components/common/ErrorState.svelte';
	import OverviewSection from '#lib/components/network/sections/OverviewSection.svelte';
	import WifiSection from '#lib/components/network/sections/WifiSection.svelte';
	import InternetSection from '#lib/components/network/sections/InternetSection.svelte';
	import LanSection from '#lib/components/network/sections/LanSection.svelte';
	import DnsSection from '#lib/components/network/sections/DnsSection.svelte';
	import AccessSection from '#lib/components/network/sections/AccessSection.svelte';
	import SystemSection from '#lib/components/network/sections/SystemSection.svelte';
	import DiagnosticsSection from '#lib/components/network/sections/DiagnosticsSection.svelte';
	import RoamingSection from '#lib/components/network/sections/RoamingSection.svelte';

	const networkPage = getNetworkPage();

	let section = $derived(findNetworkSection(page.params.section));
	let network = $derived(networkPage.network);
</script>

{#if !section}
	<div class="stack">
		<ErrorState
			title="Section not found"
			message="This network has no settings section called “{page.params.section}”."
		/>
		<p>
			<a class="btn" href={networkSectionHref(page.params.id ?? '', 'overview')}>Go to Overview</a>
		</p>
	</div>
{:else if network}
	{#key section.id}
		{#if section.id === 'overview'}
			<OverviewSection {network} />
		{:else if section.id === 'wifi'}
			<WifiSection page={networkPage} />
		{:else if section.id === 'internet'}
			<InternetSection {network} />
		{:else if section.id === 'lan'}
			<LanSection {network} />
		{:else if section.id === 'dns'}
			<DnsSection {network} />
		{:else if section.id === 'access'}
			<AccessSection networkId={network.id} />
		{:else if section.id === 'system'}
			<SystemSection {network} />
		{:else if section.id === 'diagnostics'}
			<DiagnosticsSection page={networkPage} />
		{:else if section.id === 'roaming'}
			<RoamingSection networkId={network.id} />
		{/if}
	{/key}
{/if}
