/**
 * Human labels for eero device types ("security_camera" → "Security camera"). A few values are
 * acronyms or eero shorthand that sentence case alone would get wrong.
 */

const OVERRIDES: Record<string, string> = {
	iot: 'Smart home',
	tv: 'TV',
	pc: 'Computer',
	nas: 'NAS',
	voip: 'VoIP phone',
	ip_camera: 'IP camera'
};

export function deviceTypeLabel(type: string | null | undefined): string {
	const key = (type ?? '').trim().toLowerCase();
	if (!key) return '—';
	if (OVERRIDES[key]) return OVERRIDES[key];
	const words = key.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
	return words.charAt(0).toUpperCase() + words.slice(1);
}
