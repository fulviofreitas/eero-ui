/**
 * Network settings sections: the one list behind the section rail, the mobile section select,
 * the `[section]` route, the page titles and the shell (sidebar, breadcrumbs, command palette).
 * `/network/:id` is Overview; every other section is `/network/:id/<id>`.
 *
 * Plain data and helpers only (type-only imports), so the shell can import it without pulling in
 * any section component.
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
	{ id: 'dns', title: 'DNS & filtering', icon: 'server' },
	{ id: 'access', title: 'Members & notifications', icon: 'person' },
	{ id: 'system', title: 'Updates & hardware', icon: 'download' },
	{ id: 'diagnostics', title: 'Diagnostics', icon: 'activity', monitor: true },
	{ id: 'roaming', title: 'Roaming', icon: 'shuffle', monitor: true }
];

/** The section for a URL segment; `undefined` (no segment) is Overview, unknown ids are null. */
export function findNetworkSection(segment: string | undefined): NetworkSection | null {
	if (!segment) return NETWORK_SECTIONS[0];
	return NETWORK_SECTIONS.find((s) => s.id === segment) ?? null;
}

/** The section's title for a URL segment; Overview when there is no segment. */
export function networkSectionTitle(segment: string | undefined): string | undefined {
	return findNetworkSection(segment)?.title;
}

export function networkSectionHref(networkId: string, id: NetworkSectionId = 'overview'): string {
	const base = `/network/${encodeURIComponent(networkId)}`;
	return id === 'overview' ? base : `${base}/${id}`;
}
