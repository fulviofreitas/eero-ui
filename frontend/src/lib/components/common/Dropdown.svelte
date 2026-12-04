<!--
  Dropdown / Menu

  Keyboard-navigable menu button. Replaces the three near-identical hand-rolled dropdowns in
  DeviceList.svelte (column selector, profile selector) and ExportMenu.svelte, none of which
  supported arrow keys and all of which closed on outside-click only (via a raw
  `document.addEventListener`) with no Escape handling and no `role="menu"`.

  Contract:
  - Trigger is a real `<button>`; `aria-haspopup="menu"`, `aria-expanded`.
  - Menu is `role="menu"`, items are `role="menuitem"` `<button>`s (real buttons so Enter/Space
    activate them for free).
  - Roving tabindex: only the active item is `tabindex="0"`, the rest are `-1`.
  - ArrowUp/Down move focus, Home/End jump to the ends, Escape closes and refocuses the
    trigger, Enter/Space activate (native button behaviour).
  - Closes on outside click AND Escape — never on `mouseleave`.
  - The menu is placed in the viewport (`position: fixed`), under the trigger or above it when
    there is no room below, so a scrolling container such as a table can't clip it. It follows
    the trigger on scroll and resize.
-->
<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import type { IconName } from '#lib/icons/paths.js';

	export interface DropdownItem {
		id: string;
		label: string;
		icon?: IconName;
		onSelect: () => void;
		disabled?: boolean;
		danger?: boolean;
	}

	interface Props {
		label: string;
		items: DropdownItem[];
		align?: 'left' | 'right';
		disabled?: boolean;
		/** Overrides the trigger button's class (default: text-label button + chevron). */
		triggerClass?: string;
		/**
		 * Custom trigger content, e.g. an icon-only button (see DeviceRow's "Device actions" menu).
		 * `label` still supplies the accessible name via `aria-label` in that case.
		 */
		trigger?: Snippet<[{ open: boolean }]>;
	}

	let { label, items, align = 'right', disabled = false, triggerClass, trigger }: Props = $props();

	let open = $state(false);
	let activeIndex = $state(-1);
	let wrapperEl: HTMLDivElement | undefined;
	let triggerEl: HTMLButtonElement | undefined;
	let menuEl: HTMLDivElement | undefined = $state();
	let menuPos = $state<{ top: number; left: number } | null>(null);
	let itemRefs: (HTMLButtonElement | null)[] = [];

	function enabledIndexes(): number[] {
		return items.reduce<number[]>((acc, item, i) => {
			if (!item.disabled) acc.push(i);
			return acc;
		}, []);
	}

	function openMenu() {
		if (disabled || items.length === 0) return;
		open = true;
		const enabled = enabledIndexes();
		activeIndex = enabled[0] ?? -1;
		queueMicrotask(() => itemRefs[activeIndex]?.focus());
	}

	function closeMenu({ refocusTrigger = false }: { refocusTrigger?: boolean } = {}) {
		open = false;
		menuPos = null;
		activeIndex = -1;
		if (refocusTrigger) triggerEl?.focus();
	}

	function toggleMenu() {
		if (open) {
			closeMenu();
		} else {
			openMenu();
		}
	}

	function selectItem(item: DropdownItem) {
		if (item.disabled) return;
		item.onSelect();
		closeMenu({ refocusTrigger: true });
	}

	function moveFocus(delta: 1 | -1) {
		const enabled = enabledIndexes();
		if (enabled.length === 0) return;
		const pos = enabled.indexOf(activeIndex);
		const nextPos = (pos + delta + enabled.length) % enabled.length;
		activeIndex = enabled[nextPos];
		itemRefs[activeIndex]?.focus();
	}

	function handleMenuKeydown(event: KeyboardEvent) {
		switch (event.key) {
			case 'ArrowDown':
				event.preventDefault();
				moveFocus(1);
				break;
			case 'ArrowUp':
				event.preventDefault();
				moveFocus(-1);
				break;
			case 'Home': {
				event.preventDefault();
				const enabled = enabledIndexes();
				if (enabled.length > 0) {
					activeIndex = enabled[0];
					itemRefs[activeIndex]?.focus();
				}
				break;
			}
			case 'End': {
				event.preventDefault();
				const enabled = enabledIndexes();
				if (enabled.length > 0) {
					activeIndex = enabled[enabled.length - 1];
					itemRefs[activeIndex]?.focus();
				}
				break;
			}
			case 'Escape':
				event.preventDefault();
				closeMenu({ refocusTrigger: true });
				break;
			case 'Tab':
				// Don't trap focus; let it leave naturally, but close first.
				closeMenu();
				break;
		}
	}

	function handleTriggerKeydown(event: KeyboardEvent) {
		if ((event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') && !open) {
			event.preventDefault();
			openMenu();
		}
	}

	function handleWindowClick(event: MouseEvent) {
		if (!open || !wrapperEl) return;
		if (!wrapperEl.contains(event.target as Node)) {
			closeMenu();
		}
	}

	function handleWindowKeydown(event: KeyboardEvent) {
		if (open && event.key === 'Escape') {
			closeMenu({ refocusTrigger: true });
		}
	}

	// Space between the trigger and the menu, and between the menu and the viewport edge.
	const MENU_GAP = 4;

	function placeMenu() {
		if (!open || !triggerEl || !menuEl) return;
		const t = triggerEl.getBoundingClientRect();
		const m = menuEl.getBoundingClientRect();
		const fitsBelow = window.innerHeight - t.bottom >= m.height + MENU_GAP;
		const fitsAbove = t.top >= m.height + MENU_GAP;
		const top = !fitsBelow && fitsAbove ? t.top - m.height - MENU_GAP : t.bottom + MENU_GAP;
		const wanted = align === 'right' ? t.right - m.width : t.left;
		const left = Math.max(MENU_GAP, Math.min(wanted, window.innerWidth - m.width - MENU_GAP));
		menuPos = { top, left };
	}

	$effect(() => {
		if (!open || !menuEl) return;
		placeMenu();
		window.addEventListener('scroll', placeMenu, true);
		window.addEventListener('resize', placeMenu);
		return () => {
			window.removeEventListener('scroll', placeMenu, true);
			window.removeEventListener('resize', placeMenu);
		};
	});

	onMount(() => {
		document.addEventListener('click', handleWindowClick);
		document.addEventListener('keydown', handleWindowKeydown);
		return () => {
			document.removeEventListener('click', handleWindowClick);
			document.removeEventListener('keydown', handleWindowKeydown);
		};
	});
</script>

<div class="dropdown" bind:this={wrapperEl}>
	<button
		type="button"
		bind:this={triggerEl}
		class={triggerClass ?? 'btn btn-secondary dropdown-trigger'}
		aria-haspopup="menu"
		aria-expanded={open}
		aria-label={trigger ? label : undefined}
		{disabled}
		onclick={toggleMenu}
		onkeydown={handleTriggerKeydown}
	>
		{#if trigger}
			{@render trigger({ open })}
		{:else}
			{label}
			<Icon name="chevron-down" size={14} />
		{/if}
	</button>
	{#if open}
		<div
			bind:this={menuEl}
			class="menu dropdown-menu"
			style:top={menuPos ? `${menuPos.top}px` : undefined}
			style:left={menuPos ? `${menuPos.left}px` : undefined}
			role="menu"
			tabindex="-1"
			aria-label={label}
			onkeydown={handleMenuKeydown}
		>
			{#each items as item, index (item.id)}
				<button
					bind:this={itemRefs[index]}
					type="button"
					role="menuitem"
					class="menu-item dropdown-item"
					class:danger={item.danger}
					tabindex={activeIndex === index ? 0 : -1}
					disabled={item.disabled}
					onclick={() => selectItem(item)}
				>
					{#if item.icon}
						<Icon name={item.icon} size={14} />
					{/if}
					{item.label}
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.dropdown {
		position: relative;
		display: inline-block;
	}

	/* Fixed, so an ancestor that scrolls (a table) can't clip it. Placed before the first paint. */
	.dropdown-menu {
		position: fixed;
		top: 0;
		left: 0;
		z-index: var(--z-dropdown);
	}

	.dropdown-item:disabled {
		color: var(--color-text-disabled);
		background: none;
		cursor: not-allowed;
	}
</style>
