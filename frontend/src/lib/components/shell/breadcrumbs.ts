/**
 * Breadcrumbs for the shell's top bar, derived from the URL plus entity names the app already
 * holds. Pages never render their own breadcrumbs or "Back to …" links.
 *
 * The last item is the current page; every earlier item links to its parent. A top-level page
 * (one with its own sidebar entry: Dashboard, Topology, Diagnostics, Roaming, the inventory
 * lists, Network settings, Account) shows only its own name. Sidebar group names such as
 * "Monitor" or "Configure" have no page and never appear as a crumb.
 */

import {
	networkSectionHref,
	networkSectionTitle
} from '#lib/components/network/sections/network-sections.js';

export interface Crumb {
	label: string;
	href?: string;
}

export interface CrumbContext {
	/** HTTP-ish status of the current page; 400+ shows an error crumb. */
	status?: number;
	deviceName?: (id: string) => string | null | undefined;
	eeroName?: (id: string) => string | null | undefined;
	profileName?: (id: string) => string | null | undefined;
}

function safeDecode(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

export function deriveBreadcrumbs(pathname: string, ctx: CrumbContext = {}): Crumb[] {
	if (ctx.status !== undefined && ctx.status >= 400) {
		return [{ label: ctx.status === 404 ? 'Page not found' : 'Something went wrong' }];
	}

	const parts = pathname.split('/').filter(Boolean).map(safeDecode);
	if (parts.length === 0) return [{ label: 'Dashboard' }];

	const [first, id, section] = parts;
	switch (first) {
		case 'mqtt':
			return [{ label: 'MQTT' }];
		case 'nas':
			return [{ label: 'NAS' }];
		case 'vpn':
			return [{ label: 'VPN' }];
		case 'virtualization':
			return [{ label: 'Virtualization' }];
		case 'topology':
			return [{ label: 'Topology' }];
		case 'account':
			return [{ label: 'Account' }];
		case 'devices':
			return id
				? [{ label: 'Devices', href: '/devices' }, { label: ctx.deviceName?.(id) || 'Device' }]
				: [{ label: 'Devices' }];
		case 'eeros':
			return id
				? [{ label: 'Eeros', href: '/eeros' }, { label: ctx.eeroName?.(id) || 'Eero' }]
				: [{ label: 'Eeros' }];
		case 'profiles':
			return id
				? [{ label: 'Profiles', href: '/profiles' }, { label: ctx.profileName?.(id) || 'Profile' }]
				: [{ label: 'Profiles' }];
		case 'network': {
			if (!id) return [{ label: 'Network settings' }];
			if (section === 'diagnostics' || section === 'roaming') {
				return [{ label: networkSectionTitle(section)! }];
			}
			return [
				{ label: 'Network settings', href: networkSectionHref(id) },
				{ label: networkSectionTitle(section) || 'Overview' }
			];
		}
		default:
			return [];
	}
}
