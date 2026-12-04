<!--
  Test harness only: renders a route page inside its layout, the way SvelteKit nests them, so
  route tests see the layout's header, navigation and shared context together with the page.
-->
<script lang="ts">
	import type { Component, Snippet } from 'svelte';

	let { Layout, Page }: { Layout: Component<{ children: Snippet }>; Page: Component } = $props();
</script>

<Layout><Page /></Layout>
