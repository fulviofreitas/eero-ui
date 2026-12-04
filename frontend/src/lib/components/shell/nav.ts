/**
 * Shell navigation model: the one list of destinations the sidebar, the breadcrumbs, the command
 * palette ("Pages" and "Settings" groups) and the `g …` shortcuts all read from, so a label or a
 * URL is written once.
 *
 * Network-scoped destinations (Diagnostics, Roaming, Network settings and its sections) need the
 * current network id; without one they resolve to `null` and callers leave them out.
 */

import type { IconName } from '#lib/icons/paths.js';

export type NavId =
	| 'dashboard'
	| 'topology'
	| 'diagnostics'
	| 'roaming'
	| 'devices'
	| 'eeros'
	| 'profiles'
	| 'network'
	| 'account';

export type NavGroupLabel = 'Monitor' | 'Inventory' | 'Configure';

export interface NavItem {
	id: NavId;
	label: string;
	icon: IconName;
}

export interface NavGroup {
	label: NavGroupLabel;
	items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
	{
		label: 'Monitor',
		items: [
			{ id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
			{ id: 'topology', label: 'Topology', icon: 'topology' },
			{ id: 'diagnostics', label: 'Diagnostics', icon: 'activity' },
			{ id: 'roaming', label: 'Roaming', icon: 'shuffle' }
		]
	},
	{
		label: 'Inventory',
		items: [
			{ id: 'devices', label: 'Devices', icon: 'devices' },
			{ id: 'eeros', label: 'Eeros', icon: 'eeros' },
			{ id: 'profiles', label: 'Profiles', icon: 'profiles' }
		]
	},
	{
		label: 'Configure',
		items: [
			{ id: 'network', label: 'Network settings', icon: 'settings' },
			{ id: 'account', label: 'Account', icon: 'person' }
		]
	}
];

/** Network settings sections (WP5 contract). An empty id is the Overview at `/network/:id`. */
export interface NetworkSection {
	id: string;
	title: string;
}

export const NETWORK_SECTIONS: NetworkSection[] = [
	{ id: '', title: 'Overview' },
	{ id: 'wifi', title: 'Wi-Fi & security' },
	{ id: 'internet', title: 'Internet & WAN' },
	{ id: 'lan', title: 'LAN & DHCP' },
	{ id: 'dns', title: 'DNS & filtering' },
	{ id: 'access', title: 'Members & notifications' },
	{ id: 'system', title: 'Updates & hardware' },
	{ id: 'diagnostics', title: 'Diagnostics' },
	{ id: 'roaming', title: 'Roaming' }
];

/** Sections that live in the Monitor group rather than under Network settings. */
const MONITOR_SECTIONS = new Set(['diagnostics', 'roaming']);

export function sectionTitle(sectionId: string): string | undefined {
	return NETWORK_SECTIONS.find((s) => s.id === sectionId)?.title;
}

export function networkPath(networkId: string, sectionId = ''): string {
	const base = `/network/${encodeURIComponent(networkId)}`;
	return sectionId ? `${base}/${sectionId}` : base;
}

/** Where a nav item points, or `null` when it needs a network and none is selected. */
export function navHref(id: NavId, networkId: string | null | undefined): string | null {
	switch (id) {
		case 'dashboard':
			return '/';
		case 'topology':
			return '/topology';
		case 'devices':
			return '/devices';
		case 'eeros':
			return '/eeros';
		case 'profiles':
			return '/profiles';
		case 'account':
			return '/account';
		case 'diagnostics':
		case 'roaming':
			return networkId ? networkPath(networkId, id) : null;
		case 'network':
			return networkId ? networkPath(networkId) : null;
	}
}

/**
 * The nav item a path belongs to: detail pages belong to their list (`/devices/x` → Devices),
 * `/network/:id/diagnostics` and `/roaming` to Monitor, every other `/network/:id…` path to
 * Network settings.
 */
export function activeNavId(pathname: string): NavId | null {
	const parts = pathname.split('/').filter(Boolean);
	if (parts.length === 0) return 'dashboard';
	const [first, , section] = parts;
	switch (first) {
		case 'topology':
			return 'topology';
		case 'devices':
			return 'devices';
		case 'eeros':
			return 'eeros';
		case 'profiles':
			return 'profiles';
		case 'account':
			return 'account';
		case 'network':
			if (parts.length < 2) return null;
			if (section && MONITOR_SECTIONS.has(section)) return section as NavId;
			return 'network';
		default:
			return null;
	}
}
