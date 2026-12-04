<!--
  GuestNetworkCard

  Wi-Fi & security: the guest network on/off switch. Presentational only - the optimistic
  toggle-with-rollback (plan § 5, "Verified" write class) lives in the Wi-Fi section, which owns
  the network state every other card reads.
-->
<script lang="ts">
	import Card from '$components/common/Card.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';

	interface Props {
		enabled: boolean;
		loading: boolean;
		onToggle: () => void;
	}

	let { enabled, loading, onToggle }: Props = $props();
</script>

<Card title="Guest network" meta="A separate Wi-Fi network for visitors">
	{#snippet actions()}
		<label class="row" for="guest-network-switch">
			<span class="t-label">{enabled ? 'On' : 'Off'}</span>
			<input
				id="guest-network-switch"
				class="switch"
				type="checkbox"
				role="switch"
				aria-label="Guest network"
				checked={enabled}
				disabled={loading}
				onchange={onToggle}
			/>
		</label>
	{/snippet}
	<StatusBadge
		variant="status"
		status={enabled ? 'online' : 'offline'}
		tone={enabled ? 'success' : 'neutral'}
		label={enabled ? 'Guests can join' : 'Guest network is off'}
	/>
</Card>
