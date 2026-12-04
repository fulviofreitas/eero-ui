<!--
  DNS Provider Picker

  Renders the server-supplied catalogue of DNS providers as preset buttons. The list itself
  always comes from the API (`DnsSettings.providers`) - never hardcoded here - so the backend
  controls what's on offer. The chosen preset carries `aria-pressed`, not colour alone.
-->
<script lang="ts">
	import type { DnsProvider } from '$api/types';

	interface Props {
		providers: DnsProvider[];
		selectedName?: string | null;
		disabled?: boolean;
		onSelect: (provider: DnsProvider) => void;
	}

	let { providers, selectedName = null, disabled = false, onSelect }: Props = $props();
</script>

{#if providers.length > 0}
	<div class="segmented provider-picker" role="group" aria-label="DNS provider presets">
		{#each providers as provider (provider.name)}
			<button
				type="button"
				aria-pressed={selectedName === provider.name}
				{disabled}
				onclick={() => onSelect(provider)}
			>
				{provider.name}
			</button>
		{/each}
	</div>
{/if}

<style>
	.provider-picker {
		flex-wrap: wrap;
		align-self: flex-start;
		max-width: 100%;
	}
</style>
