/**
 * Mesh quality as the design system shows it: a four-bar `.signal` level plus a word, never
 * the bars alone (status is colour plus text). eero reports 0–5 bars.
 */

import type { BackhaulType } from '$api/types';
import { formatBand } from '#lib/utils/eero-format.js';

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

interface UplinkSource {
	is_gateway: boolean;
	backhaul_type?: BackhaulType | null;
	backhaul_band?: string | null;
}

/** "6 GHz" from eero's "6GHz"; null when eero reports no band. */
export function backhaulBand(band: string | null | undefined): string | null {
	return band ? formatBand(band) : null;
}

/**
 * The uplink line for an eero: "Wired · internet" on the gateway, otherwise the backhaul type,
 * with the band for a wireless backhaul ("Wireless backhaul · 6 GHz").
 */
export function uplinkLabel(eero: UplinkSource): string {
	if (eero.is_gateway) return 'Wired · internet';
	if (eero.backhaul_type === 'wired') return 'Wired backhaul';
	if (eero.backhaul_type === 'wireless') {
		const band = backhaulBand(eero.backhaul_band);
		return band ? `Wireless backhaul · ${band}` : 'Wireless backhaul';
	}
	return 'Unknown backhaul';
}

/** Short form for compact tables: Wired, Wireless or Unknown. */
export function backhaulShort(eero: UplinkSource): string {
	if (eero.is_gateway || eero.backhaul_type === 'wired') return 'Wired';
	if (eero.backhaul_type === 'wireless') return 'Wireless';
	return 'Unknown';
}

/**
 * The upstream eero's name; "—" on the gateway, "Unknown" when it cannot be identified. A parent
 * the backend resolved but that has no ID of its own still shows its location.
 */
export function upstreamLabel(eero: {
	is_gateway: boolean;
	upstream_eero_id?: string | null;
	upstream_location?: string | null;
}): string {
	if (eero.is_gateway) return '—';
	return eero.upstream_location || eero.upstream_eero_id || 'Unknown';
}
