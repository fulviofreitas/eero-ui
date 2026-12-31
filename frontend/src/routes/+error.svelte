<script lang="ts">
	import { page } from '$app/state';
	import Button from '$components/common/Button.svelte';
	import Icon from '$components/common/Icon.svelte';
	import { isAuthenticated } from '$stores';

	let notFound = $derived(page.status === 404);
	let title = $derived(notFound ? 'Page not found' : 'Something went wrong');
	let message = $derived(page.error?.message || 'Something went wrong.');

	// The search box lives in the layout's command palette, which opens on Ctrl/⌘+K.
	function openSearch() {
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, metaKey: true }));
	}
</script>

<!--
  Error boundary

  A routing or load error rendered inside the app shell as one card: what happened, the status
  code, and the ways back (dashboard, search).
-->
<svelte:head><title>{title} | Eero Dashboard</title></svelte:head>

<section class="card" aria-labelledby="error-title">
	<div class="state error-state">
		<span class="icon-wrap"><Icon name={notFound ? 'search' : 'alert-triangle'} size={20} /></span>
		<h1 class="t-page-title" id="error-title">{title}</h1>
		{#if notFound}
			<p class="state-body">
				There is nothing at <code class="mono">{page.url.pathname}</code>. It may have moved, or the
				link is mistyped.
			</p>
		{:else}
			<p class="state-body">{message}</p>
		{/if}
		<p class="state-body">Error {page.status}</p>
		<div class="row">
			<Button variant="primary" icon="dashboard" href="/">Back to dashboard</Button>
			{#if $isAuthenticated}
				<Button variant="secondary" icon="search" onclick={openSearch}>Search</Button>
			{/if}
		</div>
	</div>
</section>

<style>
	.error-state {
		padding: var(--space-12) var(--space-4);
	}

	.error-state h1 {
		color: var(--color-text-primary);
	}
</style>
