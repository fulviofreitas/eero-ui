<!--
  Skeleton

  Loading placeholder in the shape of the content (app.css `.skeleton` shimmer, disabled under
  `prefers-reduced-motion`). Variants: `text` (lines, the last one shorter), `card` (one block of
  `height`) and `table-rows` (rows x columns cells).
-->
<script lang="ts">
	interface Props {
		variant?: 'text' | 'card' | 'table-rows';
		/** `variant="text"`: number of lines. */
		lines?: number;
		/** `variant="table-rows"`: number of rows. */
		rows?: number;
		/** `variant="table-rows"`: number of cells per row. */
		columns?: number;
		/** `variant="card"`: block height. */
		height?: string;
	}

	let { variant = 'text', lines = 3, rows = 5, columns = 4, height = '120px' }: Props = $props();
</script>

<div class="stack-sm" role="status" aria-label="Loading">
	{#if variant === 'text'}
		{#each Array(lines) as _, i (i)}
			<span class="skeleton skeleton-line" class:skeleton-last={i === lines - 1 && lines > 1}
			></span>
		{/each}
	{:else if variant === 'card'}
		<span class="skeleton skeleton-card" style:height></span>
	{:else if variant === 'table-rows'}
		{#each Array(rows) as _, r (r)}
			<div class="skeleton-row">
				{#each Array(columns) as _, c (c)}
					<span class="skeleton skeleton-cell"></span>
				{/each}
			</div>
		{/each}
	{/if}
	<span class="sr-only">Loading…</span>
</div>

<style>
	.skeleton-line {
		height: 14px;
	}

	.skeleton-last {
		width: 60%;
	}

	.skeleton-row {
		display: flex;
		gap: var(--space-3);
		padding: var(--space-2) 0;
	}

	.skeleton-cell {
		height: 16px;
		flex: 1;
	}
</style>
