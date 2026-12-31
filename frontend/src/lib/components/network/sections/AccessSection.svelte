<!--
  AccessSection

  `/network/:id/access`: people and alerts as four standard cards (Members, Pending invites,
  Notifications, Notification history). Nothing here restarts the network, so no restart banner.
-->
<script lang="ts">
	import MembersCard from '../MembersCard.svelte';
	import NotificationsCard from '../NotificationsCard.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();
</script>

<MembersCard {networkId} />
<NotificationsCard {networkId} />
