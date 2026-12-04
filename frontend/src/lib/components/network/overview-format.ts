/** Small display helpers shared by the network Overview cards. */

/** A read-only on/off fact as a status: a text label and the tone of its dot. */
export interface OnOffState {
	label: string;
	tone: 'success' | 'neutral';
}

/**
 * On/off (enabled, linked, supported...) as a status for `StatusBadge variant="status"`:
 * on is a green dot, off a grey one, each with its text label so colour is never the only
 * cue. Off is neutral, not red: a feature that is off is a choice, not a fault. Unknown
 * (`null`/`undefined`) gives `null`, which the cards render as one `—`.
 */
export function onOffState(
	value: boolean | null | undefined,
	onLabel = 'On',
	offLabel = 'Off'
): OnOffState | null {
	if (value === null || value === undefined) return null;
	return value ? { label: onLabel, tone: 'success' } : { label: offLabel, tone: 'neutral' };
}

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

/** A notification setting as people read it: a label and one line on when it fires. */
export interface NotificationSettingText {
	label: string;
	help?: string;
}

/** Known eero notification keys (compared lower-case, with `_`/`-` read as `.`). */
const NOTIFICATION_SETTINGS: Record<string, NotificationSettingText> = {
	'device.new': {
		label: 'New device joins',
		help: 'A device joins this network for the first time.'
	},
	'device.connected': { label: 'Device connects', help: 'A device joins this network.' },
	'device.disconnected': { label: 'Device disconnects', help: 'A device leaves this network.' },
	'device.offline': { label: 'Device goes offline', help: 'A device stops responding.' },
	'eero.offline': { label: 'eero goes offline', help: 'One of your eeros stops responding.' },
	'eero.online': { label: 'eero back online', help: 'An eero that was offline responds again.' },
	'network.offline': {
		label: 'Internet goes down',
		help: 'This network loses its internet connection.'
	},
	'network.online': {
		label: 'Internet back up',
		help: 'This network gets its internet connection back.'
	},
	'network.outage': {
		label: 'Internet goes down',
		help: 'This network loses its internet connection.'
	},
	'network.scheduledupdate.earlynotification': {
		label: 'Scheduled update: early notice',
		help: 'Ahead of a planned eero software update.'
	},
	'network.scheduledupdate.latenotification': {
		label: 'Scheduled update: final notice',
		help: 'Shortly before a planned eero software update starts.'
	},
	'network.scheduledupdate.complete': {
		label: 'Scheduled update: finished',
		help: 'When a planned eero software update has installed.'
	},
	'network.update.complete': {
		label: 'Software update installed',
		help: 'When your eeros finish installing an update.'
	},
	'network.update.available': {
		label: 'Software update available',
		help: 'When a new eero software update is ready.'
	},
	'premium.activity.weeklyreport': {
		label: 'Weekly activity report',
		help: 'A summary of the week on this network (eero Plus).'
	},
	'premium.security.blocked': {
		label: 'Threat blocked',
		help: 'eero Plus blocks a malicious site or connection.'
	},
	'premium.security.threat': {
		label: 'Threat blocked',
		help: 'eero Plus blocks a malicious site or connection.'
	},
	'premium.adblock.blocked': {
		label: 'Ads blocked',
		help: 'eero Plus blocks ads on this network.'
	}
};

/** Lower-case and dot-separated: "Device_Connected" -> "device.connected". */
function notificationKey(key: string): string {
	return key
		.trim()
		.toLowerCase()
		.replace(/[_\s-]+/g, '.');
}

/**
 * Human label (and help, when known) for a notification setting key. Known keys map to a
 * label written for people ("device.new" -> "New device joins"); any other key is humanised:
 * camelCase and the `.`/`_`/`-` separators become spaces, in sentence case
 * ("premium.activity.monthlyReport" -> "Premium activity monthly report").
 */
export function notificationSetting(key: string): NotificationSettingText {
	const known = NOTIFICATION_SETTINGS[notificationKey(key)];
	if (known) return known;
	const words = key
		.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
		.split(/[._\s-]+/)
		.filter(Boolean)
		.map((word) => word.toLowerCase());
	if (words.length === 0) return { label: '—' };
	const text = words
		.join(' ')
		.replace(/\beero(s?)\b/g, 'eero$1')
		.replace(/\bwifi\b/g, 'Wi-Fi')
		.replace(/\bdns\b/g, 'DNS');
	// "eero" stays lower-case even at the start of a label.
	if (text.startsWith('eero')) return { label: text };
	return { label: text.charAt(0).toUpperCase() + text.slice(1) };
}
