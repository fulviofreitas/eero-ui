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
	import Skeleton from '$components/common/Skeleton.svelte';

	const networkPage = getNetworkPage();

	let section = $derived(findNetworkSection(page.params.section));
	let network = $derived(networkPage.network);
</script>

{#snippet loading()}
	<div class="stack" aria-busy="true">
		<Skeleton variant="card" height="220px" />
		<Skeleton variant="card" height="220px" />
	</div>
{/snippet}

{#snippet loadFailed()}
	<ErrorState
		title="Section did not load"
		message="The page code for this section could not be downloaded."
		onRetry={() => location.reload()}
		retryLabel="Reload"
	/>
{/snippet}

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
	<!-- Each section is its own chunk, loaded when opened: one section never pulls in the others. -->
	{#key section.id}
		{#if section.id === 'overview'}
			{#await import('#lib/components/network/sections/OverviewSection.svelte')}
				{@render loading()}
			{:then { default: OverviewSection }}
				<OverviewSection {network} />
			{:catch}
				{@render loadFailed()}
			{/await}
		{:else if section.id === 'wifi'}
			{#await import('#lib/components/network/sections/WifiSection.svelte')}
				{@render loading()}
			{:then { default: WifiSection }}
				<WifiSection page={networkPage} />
			{:catch}
				{@render loadFailed()}
			{/await}
		{:else if section.id === 'internet'}
			{#await import('#lib/components/network/sections/InternetSection.svelte')}
				{@render loading()}
			{:then { default: InternetSection }}
				<InternetSection {network} />
			{:catch}
				{@render loadFailed()}
			{/await}
		{:else if section.id === 'lan'}
			{#await import('#lib/components/network/sections/LanSection.svelte')}
				{@render loading()}
			{:then { default: LanSection }}
				<LanSection {network} />
			{:catch}
				{@render loadFailed()}
			{/await}
		{:else if section.id === 'dns'}
			{#await import('#lib/components/network/sections/DnsSection.svelte')}
				{@render loading()}
			{:then { default: DnsSection }}
				<DnsSection {network} />
			{:catch}
				{@render loadFailed()}
			{/await}
		{:else if section.id === 'access'}
			{#await import('#lib/components/network/sections/AccessSection.svelte')}
				{@render loading()}
			{:then { default: AccessSection }}
				<AccessSection networkId={network.id} />
			{:catch}
				{@render loadFailed()}
			{/await}
		{:else if section.id === 'system'}
			{#await import('#lib/components/network/sections/SystemSection.svelte')}
				{@render loading()}
			{:then { default: SystemSection }}
				<SystemSection {network} />
			{:catch}
				{@render loadFailed()}
			{/await}
		{:else if section.id === 'diagnostics'}
			{#await import('#lib/components/network/sections/DiagnosticsSection.svelte')}
				{@render loading()}
			{:then { default: DiagnosticsSection }}
				<DiagnosticsSection page={networkPage} />
			{:catch}
				{@render loadFailed()}
			{/await}
		{:else if section.id === 'roaming'}
			{#await import('#lib/components/network/sections/RoamingSection.svelte')}
				{@render loading()}
			{:then { default: RoamingSection }}
				<RoamingSection networkId={network.id} />
			{:catch}
				{@render loadFailed()}
			{/await}
		{/if}
	{/key}
{/if}
