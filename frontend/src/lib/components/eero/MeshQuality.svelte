<!-- Mesh quality: `.signal` bars plus the word (never bars alone); an em dash when unknown. -->
<script lang="ts">
	import { meshQuality } from './mesh-quality';

	interface Props {
		bars: number | null | undefined;
	}

	let { bars }: Props = $props();

	const quality = $derived(meshQuality(bars));
</script>

{#if quality}
	<span class="row mesh-quality">
		<span class="signal" data-level={quality.level} aria-hidden="true">
			<i></i><i></i><i></i><i></i>
		</span>
		{quality.label}
	</span>
{:else}
	<span class="text-muted">—</span>
{/if}

<style>
	.mesh-quality {
		flex-wrap: nowrap;
		gap: var(--space-2);
	}
</style>
