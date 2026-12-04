<!--
  Devices

  The device list with its header, search, filters, bulk actions and table (DeviceList owns all
  of it, including the page header, because the counts and Refresh come from its stores).
-->
<script lang="ts">
	import DeviceList from '$components/device/DeviceList.svelte';
</script>

<svelte:head>
	<title>Devices | Eero Dashboard</title>
</svelte:head>

<DeviceList />
