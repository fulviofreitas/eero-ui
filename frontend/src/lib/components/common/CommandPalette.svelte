<!--
  Command Palette

  ⌘K / Ctrl+K global search over devices, eeros, profiles and networks. Built
  on the Modal primitive (`size="lg"` - see Modal.svelte) rather than a bespoke overlay, so it
  inherits the shared backdrop/focus-trap/Escape/focus-restore behaviour for free.

  Data comes from the existing stores (devicesStore, networksStore) and from the shell's
  eero/profile cache (shell/inventory.ts), loaded once per selected network. "Pages" lists every
  shell destination (shell/nav.ts) including each network settings section, and "Settings"
  indexes setting names (Wi-Fi password, DHCP, UPnP, …) to the section that holds them. Both only
  navigate: nothing in the palette runs a write.

  Ranking is a simple case-insensitive prefix > substring score across each entity's searchable
  fields (name/hostname/ip/mac for devices, location/model/serial for eeros, name for profiles and
  networks), grouped by entity type and capped at 8 results per group. Recent selections (up to 5)
  are remembered in localStorage and shown when the query is empty.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { get } from 'svelte/store';
	import { SvelteMap } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import Modal from './Modal.svelte';
	import Icon from './Icon.svelte';
	import { devicesStore, networksStore, selectedNetworkId } from '$stores';
	import { shellInventory } from '#lib/components/shell/inventory.js';
	import { NAV_GROUPS, navHref } from '#lib/components/shell/nav.js';
	import {
		NETWORK_SECTIONS,
		networkSectionHref,
		networkSectionTitle
	} from '#lib/components/network/sections/network-sections.js';
	import { SETTINGS_INDEX } from '#lib/components/shell/settings-index.js';
	import { GO_SHORTCUTS } from '#lib/shortcuts.js';

	type PaletteGroupName = 'Devices' | 'Eeros' | 'Profiles' | 'Networks' | 'Pages' | 'Settings';

	interface PaletteItem {
		id: string;
		group: PaletteGroupName;
		label: string;
		sublabel: string;
		href: string;
		fields: string[];
	}

	/** S2: only the id/group are persisted - label/href are always rebuilt from live store data
	    when the palette opens, so a stale recent never shows (or links to) data that changed or
	    disappeared since it was recorded. */
	interface RecentEntry {
		id: string;
		group: PaletteItem['group'];
	}

	interface Props {
		open: boolean;
	}

	let { open = $bindable(false) }: Props = $props();

	const RECENTS_KEY = 'commandPalette:recent';
	const MAX_RECENTS = 5;
	const MAX_PER_GROUP = 8;
	const GROUP_ORDER: PaletteGroupName[] = [
		'Devices',
		'Eeros',
		'Profiles',
		'Networks',
		'Pages',
		'Settings'
	];

	function loadRecents(): RecentEntry[] {
		if (typeof localStorage === 'undefined') return [];
		try {
			const stored = localStorage.getItem(RECENTS_KEY);
			if (!stored) return [];
			const parsed = JSON.parse(stored);
			if (!Array.isArray(parsed)) return [];
			// Defensive: entries from an older build stored the full PaletteItem shape (including
			// `href`) - keep only id/group going forward regardless of what's on disk.
			return parsed
				.filter(
					(r): r is RecentEntry => r && typeof r.id === 'string' && typeof r.group === 'string'
				)
				.map((r) => ({ id: r.id, group: r.group }));
		} catch {
			return [];
		}
	}

	let recentEntries: RecentEntry[] = $state(loadRecents());

	function rememberRecent(item: PaletteItem) {
		recentEntries = [
			{ id: item.id, group: item.group },
			...recentEntries.filter((r) => r.id !== item.id)
		].slice(0, MAX_RECENTS);
		if (typeof localStorage === 'undefined') return;
		try {
			localStorage.setItem(RECENTS_KEY, JSON.stringify(recentEntries));
		} catch {
			// Storage can be unavailable (private mode quota, etc.) - recents just won't persist.
		}
	}

	let query = $state('');
	let activeIndex = $state(0);
	let inputEl: HTMLInputElement | undefined = $state();
	let loadingExtra = $state(false);
	const eeros = $derived($shellInventory.eeros ?? []);
	const profiles = $derived($shellInventory.profiles ?? []);

	async function ensureData() {
		if ($devicesStore.devices.length === 0) devicesStore.fetch();
		loadingExtra = true;
		try {
			if ($networksStore.networks.length === 0) await networksStore.fetch();
			// Best-effort: the palette still searches whatever loaded successfully. Eeros and
			// profiles belong to a network, so there is nothing to load until one is selected.
			const networkId = get(selectedNetworkId);
			if (networkId) await shellInventory.load(networkId);
		} finally {
			loadingExtra = false;
		}
	}

	$effect(() => {
		if (!open) return;
		query = '';
		activeIndex = 0;
		// `ensureData` reads devicesStore/networksStore and may call their `.fetch()`, which
		// notifies those stores and would otherwise make *this* effect depend on them too -
		// re-running (and re-fetching) every time either store updates. `untrack` limits this
		// effect's dependency to `open` alone, so it runs once per open transition.
		untrack(() => ensureData());
		queueMicrotask(() => inputEl?.focus());
	});

	const deviceItems = $derived.by<PaletteItem[]>(() =>
		$devicesStore.devices
			.filter((d) => d.id)
			.map((d) => ({
				id: `device:${d.id}`,
				group: 'Devices' as const,
				label: d.display_name || d.nickname || d.hostname || d.mac || 'Unknown device',
				sublabel: [d.ip, d.mac].filter(Boolean).join(' · '),
				href: `/devices/${d.id}`,
				fields: [d.display_name, d.nickname, d.hostname, d.ip, d.mac].filter(
					(v): v is string => !!v
				)
			}))
	);

	const eeroItems = $derived.by<PaletteItem[]>(() =>
		eeros
			.filter((e) => e.id)
			.map((e) => ({
				id: `eero:${e.id}`,
				group: 'Eeros' as const,
				label: e.location || e.model,
				sublabel: [e.model, e.serial].filter(Boolean).join(' · '),
				href: `/eeros/${e.id}`,
				fields: [e.location, e.model, e.serial].filter((v): v is string => !!v)
			}))
	);

	const profileItems = $derived.by<PaletteItem[]>(() =>
		profiles
			.filter((p) => p.id)
			.map((p) => ({
				id: `profile:${p.id}`,
				group: 'Profiles' as const,
				label: p.name,
				sublabel: `${p.device_count} device(s)`,
				href: `/profiles/${p.id}`,
				fields: [p.name].filter((v): v is string => !!v)
			}))
	);

	const networkItems = $derived.by<PaletteItem[]>(() =>
		$networksStore.networks.map((n) => ({
			id: `network:${n.id}`,
			group: 'Networks' as const,
			label: n.name,
			sublabel: n.status,
			href: `/network/${n.id}`,
			fields: [n.name]
		}))
	);

	const shortcutFor = new Map(GO_SHORTCUTS.map((s) => [s.target as string, `g ${s.key}`]));

	const pageItems = $derived.by<PaletteItem[]>(() => {
		const networkId = $selectedNetworkId;
		const items: PaletteItem[] = [];
		for (const group of NAV_GROUPS) {
			for (const nav of group.items) {
				const href = navHref(nav.id, networkId);
				if (!href) continue;
				items.push({
					id: `page:${nav.id}`,
					group: 'Pages',
					label: nav.label,
					sublabel: shortcutFor.get(nav.id) ?? group.label,
					href,
					fields: [nav.label]
				});
			}
		}
		if (networkId) {
			for (const section of NETWORK_SECTIONS) {
				// Overview is the "Network settings" page itself; monitor sections are listed above.
				if (section.id === 'overview' || section.monitor) continue;
				items.push({
					id: `page:network-${section.id}`,
					group: 'Pages',
					label: `Network settings › ${section.title}`,
					sublabel: 'Configure',
					href: networkSectionHref(networkId, section.id),
					fields: [section.title, `Network settings ${section.title}`]
				});
			}
		}
		return items;
	});

	const settingItems = $derived.by<PaletteItem[]>(() => {
		const networkId = $selectedNetworkId;
		if (!networkId) return [];
		return SETTINGS_INDEX.map((setting) => ({
			id: `setting:${setting.section}:${setting.label}`,
			group: 'Settings' as const,
			label: setting.label,
			sublabel: networkSectionTitle(setting.section) ?? '',
			href: networkSectionHref(networkId, setting.section),
			fields: [setting.label, ...(setting.keywords ?? [])]
		}));
	});

	const allItems = $derived([
		...deviceItems,
		...eeroItems,
		...profileItems,
		...networkItems,
		...pageItems,
		...settingItems
	]);

	// S2: rebuild each recent's label/href from the live store data by id - never trust the
	// persisted copy. An id whose source item no longer exists (device removed, etc.) is dropped
	// silently rather than shown with stale data or a dead link.
	const recents = $derived.by<PaletteItem[]>(() => {
		const byId = new Map(allItems.map((item) => [item.id, item]));
		return recentEntries.map((r) => byId.get(r.id)).filter((item): item is PaletteItem => !!item);
	});

	/** Case-insensitive prefix (2) > substring (1) > no match (-1). Best field wins. */
	function scoreItem(item: PaletteItem, q: string): number {
		let best = -1;
		for (const field of item.fields) {
			const lower = field.toLowerCase();
			if (lower.startsWith(q)) return 2;
			if (lower.includes(q)) best = 1;
		}
		return best;
	}

	interface PaletteGroup {
		label: PaletteGroupName | 'Recent';
		items: PaletteItem[];
	}

	const groups = $derived.by<PaletteGroup[]>(() => {
		const q = query.trim().toLowerCase();
		if (!q) {
			return recents.length > 0 ? [{ label: 'Recent', items: recents }] : [];
		}

		const scored = allItems
			.map((item) => ({ item, score: scoreItem(item, q) }))
			.filter((entry) => entry.score >= 0)
			.sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label));

		const byGroup = new SvelteMap<string, PaletteItem[]>();
		for (const { item } of scored) {
			const list = byGroup.get(item.group) ?? [];
			if (list.length < MAX_PER_GROUP) {
				list.push(item);
				byGroup.set(item.group, list);
			}
		}
		return GROUP_ORDER.filter((g) => byGroup.has(g)).map((g) => ({
			label: g,
			items: byGroup.get(g)!
		}));
	});

	const flatItems = $derived(groups.flatMap((g) => g.items));

	// Polite result count for screen readers, only once the user has typed something.
	const resultStatus = $derived.by(() => {
		if (!query.trim() || loadingExtra) return '';
		const n = flatItems.length;
		if (n === 0) return 'No matches';
		return n === 1 ? '1 result' : `${n} results`;
	});

	// A4: keep the highlighted row in view as arrow keys move it past the visible scroll window.
	// `scrollIntoView` doesn't exist in jsdom (test environment), so guard its presence.
	$effect(() => {
		const activeItem = flatItems[activeIndex];
		if (!activeItem) return;
		document.getElementById(activeItem.id)?.scrollIntoView?.({ block: 'nearest' });
	});

	// Reset the highlighted row whenever the query itself changes (a fresh result set should
	// highlight its first row) - depends only on `query`, a plain $state string, so it can never
	// cascade into the store-driven effect above.
	$effect(() => {
		void query;
		activeIndex = 0;
	});

	function activate(item: PaletteItem) {
		rememberRecent(item);
		open = false;
		goto(item.href);
	}

	function close() {
		open = false;
	}

	function handleInputKeydown(event: KeyboardEvent) {
		if (flatItems.length === 0 && event.key !== 'Escape') return;
		switch (event.key) {
			case 'ArrowDown':
				event.preventDefault();
				activeIndex = (activeIndex + 1) % flatItems.length;
				break;
			case 'ArrowUp':
				event.preventDefault();
				activeIndex = (activeIndex - 1 + flatItems.length) % flatItems.length;
				break;
			case 'Home':
				event.preventDefault();
				activeIndex = 0;
				break;
			case 'End':
				event.preventDefault();
				activeIndex = flatItems.length - 1;
				break;
			case 'Enter':
				event.preventDefault();
				activate(flatItems[activeIndex]);
				break;
		}
	}
</script>

<Modal {open} title="Search" onClose={close} size="lg">
	<div class="command-palette">
		<div class="cp-input-wrapper">
			<Icon name="search" size={16} />
			<input
				bind:this={inputEl}
				bind:value={query}
				type="text"
				role="combobox"
				aria-expanded={flatItems.length > 0}
				aria-controls="cp-listbox"
				aria-autocomplete="list"
				aria-activedescendant={flatItems[activeIndex] ? flatItems[activeIndex].id : undefined}
				aria-label="Search"
				placeholder="Search devices, settings, pages…"
				class="input cp-input"
				onkeydown={handleInputKeydown}
			/>
		</div>

		<div class="sr-only" role="status" aria-live="polite">{resultStatus}</div>

		<div id="cp-listbox" role="listbox" aria-label="Search results" class="cp-results">
			{#if flatItems.length === 0}
				<p class="cp-empty text-muted">
					{#if loadingExtra}
						Loading…
					{:else if query.trim()}
						No matches.
					{:else}
						Type to search devices, eeros, profiles, networks, pages and settings.
					{/if}
				</p>
			{:else}
				{#each groups as group (group.label)}
					<div class="cp-group">
						<div class="cp-group-heading">{group.label}</div>
						{#each group.items as item (item.id)}
							{@const index = flatItems.indexOf(item)}
							<div
								id={item.id}
								role="option"
								aria-selected={index === activeIndex}
								class="cp-option"
								class:active={index === activeIndex}
								tabindex="-1"
								onmouseenter={() => (activeIndex = index)}
								onclick={() => activate(item)}
								onkeydown={(e) => {
									if (e.key === 'Enter' || e.key === ' ') {
										e.preventDefault();
										activate(item);
									}
								}}
							>
								<span class="cp-option-label">{item.label}</span>
								{#if item.sublabel}
									<span class="cp-option-sublabel text-muted text-xs">{item.sublabel}</span>
								{/if}
							</div>
						{/each}
					</div>
				{/each}
			{/if}
		</div>
	</div>
</Modal>

<style>
	.command-palette {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		min-height: 0;
	}

	.cp-input-wrapper {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 0 var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		color: var(--color-text-muted);
	}

	.cp-input {
		flex: 1;
		border: none;
		background: none;
		padding: var(--space-2) 0;
	}

	.cp-input:focus {
		outline: none;
	}

	.cp-input-wrapper:focus-within {
		outline: 2px solid var(--color-focus);
		outline-offset: 0;
		border-color: var(--color-focus);
	}

	.cp-results {
		max-height: 360px;
		overflow-y: auto;
	}

	.cp-empty {
		padding: var(--space-4) var(--space-2);
		text-align: center;
	}

	.cp-group + .cp-group {
		margin-top: var(--space-2);
	}

	.cp-group-heading {
		padding: var(--space-1) var(--space-2);
		font-size: var(--text-xs);
		font-weight: var(--weight-semibold);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--color-text-muted);
	}

	.cp-option {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-2) var(--space-2);
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	.cp-option.active,
	.cp-option:hover {
		background-color: var(--color-bg-tertiary);
	}

	.cp-option-label {
		font-weight: var(--weight-medium);
		color: var(--color-text-primary);
	}

	.cp-option-sublabel {
		flex-shrink: 0;
	}
</style>
