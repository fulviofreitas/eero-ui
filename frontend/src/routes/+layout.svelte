<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { get } from 'svelte/store';
	import { page } from '$app/state';
	import { goto, afterNavigate, onNavigate } from '$app/navigation';
	import { shouldUseViewTransition } from '#lib/motion.js';
	import {
		createGoSequence,
		isCommandPaletteShortcut,
		isSearchKey,
		isShortcutsHelpKey,
		isTypingTarget
	} from '#lib/shortcuts.js';
	import {
		authStore,
		isAuthenticated,
		isAuthLoading,
		networksStore,
		selectedNetwork,
		selectedNetworkId,
		devicesStore,
		DEVICE_FILTERS_STORAGE_KEY,
		entitlementsStore,
		roamingStore,
		userEmail,
		userName,
		userRole
	} from '$stores';
	import { uiStore, theme } from '#lib/stores/ui.js';
	import { api } from '$api/client';
	import { BREAKPOINTS } from '#lib/breakpoints.js';
	import Toast from '$components/common/Toast.svelte';
	import ConfirmDialog from '$components/common/ConfirmDialog.svelte';
	import Icon from '$components/common/Icon.svelte';
	import Sidebar from '$components/shell/Sidebar.svelte';
	import TopBar from '$components/shell/TopBar.svelte';
	import { deriveBreadcrumbs } from '$components/shell/breadcrumbs.js';
	import { navHref } from '$components/shell/nav.js';
	import { shellInventory } from '$components/shell/inventory.js';
	import IconSprite from '#lib/icons/IconSprite.svelte';
	import { loadPlugins } from '#lib/plugins/registry.js';
	import '../app.css';

	interface Props {
		children?: import('svelte').Snippet;
	}

	const DRAWER_ID = 'app-sidebar';

	let { children }: Props = $props();
	let initialized = $state(false);
	let eeroClientVersion: string | null = $state(null);
	let commandPaletteOpen = $state(false);
	let shortcutsHelpOpen = $state(false);

	// The palette (with its settings index) and the shortcuts sheet are loaded on first use, not
	// with every page. The first ⌘K / "?" / button press imports the chunk and opens it.
	type PaletteComponent = typeof import('$components/common/CommandPalette.svelte').default;
	type HelpComponent = typeof import('$components/common/ShortcutsHelp.svelte').default;
	let CommandPalette: PaletteComponent | null = $state(null);
	let ShortcutsHelp: HelpComponent | null = $state(null);
	let paletteImport: Promise<unknown> | null = null;
	let helpImport: Promise<unknown> | null = null;

	function openCommandPalette() {
		if (CommandPalette) {
			commandPaletteOpen = true;
			return;
		}
		paletteImport ??= import('$components/common/CommandPalette.svelte').then(
			(m) => {
				CommandPalette = m.default;
				// The session may have ended while the chunk was loading.
				commandPaletteOpen = get(isAuthenticated);
			},
			() => {
				paletteImport = null;
				uiStore.error('Search could not be loaded. Check your connection and try again.');
			}
		);
	}

	function openShortcutsHelp() {
		if (ShortcutsHelp) {
			shortcutsHelpOpen = true;
			return;
		}
		helpImport ??= import('$components/common/ShortcutsHelp.svelte').then(
			(m) => {
				ShortcutsHelp = m.default;
				shortcutsHelpOpen = get(isAuthenticated);
			},
			() => {
				helpImport = null;
				uiStore.error('Keyboard shortcuts could not be loaded. Try again.');
			}
		);
	}

	// Persistent sidebar from 1024px; below that it is an overlay drawer (closed by default).
	let viewportWidth = $state(typeof window !== 'undefined' ? window.innerWidth : BREAKPOINTS.lg);
	const isDesktop = $derived(viewportWidth >= BREAKPOINTS.lg);
	let drawerOpen = $state(false);
	let menuButton: HTMLButtonElement | undefined = $state();
	let navEl: HTMLElement | undefined = $state();

	$effect(() => {
		if (isDesktop) drawerOpen = false;
	});

	async function openDrawer() {
		drawerOpen = true;
		await tick();
		navEl?.querySelector<HTMLElement>('a')?.focus();
	}

	async function closeDrawer({ restoreFocus = true } = {}) {
		if (!drawerOpen) return;
		drawerOpen = false;
		if (!restoreFocus) return;
		await tick();
		menuButton?.focus();
	}

	const goSequence = createGoSequence();

	function hasOpenModal(): boolean {
		return document.querySelector('[aria-modal="true"]') !== null;
	}

	function handleWindowKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && drawerOpen && !isDesktop) {
			void closeDrawer();
			return;
		}

		// The command palette and shortcuts are authenticated-only surfaces (S1): they search
		// account data (devices/eeros/profiles/networks) that must not be reachable from /login.
		if (!$isAuthenticated) return;

		// ⌘K / Ctrl+K always opens the command palette, even while typing elsewhere - it IS the
		// modifier combo the "ignore while typing" rule carves out an exception for.
		if (isCommandPaletteShortcut(event)) {
			event.preventDefault();
			openCommandPalette();
			return;
		}

		// Every other shortcut is a bare key: never while typing in a field (a "?" or "/" in a
		// search box stays literal) and never behind an open dialog.
		if (isTypingTarget(event.target) || commandPaletteOpen || shortcutsHelpOpen || hasOpenModal()) {
			goSequence.reset();
			return;
		}

		if (isShortcutsHelpKey(event)) {
			event.preventDefault();
			goSequence.reset();
			openShortcutsHelp();
			return;
		}

		if (isSearchKey(event)) {
			event.preventDefault();
			goSequence.reset();
			openCommandPalette();
			return;
		}

		const target = goSequence.handle(event);
		if (target) {
			const href = navHref(target, $selectedNetworkId);
			if (href) {
				event.preventDefault();
				goto(href);
			}
		}
	}

	// S1: on logout AND on a 401-driven `auth:unauthorized` transition, drop every cache that
	// holds account data so a subsequent login (possibly to a different account, on a shared
	// machine) never sees a stale previous session's devices/networks/entitlements or search
	// history. The command palette is unmounted below as well.
	function resetSessionState(): void {
		devicesStore.clear();
		networksStore.clear();
		entitlementsStore.clear();
		roamingStore.clear();
		shellInventory.clear();
		if (typeof localStorage !== 'undefined') {
			localStorage.removeItem('commandPalette:recent');
			localStorage.removeItem(DEVICE_FILTERS_STORAGE_KEY);
		}
	}

	let wasAuthenticated = false;
	$effect(() => {
		const authed = $isAuthenticated;
		if (wasAuthenticated && !authed) {
			resetSessionState();
			commandPaletteOpen = false;
			shortcutsHelpOpen = false;
		}
		wasAuthenticated = authed;
	});

	onMount(async () => {
		uiStore.initTheme();

		// Fetch API version info
		try {
			const health = await api.health();
			eeroClientVersion = health.eero_client_version;
		} catch {
			// Silently ignore - version display is non-critical
		}

		await authStore.checkStatus();
		initialized = true;
	});

	// Fetch networks when authenticated. Awaited (issue #401): `networksStore.fetch()`
	// re-asserts the preferred network on the backend before it resolves, and pages
	// (dashboard, devices, eeros, ...) fetch network-scoped data from their own
	// `onMount` reactively off `$selectedNetworkId` - that data must not be requested
	// until the backend's preferred network matches the frontend's selection. The shell's
	// inventory (sidebar counts, breadcrumb names) follows the same rule; devices load only when
	// no page has already loaded or started loading them.
	$effect(() => {
		if (initialized && $isAuthenticated) {
			void loadPlugins();
			void networksStore.fetch().then(() => {
				const networkId = get(selectedNetworkId);
				if (!networkId) return;
				void shellInventory.load(networkId);
				const devices = get(devicesStore);
				if (!devices.lastUpdated && !devices.loading) void devicesStore.fetch();
			});
		}
	});

	// Fetch entitlements once per selected network - this is
	// the single call that gates every premium card and unverified/
	// settings-class write control, so it must fire on the initial
	// auto-selected network too, not only on an explicit switch.
	$effect(() => {
		const networkId = $selectedNetwork?.id;
		if (networkId) {
			entitlementsStore.fetch(networkId);
		} else {
			entitlementsStore.clear();
		}
	});

	// Reactive navigation guard
	$effect(() => {
		if (
			initialized &&
			!$isAuthLoading &&
			!$isAuthenticated &&
			!page.url.pathname.startsWith('/login')
		) {
			goto('/login');
		}
	});

	const crumbs = $derived(
		deriveBreadcrumbs(page.url.pathname, {
			status: page.status,
			deviceName: (id) => {
				const d = $devicesStore.devices.find((device) => device.id === id);
				return d ? d.display_name || d.nickname || d.hostname || d.mac : null;
			},
			eeroName: (id) => {
				const e = $shellInventory.eeros?.find((eero) => eero.id === id);
				return e ? e.location || e.model : null;
			},
			profileName: (id) => $shellInventory.profiles?.find((p) => p.id === id)?.name
		})
	);

	const navCounts = $derived({
		devices: $devicesStore.lastUpdated ? $devicesStore.devices.length : null,
		eeros: $shellInventory.eeros?.length ?? null,
		profiles: $shellInventory.profiles?.length ?? null
	});

	afterNavigate(({ shallow }) => {
		if (shallow) return;
		void closeDrawer({ restoreFocus: false });
	});

	// Motion polish: wrap route changes in a View Transition when the browser
	// supports it and the user hasn't asked for reduced motion (shouldUseViewTransition - see
	// lib/motion.ts). SvelteKit's own `document.startViewTransition` promise settles once the DOM
	// update `navigation.complete` resolves, so the whole thing is a one-line guard around that.
	onNavigate((navigation) => {
		if (navigation.shallow) return;
		if (!shouldUseViewTransition()) return;

		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});

	async function handleLogout() {
		resetSessionState();
		await authStore.logout();
		goto('/login');
	}

	async function handleNetworkChange(networkId: string) {
		await networksStore.selectNetwork(networkId);
		// Refresh network-scoped shell data for the new network
		devicesStore.clear();
		devicesStore.fetch(true);
		void shellInventory.load(networkId);
	}
</script>

<!--
  Root Layout

  The app shell: grouped sidebar (persistent from 1024px, drawer below), one-row top bar with
  breadcrumbs, network switcher, search, theme and user menu, and the single `.page` container
  every route renders into. Fonts (Inter, JetBrains Mono) are self-hosted via @font-face in
  app.css - no external Google Fonts request.
-->

<svelte:window onkeydown={handleWindowKeydown} bind:innerWidth={viewportWidth} />

<IconSprite />

{#if !initialized || $isAuthLoading}
	<div class="loading-screen">
		<div class="loading-content">
			<span class="loading-spinner large"></span>
			<span>Loading...</span>
		</div>
	</div>
{:else if !$isAuthenticated && !page.url.pathname.startsWith('/login')}
	<div class="loading-screen"><span>Redirecting to login...</span></div>
{:else if page.url.pathname.startsWith('/login')}
	<!-- Login page - no shell -->
	<main class="login-layout">
		<button
			type="button"
			class="btn btn-ghost btn-icon login-theme-toggle"
			onclick={() => uiStore.toggleTheme()}
			title={$theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
			aria-label={$theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
		>
			<Icon name={$theme === 'dark' ? 'sun' : 'moon'} />
		</button>
		{@render children?.()}
	</main>
{:else}
	<a href="#main-content" class="skip-link">Skip to main content</a>
	<div class="app">
		<Sidebar
			id={DRAWER_ID}
			pathname={page.url.pathname}
			networkId={$selectedNetworkId}
			counts={navCounts}
			apiVersion={eeroClientVersion}
			uiVersion={__APP_VERSION__}
			drawer={!isDesktop}
			open={drawerOpen}
			inert={!isDesktop && !drawerOpen}
			onClose={() => closeDrawer()}
			bind:navEl
		/>

		{#if drawerOpen && !isDesktop}
			<div class="scrim" role="presentation" onclick={() => closeDrawer()}></div>
		{/if}

		<div class="main" inert={!isDesktop && drawerOpen}>
			<TopBar
				{crumbs}
				networks={$networksStore.networks}
				selectedNetwork={$selectedNetwork}
				drawer={!isDesktop}
				{drawerOpen}
				drawerId={DRAWER_ID}
				theme={$theme}
				userName={$userName}
				userEmail={$userEmail}
				userRole={$userRole}
				bind:menuButton
				onOpenDrawer={openDrawer}
				onNetworkChange={handleNetworkChange}
				onSearch={openCommandPalette}
				onToggleTheme={() => uiStore.toggleTheme()}
				onAccount={() => goto('/account')}
				onShortcuts={openShortcutsHelp}
				onSignOut={handleLogout}
			/>

			<main class="page" id="main-content" tabindex="-1">
				{@render children?.()}
			</main>
		</div>
	</div>
{/if}

<!-- Global components -->
<Toast />
<ConfirmDialog />
<!-- S1: authenticated-only - both search account data, so neither should exist (let alone be
     reachable via ⌘K/"?") once the session ends. -->
{#if $isAuthenticated}
	{#if CommandPalette}
		<CommandPalette bind:open={commandPaletteOpen} />
	{/if}
	{#if ShortcutsHelp}
		<ShortcutsHelp bind:open={shortcutsHelpOpen} />
	{/if}
{/if}

<style>
	/* Visually hidden until focused, then pinned to the top above the shell. */
	.skip-link {
		position: absolute;
		left: -9999px;
		top: 0;
		z-index: var(--z-toast);
		padding: var(--space-2) var(--space-4);
		background: var(--color-accent);
		color: var(--color-text-on-fill);
		border-radius: var(--radius-md);
	}

	.skip-link:focus-visible {
		left: var(--space-4);
		top: var(--space-4);
	}

	.loading-screen {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 100vh;
		color: var(--color-text-secondary);
	}

	.loading-content {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-4);
	}

	.loading-spinner.large {
		width: 40px;
		height: 40px;
		border-width: 3px;
	}

	.login-layout {
		min-height: 100vh;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.login-theme-toggle {
		position: fixed;
		top: var(--space-4);
		right: var(--space-4);
		z-index: var(--z-sticky);
	}

	.app {
		display: grid;
		grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
		min-height: 100vh;
	}

	.main {
		min-width: 0;
	}

	.page:focus {
		outline: none;
	}

	.scrim {
		position: fixed;
		inset: 0;
		background: var(--color-scrim);
		z-index: calc(var(--z-sidebar) - 1);
	}

	@media (max-width: 1023px) {
		.app {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
