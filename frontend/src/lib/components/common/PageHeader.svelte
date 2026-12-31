<!--
  PageHeader

  The one page header (app.css section 5): an H1 `.t-page-title`, an optional status snippet next
  to it, a `.t-meta` line under it, and page actions on the right (stacked full width on mobile).
  Every page renders exactly one. Breadcrumbs, not "Back to ..." links, show where the page sits.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		/** One line under the title (string or snippet). */
		meta?: string | Snippet;
		/** @deprecated older name of a string `meta`. */
		description?: string;
		/** Shown next to the title, e.g. a StatusBadge. */
		status?: Snippet;
		actions?: Snippet;
	}

	let { title, meta, description, status, actions }: Props = $props();

	const metaContent = $derived(meta ?? description);
</script>

<header class="page-header">
	<div class="page-header-text">
		<div class="page-title-row">
			<h1 class="t-page-title">{title}</h1>
			{#if status}
				{@render status()}
			{/if}
		</div>
		{#if metaContent}
			<p class="t-meta">
				{#if typeof metaContent === 'string'}{metaContent}{:else}{@render metaContent()}{/if}
			</p>
		{/if}
	</div>
	{#if actions}
		<div class="page-actions">
			{@render actions()}
		</div>
	{/if}
</header>
