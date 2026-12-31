/**
 * Permission keys as readable groups.
 *
 * eero reports the current user's permissions as a flat map of dotted keys
 * (`network.subnets.guest.multi_ssid`, `network.admin_invites`, `amazon.account`,
 * `user.conversations_token`, a bare `network` or `eeros`), and older envelopes as flat
 * `can_*` flags (`can_manage_devices`). This module groups the granted ones by area and turns
 * each key into a Sentence-case label, so the Members card can show them as chips instead of
 * a column of raw keys.
 */
import { humanizePermission } from './overview-format';

/** One subnet's capabilities ("Guest": "Multi SSID", "Bandwidth limit"). */
export interface PermissionSubgroup {
	id: string;
	label: string;
	items: string[];
}

/** One area of permissions ("Network", "Subnets", "Amazon"…). */
export interface PermissionGroup {
	id: string;
	label: string;
	/** Permissions directly in this area. */
	items: string[];
	/** Per-subnet capabilities (only the "Subnets" group has these). */
	subgroups: PermissionSubgroup[];
	/** Every permission in the group, subgroups included. */
	count: number;
}

/** Words that keep their own casing wherever they appear in a label. */
const WORDS: Record<string, string> = {
	amazon: 'Amazon',
	alexa: 'Alexa',
	api: 'API',
	dhcp: 'DHCP',
	dns: 'DNS',
	eero: 'eero',
	eeros: 'eeros',
	homekit: 'HomeKit',
	iot: 'IoT',
	ip: 'IP',
	ipv6: 'IPv6',
	lan: 'LAN',
	mac: 'MAC',
	nat: 'NAT',
	portfwd: 'port forwarding',
	ssid: 'SSID',
	upnp: 'UPnP',
	vpn: 'VPN',
	wan: 'WAN',
	wifi: 'Wi-Fi',
	wpa: 'WPA',
	wpa3: 'WPA3'
};

/** Areas a bare key ("network", "eeros") or a key's first segment names. */
const AREAS: Record<string, string> = {
	network: 'Network',
	subnets: 'Subnets',
	eeros: 'eeros',
	eero: 'eeros',
	amazon: 'Amazon',
	user: 'Your account',
	profiles: 'Profiles',
	devices: 'Devices'
};

/** Area order: the network first, then its subnets and hardware, then the rest A–Z. */
const AREA_ORDER = ['network', 'subnets', 'eeros', 'profiles', 'devices', 'user', 'amazon'];
const GENERAL = 'general';

/** Split a key segment into lower-case words ("multi_ssid", "multi ssid" → ["multi", "ssid"]). */
function words(segment: string): string[] {
	return segment
		.trim()
		.toLowerCase()
		.split(/[\s_-]+/)
		.filter(Boolean);
}

/** Words as a Sentence-case label, keeping acronyms and brand names ("Multi SSID", "eero"). */
export function sentenceLabel(parts: string[]): string {
	const list = parts.flatMap(words);
	if (list.length === 0) return '—';
	return list
		.map((word, i) => {
			if (WORDS[word]) return WORDS[word];
			return i === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word;
		})
		.join(' ');
}

function areaKey(segment: string): string {
	const key = words(segment).join('_');
	return key === 'eero' ? 'eeros' : key;
}

function areaLabel(key: string): string {
	return AREAS[key] ?? (key === GENERAL ? 'General' : sentenceLabel([key]));
}

/**
 * Group permission keys by area, with readable labels. Pass only the granted keys.
 *
 * - `network.subnets.<subnet>.<capability>` → "Subnets", under the subnet ("Guest").
 * - `<area>.<rest>` → the area ("Network", "Amazon", "Your account"), labelled by the rest.
 * - a bare area (`network`, `eeros`) → that area, labelled "Access".
 * - any other bare key (`can_manage_devices`) → "General", labelled as before ("Manage devices").
 */
export function groupPermissions(keys: string[]): PermissionGroup[] {
	const groups = new Map<string, { items: Set<string>; subgroups: Map<string, Set<string>> }>();

	function group(key: string) {
		let g = groups.get(key);
		if (!g) {
			g = { items: new Set(), subgroups: new Map() };
			groups.set(key, g);
		}
		return g;
	}

	for (const raw of keys) {
		const parts = raw
			.split('.')
			.map((p) => p.trim())
			.filter(Boolean);
		if (parts.length === 0) continue;

		if (parts.length === 1) {
			const area = areaKey(parts[0]);
			if (AREAS[area]) group(area).items.add('Access');
			else group(GENERAL).items.add(humanizePermission(parts[0]));
			continue;
		}

		const area = areaKey(parts[0]);
		const rest = parts.slice(1);

		if (area === 'network' && areaKey(rest[0]) === 'subnets' && rest.length >= 2) {
			const subnet = areaKey(rest[1]);
			const capability = rest.length > 2 ? sentenceLabel(rest.slice(2)) : 'Access';
			const subgroups = group('subnets').subgroups;
			if (!subgroups.has(subnet)) subgroups.set(subnet, new Set());
			subgroups.get(subnet)!.add(capability);
			continue;
		}

		group(area).items.add(sentenceLabel(rest));
	}

	const rank = (key: string) => {
		const i = AREA_ORDER.indexOf(key);
		if (key === GENERAL) return AREA_ORDER.length + 1;
		return i === -1 ? AREA_ORDER.length : i;
	};
	const byLabel = (a: string, b: string) => a.localeCompare(b);
	// "Access" (a bare area or subnet key) leads; the rest read A–Z.
	const byItem = (a: string, b: string) =>
		a === 'Access' ? -1 : b === 'Access' ? 1 : byLabel(a, b);

	return [...groups.entries()]
		.sort(([a], [b]) => rank(a) - rank(b) || byLabel(areaLabel(a), areaLabel(b)))
		.map(([key, g]) => {
			const items = [...g.items].sort(byItem);
			const subgroups = [...g.subgroups.entries()]
				.map(([sub, caps]) => ({
					id: sub,
					label: sentenceLabel([sub]),
					items: [...caps].sort(byItem)
				}))
				.sort((a, b) => byLabel(a.label, b.label));
			return {
				id: key,
				label: areaLabel(key),
				items,
				subgroups,
				count: items.length + subgroups.reduce((n, s) => n + s.items.length, 0)
			};
		});
}
