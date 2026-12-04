/** Small display helpers shared by the network Overview cards. */

export function formatDateTime(value: string | null | undefined): string {
	if (!value) return '—';
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return '—';
	return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatDay(value: string | null | undefined): string {
	if (!value) return '—';
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return '—';
	return date.toLocaleDateString(undefined, { dateStyle: 'medium' });
}

const KNOWN: Record<string, string> = {
	dnsfilter: 'DNSFilter',
	cloudflare: 'Cloudflare',
	opendns: 'OpenDNS',
	nextdns: 'NextDNS',
	dhcp: 'DHCP',
	pppoe: 'PPPoE',
	nat: 'NAT',
	eero: 'eero'
};

/** "residential" -> "Residential", "credit_card" -> "Credit card", "dhcp" -> "DHCP". */
export function humanize(value: string | null | undefined): string {
	if (!value) return '—';
	const lower = value.trim().toLowerCase();
	if (!lower) return '—';
	if (KNOWN[lower]) return KNOWN[lower];
	const text = lower.replace(/[_-]+/g, ' ');
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/** eero's subscription tier ("No-Tier", "premium_plus", ...) as a readable plan name. */
export function humanizeTier(tier: string | null | undefined): string {
	if (!tier) return 'No subscription';
	const key = tier
		.trim()
		.toLowerCase()
		.replace(/[_\s]+/g, '-');
	if (key === '' || key === 'no-tier' || key === 'none' || key === 'free') return 'No subscription';
	if (key === 'premium' || key === 'eero-plus' || key === 'plus') return 'eero Plus';
	if (key === 'premium-plus' || key === 'eero-plus-plus' || key === 'plus-plus')
		return 'eero Plus+';
	if (key === 'secure') return 'eero Secure';
	if (key === 'secure-plus') return 'eero Secure+';
	return humanize(tier);
}

/** Permission keys ("can_manage_devices") as readable labels ("Manage devices"). */
export function humanizePermission(key: string): string {
	return humanize(key.replace(/^(can|is|has)_/i, ''))
		.replace(/\bdns\b/gi, 'DNS')
		.replace(/\bwifi\b/gi, 'Wi-Fi');
}
