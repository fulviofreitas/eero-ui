<!--
  WifiSection

  `/network/:id/wifi`: the main Wi-Fi password and the guest network side by side, then the
  Wi-Fi security rows. The restart banner sits at the top, as in every other section; each
  row that restarts the network carries the one "Restarts network" tag.
-->
<script lang="ts">
	import { api } from '$api/client';
	import { uiStore } from '$stores';
	import type { NetworkPageState } from './network-context.svelte.js';
	import NetworkPasswordCard from '../NetworkPasswordCard.svelte';
	import GuestNetworkCard from '../GuestNetworkCard.svelte';
	import GuestPasswordCard from '../GuestPasswordCard.svelte';
	import SecurityWanCard from '../SecurityWanCard.svelte';
	import RestartCallout from './RestartCallout.svelte';

	interface Props {
		page: NetworkPageState;
	}

	let { page }: Props = $props();

	let network = $derived(page.network!);
	let guestToggleLoading = $state(false);

	// Verified write: optimistic with rollback and an inline busy state.
	async function handleToggleGuestNetwork() {
		const networkId = network.id;
		const previous = network.guest_network_enabled;
		const enabling = !previous;
		page.patch({ guest_network_enabled: enabling });
		guestToggleLoading = true;

		try {
			await api.networks.toggleGuestNetwork(networkId, enabling);
			uiStore.success(`Guest network ${enabling ? 'enabled' : 'disabled'}.`);
		} catch (err) {
			page.patch({ guest_network_enabled: previous });
			uiStore.error(err instanceof Error ? err.message : 'Failed to toggle guest network');
		} finally {
			guestToggleLoading = false;
		}
	}
</script>

<RestartCallout eeroCount={network.eero_count} />
<section class="grid" aria-label="Wi-Fi passwords">
	<div class="span-6" id="wifi-password">
		<NetworkPasswordCard networkId={network.id} />
	</div>
	<div class="span-6 stack" id="guest">
		<GuestNetworkCard
			enabled={network.guest_network_enabled}
			loading={guestToggleLoading}
			onToggle={handleToggleGuestNetwork}
		/>
		<GuestPasswordCard networkId={network.id} />
	</div>
</section>
<SecurityWanCard networkId={network.id} section="wifi" {network} />
