<!--
  Breadcrumbs

  Where the current page sits: `nav aria-label="Breadcrumb"` with an ordered list. Every item but
  the last links to its `href` (an item without one renders as text); the last item is the
  current page and carries `aria-current="page"`. Separators are decorative.
-->
<script module lang="ts">
	export interface BreadcrumbItem {
		label: string;
		href?: string;
	}
</script>

<script lang="ts">
	import Icon from './Icon.svelte';

	interface Props {
		items: BreadcrumbItem[];
		class?: string;
	}

	let { items, class: className }: Props = $props();
</script>

{#if items.length > 0}
	<nav class={['breadcrumbs', className].filter(Boolean).join(' ')} aria-label="Breadcrumb">
		<ol>
			{#each items as item, index (index)}
				{@const last = index === items.length - 1}
				<li class={last ? 'crumb-current' : 'crumb-parent'}>
					{#if index > 0}
						<span class="crumb-sep" aria-hidden="true">
							<Icon name="chevron-right" size={14} />
						</span>
					{/if}
					{#if last}
						<span aria-current="page">{item.label}</span>
					{:else if item.href}
						<a href={item.href}>{item.label}</a>
					{:else}
						<span>{item.label}</span>
					{/if}
				</li>
			{/each}
		</ol>
	</nav>
{/if}
