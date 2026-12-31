/**
 * Device link rates arrive as text from the eero cloud (or the backend's fallback), e.g.
 * "72.2 MBit/s", "1.2 Gbit/s" or an iw-style "866.7 MBit/s VHT-MCS 9 80MHz short GI". The page
 * prints every rate through formatMbps, so this pulls out the leading number and unit and
 * converts it to Mbps.
 */

import { formatMbps } from '#lib/utils/format-rate.js';

const RATE = /^\s*(\d+(?:[.,]\d+)?)\s*([kmg])?(?:bit|b)(?:\/s|ps)?\b/i;
const TO_MBPS: Record<string, number> = { k: 0.001, m: 1, g: 1000 };

/** The rate in Mbps, or `null` when the text is empty or has no recognisable rate. */
export function parseLinkRateMbps(raw: string | null | undefined): number | null {
	if (!raw) return null;
	const match = RATE.exec(raw);
	if (!match) return null;
	const value = Number(match[1].replace(',', '.'));
	if (!Number.isFinite(value)) return null;
	const prefix = (match[2] ?? '').toLowerCase();
	// A bare "bit/s" is bits per second.
	const factor = prefix ? TO_MBPS[prefix] : 0.000001;
	return value * factor;
}

/** "72.2 Mbps" for display; falls back to the raw text if it cannot be read, "—" when empty. */
export function formatLinkRate(raw: string | null | undefined): string {
	const mbps = parseLinkRateMbps(raw);
	if (mbps !== null) return formatMbps(mbps);
	return raw?.trim() || '—';
}
