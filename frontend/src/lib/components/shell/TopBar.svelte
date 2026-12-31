<!--
  Top bar

  One row, `--topbar-height` tall, solid background: hamburger (below 1024px only), breadcrumbs
  (only the current page below 768px), network switcher with a text status, global search (opens
  the command palette; the label hides below 1024px, the icon stays), theme button (from 768px;
  below that it lives in the user menu) and the user menu.

  The network switcher is a native `<select>` laid over the pill, so it keeps the platform picker
  and keyboard behaviour; the pill shows the name and a text status, never a colour-only dot.
  While a settings-class write (rename, DNS, ...) is applying to the selected network, the status
  reads "Applying…" (warning) instead of Online/Offline. It shows only while the request is in
  flight; the restart that follows is not tracked here.
-->
<script lang="ts">
	import Icon from '$components/common/Icon.svelte';
	import Breadcrumbs from '$components/common/Breadcrumbs.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import UserMenu from './UserMenu.svelte';
	import { applyingNetworks } from '#lib/stores/settingsLock.js';
	import type { Crumb } from './breadcrumbs';
	import type { NetworkSummary } from '$api/types';

	interface Props {
		crumbs: Crumb[];
		networks: NetworkSummary[];
		selectedNetwork: NetworkSummary | null;
		/** Shows the hamburger (drawer mode, below 1024px). */
		drawer: boolean;
		drawerOpen: boolean;
		drawerId: string;
		theme: 'light' | 'dark';
		userName?: string | null;
		userEmail?: string | null;
		userRole?: string | null;
		menuButton?: HTMLButtonElement;
		onOpenDrawer: () => void;
		onNetworkChange: (networkId: string) => void;
		onSearch: () => void;
		onToggleTheme: () => void;
		onAccount: () => void;
		onShortcuts: () => void;
		onSignOut: () => void;
	}

	let {
		crumbs,
		networks,
		selectedNetwork,
		drawer,
		drawerOpen,
		drawerId,
		theme,
		userName = null,
		userEmail = null,
		userRole = null,
		menuButton = $bindable(),
		onOpenDrawer,
		onNetworkChange,
		onSearch,
		onToggleTheme,
		onAccount,
		onShortcuts,
		onSignOut
	}: Props = $props();

	const restarting = $derived(!!selectedNetwork && $applyingNetworks.has(selectedNetwork.id));
	const themeLabel = $derived(theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
</script>

<header class="topbar">
	{#if drawer}
		<button
			type="button"
			class="btn btn-ghost btn-icon"
			bind:this={menuButton}
			aria-label="Open navigation"
			aria-expanded={drawerOpen}
			aria-controls={drawerId}
			onclick={onOpenDrawer}
		>
			<Icon name="menu" />
		</button>
	{/if}

	<Breadcrumbs items={crumbs} class="topbar-crumbs" />

	<div class="spacer"></div>

	{#if networks.length > 0 && selectedNetwork}
		<div class="network-switcher">
			<span class="switcher-name" aria-hidden="true">{selectedNetwork.name}</span>
			{#if restarting}
				<StatusBadge status="applying" label="Applying…" tone="warning" showDot={false} />
			{:else}
				<StatusBadge status={selectedNetwork.status} showDot={false} />
			{/if}
			<Icon name="chevron-down" size={14} />
			<select
				class="switcher-select"
				aria-label="Network"
				value={selectedNetwork.id}
				onchange={(e) => onNetworkChange(e.currentTarget.value)}
			>
				{#each networks as network (network.id)}
					<option value={network.id}>{network.name}</option>
				{/each}
			</select>
		</div>
	{/if}

	<button type="button" class="search-trigger" onclick={onSearch}>
		<Icon name="search" />
		<span class="search-label">Search devices, settings, actions…</span>
		<kbd class="kbd" aria-hidden="true">⌘K</kbd>
	</button>

	<button
		type="button"
		class="btn btn-ghost btn-icon theme-button"
		aria-label={themeLabel}
		title={themeLabel}
		onclick={onToggleTheme}
	>
		<Icon name={theme === 'dark' ? 'sun' : 'moon'} />
	</button>

	<UserMenu
		name={userName}
		email={userEmail}
		role={userRole}
		{theme}
		{onAccount}
		{onShortcuts}
		{onToggleTheme}
		{onSignOut}
	/>
</header>

<style>
	.topbar {
		position: sticky;
		top: 0;
		z-index: var(--z-sticky);
		display: flex;
		align-items: center;
		gap: var(--space-3);
		height: var(--topbar-height);
		padding: 0 var(--page-gutter);
		background: var(--color-bg-canvas);
		border-bottom: 1px solid var(--color-border);
	}

	.spacer {
		flex: 1;
	}

	.topbar :global(.topbar-crumbs) {
		min-width: 0;
		overflow: hidden;
	}

	/* The crumbs clip to ellipsis, so their focus ring is drawn inside the link. */
	.topbar :global(.topbar-crumbs a:focus-visible) {
		outline-offset: -2px;
	}

	.network-switcher {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		min-width: 0;
		height: var(--control-md);
		padding: 0 var(--space-3);
		border: 1px solid var(--color-border-control);
		border-radius: var(--radius-md);
		background: var(--color-bg-surface);
		font-weight: var(--weight-medium);
	}

	.network-switcher:hover {
		background: var(--color-bg-muted);
	}

	.network-switcher:focus-within {
		outline: 2px solid var(--color-focus);
		outline-offset: 2px;
	}

	.switcher-name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* The real control: transparent, covering the whole pill, so a click anywhere opens it. */
	.switcher-select {
		position: absolute;
		inset: 0;
		width: 100%;
		opacity: 0;
		cursor: pointer;
		font: inherit;
	}

	.search-trigger {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		width: 340px;
		flex: none;
		height: var(--control-md);
		padding: 0 var(--space-3);
		border: 1px solid var(--color-border-control);
		border-radius: var(--radius-md);
		background: var(--color-bg-inset);
		color: var(--color-text-muted);
		font: inherit;
		cursor: pointer;
		text-align: left;
		white-space: nowrap;
		overflow: hidden;
	}

	.search-label {
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.search-trigger .kbd {
		margin-left: auto;
	}

	@media (max-width: 1023px) {
		.search-trigger {
			width: var(--control-md);
			justify-content: center;
			padding: 0;
		}

		/* Visually hidden, still the button's accessible name. */
		.search-label {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip: rect(0, 0, 0, 0);
		}

		.search-trigger .kbd {
			display: none;
		}
	}

	@media (max-width: 767px) {
		.topbar {
			gap: var(--space-1);
		}

		/* The page name keeps its room; the network name gives way first. */
		.topbar :global(.topbar-crumbs) {
			flex: none;
			max-width: 40%;
		}

		.spacer {
			flex: 0 0 var(--space-1);
		}

		.topbar :global(.crumb-parent),
		.topbar :global(.crumb-sep) {
			display: none;
		}

		.network-switcher {
			flex: 0 1 auto;
			padding: 0 var(--space-2);
		}

		.network-switcher > :global(.icon) {
			display: none;
		}

		.theme-button {
			display: none;
		}
	}
</style>
