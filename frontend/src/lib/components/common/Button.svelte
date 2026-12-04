<!--
  Button

  The one button for every page, card, form and dialog action. Renders the global `.btn` classes
  (app.css section 8).

  Variants:
  - `secondary` (default): most actions.
  - `primary`: the one main action of a view.
  - `danger`: red fill, only for an irreversible or network-restarting action inside a dialog.
  - `danger-outline`: destructive actions outside dialogs (danger zone, row actions).
  - `ghost`: low-emphasis actions in dense places (toolbars, row kebabs).

  Sizes: `md` (36 px, default) and `sm` (28 px, dense rows and toolbars).

  Icon-only buttons (no `children`) must pass `label`: it becomes the accessible name and the
  hover title. While `loading`, the button shows a spinner in place of the icon, keeps its
  label, and is disabled with `aria-busy`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import Icon from './Icon.svelte';
	import type { IconName } from '#lib/icons/paths.js';

	export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'danger-outline' | 'ghost';

	type BaseProps = Omit<HTMLButtonAttributes, 'type' | 'disabled' | 'class' | 'children'> & {
		variant?: ButtonVariant;
		size?: 'sm' | 'md';
		type?: 'button' | 'submit';
		disabled?: boolean;
		loading?: boolean;
		icon?: IconName;
		class?: string;
		onclick?: (event: MouseEvent) => void;
	};

	/** With visible text, `label` is optional; an icon-only button must name itself with `label`. */
	type Props =
		| (BaseProps & { children: Snippet; label?: string })
		| (BaseProps & { children?: undefined; label: string });

	let {
		variant = 'secondary',
		size = 'md',
		type = 'button',
		disabled = false,
		loading = false,
		icon,
		class: className,
		label,
		onclick,
		children,
		...rest
	}: Props = $props();

	const isDisabled = $derived(disabled || loading);
	const iconOnly = $derived(!children);
</script>

<button
	{...rest}
	{type}
	class={[
		'btn',
		`btn-${variant}`,
		size === 'sm' && 'btn-sm',
		iconOnly && 'btn-icon',
		loading && 'is-loading',
		className
	]
		.filter(Boolean)
		.join(' ')}
	disabled={isDisabled}
	aria-busy={loading}
	aria-label={label ?? rest['aria-label']}
	title={rest.title ?? (iconOnly ? label : undefined)}
	onclick={(e) => onclick?.(e)}
>
	{#if loading}
		<span class="spinner" aria-hidden="true"></span>
	{:else if icon}
		<Icon name={icon} />
	{/if}
	{#if children}
		{@render children()}
	{/if}
</button>
