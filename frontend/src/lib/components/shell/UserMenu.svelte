<!--
  User menu

  Avatar (initials) button in the top bar. Opens a popover with the signed-in name and humanised
  role, then a `role="menu"` with Account, Keyboard shortcuts, the theme switch (below 768px only,
  where the top bar drops its theme button) and Sign out.

  Keyboard: Enter/Space/ArrowDown on the button opens and focuses the first item; ArrowUp/Down,
  Home/End move; Escape closes and returns focus to the button; Tab closes. Outside click closes.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '$components/common/Icon.svelte';
	import { userInitials, humanizeRole } from './user';

	interface Props {
		name?: string | null;
		email?: string | null;
		role?: string | null;
		theme: 'light' | 'dark';
		onAccount: () => void;
		onShortcuts: () => void;
		onToggleTheme: () => void;
		onSignOut: () => void;
	}

	let {
		name = null,
		email = null,
		role = null,
		theme,
		onAccount,
		onShortcuts,
		onToggleTheme,
		onSignOut
	}: Props = $props();

	let open = $state(false);
	let wrapperEl: HTMLDivElement | undefined = $state();
	let triggerEl: HTMLButtonElement | undefined = $state();
	let menuEl: HTMLDivElement | undefined = $state();

	const displayName = $derived(name || email || 'Signed in');
	const roleLabel = $derived(humanizeRole(role));
	const initials = $derived(userInitials(name, email));
	const themeLabel = $derived(theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
	// Starts with the visible initials so the name contains the label (WCAG 2.5.3).
	const triggerLabel = $derived(
		`${initials}, account menu: ${displayName}${roleLabel ? `, ${roleLabel}` : ''}`
	);

	function items(): HTMLButtonElement[] {
		if (!menuEl) return [];
		return Array.from(menuEl.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).filter(
			(el) => el.offsetParent !== null || !el.closest('.show-mobile')
		);
	}

	function focusItem(index: number) {
		const list = items();
		if (list.length === 0) return;
		const i = (index + list.length) % list.length;
		list.forEach((el, n) => (el.tabIndex = n === i ? 0 : -1));
		list[i].focus();
	}

	function openMenu(focusLast = false) {
		open = true;
		queueMicrotask(() => focusItem(focusLast ? -1 : 0));
	}

	function close(refocus = false) {
		open = false;
		if (refocus) triggerEl?.focus();
	}

	function select(action: () => void) {
		close(true);
		action();
	}

	function handleTriggerKeydown(event: KeyboardEvent) {
		if (open) return;
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			openMenu(event.key === 'ArrowUp');
		}
	}

	function handleMenuKeydown(event: KeyboardEvent) {
		const list = items();
		const current = list.indexOf(document.activeElement as HTMLButtonElement);
		switch (event.key) {
			case 'ArrowDown':
				event.preventDefault();
				focusItem(current + 1);
				break;
			case 'ArrowUp':
				event.preventDefault();
				focusItem(current - 1);
				break;
			case 'Home':
				event.preventDefault();
				focusItem(0);
				break;
			case 'End':
				event.preventDefault();
				focusItem(-1);
				break;
			case 'Escape':
				event.preventDefault();
				event.stopPropagation();
				close(true);
				break;
			case 'Tab':
				close();
				break;
		}
	}

	onMount(() => {
		const onClick = (event: MouseEvent) => {
			if (open && wrapperEl && !wrapperEl.contains(event.target as Node)) close();
		};
		document.addEventListener('click', onClick);
		return () => document.removeEventListener('click', onClick);
	});
</script>

<div class="user-menu" bind:this={wrapperEl}>
	<button
		type="button"
		class="avatar"
		bind:this={triggerEl}
		aria-haspopup="menu"
		aria-expanded={open}
		aria-controls="user-menu-popover"
		aria-label={triggerLabel}
		onclick={() => (open ? close() : openMenu())}
		onkeydown={handleTriggerKeydown}
	>
		<span aria-hidden="true">{initials}</span>
	</button>

	{#if open}
		<div class="menu user-popover" id="user-menu-popover">
			<div class="menu-label user-identity">
				<span class="user-name">{displayName}</span>
				{#if roleLabel}<span class="t-meta">{roleLabel}</span>{/if}
			</div>
			<div class="menu-sep"></div>
			<div
				role="menu"
				tabindex="-1"
				aria-label="Account"
				bind:this={menuEl}
				onkeydown={handleMenuKeydown}
			>
				<button
					type="button"
					role="menuitem"
					class="menu-item"
					tabindex="-1"
					onclick={() => select(onAccount)}
				>
					<Icon name="person" />Account
				</button>
				<button
					type="button"
					role="menuitem"
					class="menu-item"
					tabindex="-1"
					onclick={() => select(onShortcuts)}
				>
					<Icon name="help-circle" />Keyboard shortcuts<kbd class="kbd">?</kbd>
				</button>
				<div class="show-mobile">
					<button
						type="button"
						role="menuitem"
						class="menu-item"
						tabindex="-1"
						onclick={() => select(onToggleTheme)}
					>
						<Icon name={theme === 'dark' ? 'sun' : 'moon'} />{themeLabel}
					</button>
				</div>
				<div class="menu-sep" role="separator"></div>
				<button
					type="button"
					role="menuitem"
					class="menu-item"
					tabindex="-1"
					onclick={() => select(onSignOut)}
				>
					<Icon name="log-out" />Sign out
				</button>
			</div>
		</div>
	{/if}
</div>

<style>
	.user-menu {
		position: relative;
		display: inline-flex;
	}

	.avatar {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		flex: none;
		border-radius: var(--radius-full);
		background: var(--color-bg-muted);
		color: var(--color-text-primary);
		font-size: var(--text-sm);
		font-weight: var(--weight-semibold);
		border: 1px solid var(--color-border-control);
		cursor: pointer;
	}

	.user-popover {
		position: absolute;
		top: calc(100% + var(--space-2));
		right: 0;
		z-index: var(--z-dropdown);
		min-width: 220px;
		white-space: nowrap;
	}

	.user-identity {
		display: flex;
		flex-direction: column;
	}

	.user-name {
		font-weight: var(--weight-semibold);
		color: var(--color-text-primary);
	}
</style>
