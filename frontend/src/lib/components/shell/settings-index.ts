/**
 * Setting names the command palette indexes, kept out of nav.ts so they ship only in the
 * palette's own chunk (the shell loads nav.ts on every page). Each entry only navigates to the
 * section that holds it: the palette never runs a write.
 */
import type { NetworkSectionId } from '#lib/components/network/sections/network-sections.js';

export interface SettingEntry {
	label: string;
	section: NetworkSectionId;
	keywords?: string[];
}

export const SETTINGS_INDEX: SettingEntry[] = [
	{ label: 'Wi-Fi password', section: 'wifi', keywords: ['wifi', 'password', 'passphrase'] },
	{ label: 'WPA3', section: 'wifi', keywords: ['security', 'encryption'] },
	{ label: 'Guest network', section: 'wifi', keywords: ['guest', 'guest password'] },
	{ label: 'Band steering', section: 'wifi' },
	{ label: 'WAN type', section: 'internet', keywords: ['isp settings', 'pppoe', 'wan ip'] },
	{ label: 'IPv6', section: 'internet' },
	{ label: 'SQM', section: 'internet', keywords: ['smart queue', 'bufferbloat'] },
	{ label: 'UPnP', section: 'internet', keywords: ['universal plug and play'] },
	{ label: 'Backup internet', section: 'internet', keywords: ['failover', 'secondary wan'] },
	{ label: 'Dynamic DNS', section: 'internet', keywords: ['ddns'] },
	{
		label: 'DHCP & NAT',
		section: 'lan',
		keywords: ['dhcp', 'lease', 'ip range', 'manual ip', 'bridge mode', 'nat']
	},
	{ label: 'Reservations', section: 'lan', keywords: ['dhcp reservation', 'static ip'] },
	{ label: 'Port forwarding', section: 'lan', keywords: ['port forward', 'forwards'] },
	{ label: 'Subnets', section: 'lan' },
	{ label: 'DNS', section: 'dns', keywords: ['dns servers', 'name servers', 'caching'] },
	{ label: 'Content filter', section: 'dns', keywords: ['filtering', 'block sites'] },
	{ label: 'Members', section: 'access', keywords: ['admins', 'invites', 'users'] },
	{ label: 'Notifications', section: 'access', keywords: ['alerts'] },
	{ label: 'Firmware', section: 'system', keywords: ['update', 'software update'] },
	{ label: 'Thread', section: 'system' },
	{ label: 'Power saving', section: 'system', keywords: ['schedule', 'led'] }
];
