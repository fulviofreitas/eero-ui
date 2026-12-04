/**
 * Network settings sections: the one list behind the section rail, the mobile section select,
 * the `[section]` route and the page titles. `/network/:id` is Overview; every other section is
 * `/network/:id/<id>`.
 */
import type { IconName } from '#lib/icons/paths.js';

export type NetworkSectionId =
	| 'overview'
	| 'wifi'
	| 'internet'
	| 'lan'
	| 'dns'
	| 'access'
	| 'system'
	| 'diagnostics'
	| 'roaming';

export interface NetworkSection {
	id: NetworkSectionId;
	title: string;
	icon: IconName;
	/** Monitoring sections (also in the sidebar) sit below a divider in the rail. */
	monitor?: boolean;
}

export const NETWORK_SECTIONS: NetworkSection[] = [
	{ id: 'overview', title: 'Overview', icon: 'home' },
	{ id: 'wifi', title: 'Wi-Fi & security', icon: 'wifi' },
	{ id: 'internet', title: 'Internet & WAN', icon: 'globe' },
	{ id: 'lan', title: 'LAN & DHCP', icon: 'network' },
	{ id: 'dns', title: 'DNS & filtering', icon: 'lock' },
	{ id: 'access', title: 'Members & notifications', icon: 'person' },
	{ id: 'system', title: 'Updates & hardware', icon: 'router' },
	{ id: 'diagnostics', title: 'Diagnostics', icon: 'bar-chart', monitor: true },
	{ id: 'roaming', title: 'Roaming', icon: 'arrow-up', monitor: true }
];

/** The section for a URL segment; `undefined` (no segment) is Overview, unknown ids are null. */
export function findNetworkSection(segment: string | undefined): NetworkSection | null {
	if (!segment) return NETWORK_SECTIONS[0];
	return NETWORK_SECTIONS.find((s) => s.id === segment) ?? null;
}

export function networkSectionHref(networkId: string, id: NetworkSectionId): string {
	const base = `/network/${encodeURIComponent(networkId)}`;
	return id === 'overview' ? base : `${base}/${id}`;
}

/** "OWNER" / "network_admin" -> "Owner" / "Network admin". */
export function humanizeRole(role: string | null | undefined): string | null {
	if (!role) return null;
	const text = role.replace(/[_-]+/g, ' ').trim().toLowerCase();
	return text ? text.charAt(0).toUpperCase() + text.slice(1) : null;
}
