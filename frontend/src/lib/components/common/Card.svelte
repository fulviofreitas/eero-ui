<!--
  Card

  The one card: `.card` with an optional `.card-header` (title, meta line, actions), a
  `.card-body` and an optional `.card-footer` (app.css section 7).

  - `level` picks the heading element (H2 by default, H3 for a card nested under an H2 section),
    so the page outline never skips a level. The section is labelled by its heading.
  - `meta` is a short secondary line under the title (string or snippet).
  - `flush` removes the body padding (tables, list rows, setting lists that carry their own).
  - `danger` is the "Danger zone" variant.
  - `padding` is kept for older call sites: `'none'` means `flush`; other values are ignored.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title?: string;
		/** Heading element for the title: 2 (default) or 3. */
		level?: 2 | 3;
		meta?: string | Snippet;
		actions?: Snippet;
		footer?: Snippet;
		/** Body without padding, for tables and lists that bring their own. */
		flush?: boolean;
		danger?: boolean;
		/** @deprecated use `flush`. `'none'` maps to `flush`. */
		padding?: 'none' | 'sm' | 'md' | 'lg';
		class?: string;
		children: Snippet;
	}

	let {
		title,
		level = 2,
		meta,
		actions,
		footer,
		flush = false,
		danger = false,
		padding,
		class: className,
		children
	}: Props = $props();

	const uid = $props.id();
	const titleId = `card-title-${uid}`;
	const isFlush = $derived(flush || padding === 'none');
</script>

<section
	class={['card', danger && 'card-danger', className].filter(Boolean).join(' ')}
	aria-labelledby={title ? titleId : undefined}
>
	{#if title || actions || meta}
		<div class="card-header">
			<div class="card-header-text">
				{#if title}
					<svelte:element this={`h${level}`} id={titleId} class="t-card-title">
						{title}
					</svelte:element>
				{/if}
				{#if meta}
					<p class="t-meta">
						{#if typeof meta === 'string'}{meta}{:else}{@render meta()}{/if}
					</p>
				{/if}
			</div>
			{#if actions}
				<div class="card-actions">
					{@render actions()}
				</div>
			{/if}
		</div>
	{/if}
	<div class={['card-body', isFlush && 'flush'].filter(Boolean).join(' ')}>
		{@render children()}
	</div>
	{#if footer}
		<div class="card-footer">
			{@render footer()}
		</div>
	{/if}
</section>
