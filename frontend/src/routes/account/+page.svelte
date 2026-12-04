<!--
  Account

  The current eero account's profile and its write controls. Layout only; all behaviour lives
  in AccountCard.svelte.
-->
<script lang="ts">
	import AccountCard from '#lib/components/account/AccountCard.svelte';
	import PageHeader from '$components/common/PageHeader.svelte';
	import { authStore } from '$stores';

	let meta = $derived(
		$authStore.userEmail
			? `Your eero account · signed in as ${$authStore.userEmail}`
			: 'Your eero account'
	);
</script>

<svelte:head>
	<title>Account | Eero Dashboard</title>
</svelte:head>

<PageHeader title="Account" {meta} />

<AccountCard />
