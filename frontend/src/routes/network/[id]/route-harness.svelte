<!--
  Test harness only: renders a network route page inside the `/network/[id]` layout, the way
  SvelteKit nests them, so route tests see the header, rail and shared context together.
-->
<script lang="ts">
	import type { Component } from 'svelte';
	import Layout from './+layout.svelte';

	let { Page }: { Page: Component } = $props();
</script>

<Layout><Page /></Layout>
