/**
 * Mesh quality as the design system shows it: a four-bar `.signal` level plus a word, never
 * the bars alone (status is colour plus text). eero reports 0–5 bars.
 */

export interface MeshQuality {
	/** `.signal[data-level]`, 0–4. */
	level: 0 | 1 | 2 | 3 | 4;
	label: string;
}

export function meshQuality(bars: number | null | undefined): MeshQuality | null {
	if (bars === null || bars === undefined || !Number.isFinite(bars)) return null;
	if (bars >= 5) return { level: 4, label: 'Excellent' };
	if (bars >= 4) return { level: 3, label: 'Good' };
	if (bars >= 3) return { level: 2, label: 'Fair' };
	if (bars >= 1) return { level: 1, label: 'Poor' };
	return { level: 0, label: 'No signal' };
}

/** "Wired" or "Wireless", plus the gateway/node role, for an eero's uplink line. */
export function eeroRole(eero: { is_gateway: boolean }): string {
	return eero.is_gateway ? 'Gateway' : 'Node';
}

/** eero status values (green/yellow/red or normalised words) as online/warning/offline. */
export function eeroStatusKey(status: string | null | undefined): 'online' | 'warning' | 'offline' {
	const s = (status ?? '').toLowerCase();
	if (s === 'green' || s === 'online' || s === 'connected') return 'online';
	if (s === 'yellow' || s === 'warning') return 'warning';
	return 'offline';
}
