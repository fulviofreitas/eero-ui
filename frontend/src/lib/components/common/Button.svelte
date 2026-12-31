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

  With `href` it renders a link (`<a class="btn ...">`) with the same variants and sizes, for
  navigation that should look like a button. A disabled or loading link drops its href and sets
  `aria-disabled`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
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
		/** Renders an `<a class="btn">` to this URL instead of a `<button>`. */
		href?: string;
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
		href,
		onclick,
		children,
		...rest
	}: Props = $props();

	const VARIANTS: readonly ButtonVariant[] = [
		'primary',
		'secondary',
		'danger',
		'danger-outline',
		'ghost'
	];
	// An empty or unknown variant (a stray `variant=""`, an old name) falls back to secondary,
	// so a Button always gets one of the styled looks.
	const resolvedVariant = $derived(VARIANTS.includes(variant) ? variant : 'secondary');
	const isDisabled = $derived(disabled || loading);
	const iconOnly = $derived(!children);
	const classes = $derived(
		[
			'btn',
			`btn-${resolvedVariant}`,
			size === 'sm' && 'btn-sm',
			iconOnly && 'btn-icon',
			loading && 'is-loading',
			className
		]
			.filter(Boolean)
			.join(' ')
	);
</script>

{#snippet content()}
	{#if loading}
		<span class="spinner" aria-hidden="true"></span>
	{:else if icon}
		<Icon name={icon} />
	{/if}
	{#if children}
		{@render children()}
	{/if}
{/snippet}

{#if href !== undefined}
	<a
		{...rest as HTMLAnchorAttributes}
		class={classes}
		href={isDisabled ? undefined : href}
		aria-disabled={isDisabled || undefined}
		aria-busy={loading}
		aria-label={label ?? rest['aria-label']}
		title={rest.title ?? (iconOnly ? label : undefined)}
		onclick={(e) => {
			// A disabled or loading link has no href; it must not run its handler either.
			if (isDisabled) {
				e.preventDefault();
				return;
			}
			onclick?.(e);
		}}
	>
		{@render content()}
	</a>
{:else}
	<button
		{...rest}
		{type}
		class={classes}
		disabled={isDisabled}
		aria-busy={loading}
		aria-label={label ?? rest['aria-label']}
		title={rest.title ?? (iconOnly ? label : undefined)}
		onclick={(e) => onclick?.(e)}
	>
		{@render content()}
	</button>
{/if}
