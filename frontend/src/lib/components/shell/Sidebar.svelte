<!--
  Sidebar

  Grouped primary navigation (Monitor, Inventory, Configure) from shell/nav.ts. Persistent from
  1024px; below that the root layout shows it as an overlay drawer. The layout owns the drawer
  state and passes `inert` while the drawer is closed, so hidden links are never focusable.
-->
<script lang="ts">
	import Icon from '$components/common/Icon.svelte';
	import { NAV_GROUPS, navHref, activeNavId, type NavId } from './nav';
	import { pluginNavItems } from '#lib/plugins/registry.js';

	interface Props {
		pathname: string;
		networkId: string | null;
		/** Inventory counts; a missing or null count is not shown (not loaded yet). */
		counts?: Partial<Record<NavId, number | null>>;
		apiVersion?: string | null;
		uiVersion: string;
		/** Drawer mode (below 1024px): shows the close button. */
		drawer?: boolean;
		open?: boolean;
		inert?: boolean;
		onClose?: () => void;
		id?: string;
		navEl?: HTMLElement;
	}

	let {
		pathname,
		networkId,
		counts = {},
		apiVersion = null,
		uiVersion,
		drawer = false,
		open = false,
		inert = false,
		onClose,
		id = 'app-sidebar',
		navEl = $bindable()
	}: Props = $props();

	const activeId = $derived(activeNavId(pathname));

	const groups = $derived(
		NAV_GROUPS.map((group) => ({
			...group,
			items: group.items
				.map((item) => ({ ...item, href: navHref(item.id, networkId) }))
				.filter((item): item is typeof item & { href: string } => item.href !== null)
		})).filter((group) => group.items.length > 0)
	);
</script>

<aside {id} class="sidebar" class:drawer class:open aria-label="Primary" {inert}>
	<div class="sidebar-brand">
		<a class="brand-link" href="/">
			<img src="/logo.png" alt="" class="brand-mark" width="28" height="28" />
			<span>eero-ui</span>
		</a>
		{#if drawer}
			<button type="button" class="btn btn-ghost btn-icon drawer-close" onclick={onClose}>
				<Icon name="close" label="Close navigation" />
			</button>
		{/if}
	</div>

	<nav aria-label="Main" bind:this={navEl}>
		{#each groups as group (group.label)}
			<h2 class="nav-group t-eyebrow">{group.label}</h2>
			<ul>
				{#each group.items as item (item.id)}
					{@const count = counts[item.id]}
					<li>
						<a
							class="nav-item"
							href={item.href}
							aria-current={activeId === item.id ? 'page' : undefined}
						>
							<Icon name={item.icon} size={18} />
							<span>{item.label}</span>
							{#if count !== undefined && count !== null}
								<span class="nav-count badge">{count}</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		{/each}
		<h2 class="nav-group t-eyebrow">Integrations</h2>
		<ul>
			{#each [{ path: '/mqtt', label: 'MQTT', icon: 'plug' as const }, ...$pluginNavItems] as item (item.path)}
				<li>
					<a
						class="nav-item"
						href={item.path}
						aria-current={pathname === item.path || pathname.startsWith(`${item.path}/`)
							? 'page'
							: undefined}
					>
						<Icon name={item.icon} size={18} />
						<span>{item.label}</span>
					</a>
				</li>
			{/each}
		</ul>
	</nav>

	<div class="sidebar-footer">
		<a href="https://github.com/fulviofreitas/eero-ui" target="_blank" rel="noopener noreferrer">
			<span>eero-ui</span><span class="mono">v{uiVersion}</span>
		</a>
		{#if apiVersion}
			<a href="https://github.com/fulviofreitas/eero-api" target="_blank" rel="noopener noreferrer">
				<span>eero-api</span><span class="mono">v{apiVersion}</span>
			</a>
		{/if}
	</div>
</aside>

<style>
	.sidebar {
		position: sticky;
		top: 0;
		height: 100vh;
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding: var(--space-3);
		background: var(--color-bg-surface);
		border-right: 1px solid var(--color-border);
		overflow-y: auto;
		z-index: var(--z-sidebar);
	}

	.sidebar-brand {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
	}

	.brand-link {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		height: 40px;
		padding: 0 var(--space-2);
		font-weight: var(--weight-semibold);
		font-size: var(--text-md);
		color: var(--color-text-primary);
	}

	.brand-link:hover {
		text-decoration: none;
	}

	.brand-mark {
		object-fit: contain;
	}

	nav ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.nav-group {
		margin: var(--space-4) 0 0;
		padding: 0 var(--space-2) var(--space-1);
	}

	/* Base look comes from the global .nav-item (app.css); the sidebar rows are taller. */
	.nav-item {
		min-height: var(--control-md);
	}

	.nav-item[aria-current='page'] .nav-count {
		color: var(--color-text-primary);
	}

	.nav-count {
		margin-left: auto;
	}

	.sidebar-footer {
		margin-top: auto;
		padding: var(--space-2);
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		font-size: var(--text-xs);
	}

	.sidebar-footer a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 24px;
		color: var(--color-text-muted);
	}

	.sidebar-footer a:hover {
		color: var(--color-accent);
	}

	@media (max-width: 1023px) {
		.sidebar {
			position: fixed;
			inset: 0 auto 0 0;
			width: min(280px, 85vw);
			transform: translateX(-100%);
			visibility: hidden;
			box-shadow: var(--shadow-lg);
			/* Closing: stay visible until the slide-out ends. */
			transition:
				transform var(--transition-normal),
				visibility 0s linear var(--duration-normal);
		}

		/* Opening: visible at once, so focus can move into the drawer on the same frame. */
		.sidebar.open {
			transform: none;
			visibility: visible;
			transition:
				transform var(--transition-normal),
				visibility 0s;
		}
	}
</style>
