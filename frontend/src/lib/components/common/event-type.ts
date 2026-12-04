/**
 * Humanises an event type identifier for display: `device_connected` -> "Device connected",
 * `wan-link-down` -> "WAN link down", `profileSchedulePaused` -> "Profile schedule paused".
 * Text that already reads as words (contains a space) is returned unchanged; common network
 * acronyms keep their capitals. Empty input gives an em dash.
 */

const ACRONYMS: Record<string, string> = {
	dhcp: 'DHCP',
	dns: 'DNS',
	ip: 'IP',
	ipv4: 'IPv4',
	ipv6: 'IPv6',
	lan: 'LAN',
	wan: 'WAN',
	ssid: 'SSID',
	vpn: 'VPN',
	upnp: 'UPnP',
	sqm: 'SQM',
	led: 'LED',
	mac: 'MAC',
	nat: 'NAT',
	isp: 'ISP',
	wpa: 'WPA',
	wpa2: 'WPA2',
	wpa3: 'WPA3'
};

export function humanizeEventType(value: unknown): string {
	if (value === null || value === undefined) return '—';
	const text = String(value).trim();
	if (!text) return '—';
	if (/\s/.test(text)) return text;

	const words = text
		.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
		.split(/[_\-.:\s]+/)
		.filter(Boolean)
		.map((word) => word.toLowerCase());
	if (words.length === 0) return '—';

	return words
		.map((word, i) => {
			if (ACRONYMS[word]) return ACRONYMS[word];
			return i === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word;
		})
		.join(' ');
}
