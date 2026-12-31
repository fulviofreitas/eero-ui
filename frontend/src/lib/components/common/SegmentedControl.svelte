<!--
  SegmentedControl

  The one control for time ranges, view toggles and filters (app.css section 9). A group of
  toggle buttons: the selected one has `aria-pressed="true"` plus a visible outline, so the
  state never depends on colour alone.

  - `items`: `{ id, label, count?, icon?, disabled? }`. With `iconOnly`, the label becomes the
    button's accessible name and tooltip and only the icon shows.
  - `label` names the group (required: "Time range", "View", "Filter by band", ...).
  - Clicking the already-selected item does nothing.
-->
<script lang="ts" generics="T extends string">
	import Icon from './Icon.svelte';
	import type { IconName } from '#lib/icons/paths.js';

	interface SegmentedItem<V extends string> {
		id: V;
		label: string;
		count?: number | string;
		icon?: IconName;
		disabled?: boolean;
	}

	interface Props {
		items: SegmentedItem<T>[];
		value: T;
		onChange: (value: T) => void;
		/** Accessible name for the group. */
		label: string;
		/** Show icons only; each label becomes the button's accessible name. */
		iconOnly?: boolean;
		class?: string;
	}

	let { items, value, onChange, label, iconOnly = false, class: className }: Props = $props();
</script>

<div
	class={['segmented', iconOnly && 'segmented-icon', className].filter(Boolean).join(' ')}
	role="group"
	aria-label={label}
>
	{#each items as item (item.id)}
		<button
			type="button"
			aria-pressed={value === item.id}
			aria-label={iconOnly ? item.label : undefined}
			title={iconOnly ? item.label : undefined}
			disabled={item.disabled}
			data-value={item.id}
			onclick={() => {
				if (item.id !== value) onChange(item.id);
			}}
		>
			{#if item.icon}
				<Icon name={item.icon} />
			{/if}
			{#if !iconOnly}
				<span>{item.label}</span>
				{#if item.count !== undefined}
					<span class="count">{item.count}</span>
				{/if}
			{/if}
		</button>
	{/each}
</div>
