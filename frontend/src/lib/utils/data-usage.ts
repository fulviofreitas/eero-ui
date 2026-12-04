/**
 * Defensive helpers for rendering `DataUsageResponse.values`. The upstream shape is undocumented
 * beyond the
 * `download`/`upload` key spellings the backend already normalizes at the
 * top level - each `values` entry may or may not carry a comparable
 * time/download/upload shape of its own, so every accessor here returns
 * `null` rather than guessing, and callers fall back to a `GenericRecordList`
 * when a usable time series cannot be derived.
 */

import { formatShortDateTime } from './format-datetime.js';

function pickNumber(record: Record<string, unknown>, keys: string[]): number | null {
	for (const key of keys) {
		const value = record[key];
		if (typeof value === 'number' && Number.isFinite(value)) return value;
	}
	// One level of nesting - some entries wrap download/upload under a
	// `usage`/`data` sub-object.
	for (const nestKey of ['usage', 'data']) {
		const nested = record[nestKey];
		if (nested && typeof nested === 'object') {
			const found = pickNumber(nested as Record<string, unknown>, keys);
			if (found !== null) return found;
		}
	}
	return null;
}

function pickTimestamp(record: Record<string, unknown>): number | null {
	for (const key of ['time', 'timestamp', 'date']) {
		const value = record[key];
		if (typeof value === 'string') {
			const parsed = Date.parse(value);
			if (!Number.isNaN(parsed)) return parsed;
		}
		if (typeof value === 'number' && Number.isFinite(value)) {
			// Heuristic: seconds vs. milliseconds since epoch.
			return value < 1e12 ? value * 1000 : value;
		}
	}
	return null;
}

export interface DataUsagePoint {
	x: number;
	y: number;
}

export interface DataUsageTimeSeries {
	download: DataUsagePoint[];
	upload: DataUsagePoint[];
}

const DOWNLOAD_KEYS = ['download', 'down', 'download_bytes', 'rx', 'rx_bytes'];
const UPLOAD_KEYS = ['upload', 'up', 'upload_bytes', 'tx', 'tx_bytes'];

/**
 * Derive a chartable time series from `values`, or `null` if no entry
 * carries both a timestamp and at least one of download/upload.
 */
export function deriveTimeSeries(values: Record<string, unknown>[]): DataUsageTimeSeries | null {
	const download: DataUsagePoint[] = [];
	const upload: DataUsagePoint[] = [];
	let usable = false;

	for (const entry of values) {
		const x = pickTimestamp(entry);
		if (x === null) continue;
		const down = pickNumber(entry, DOWNLOAD_KEYS);
		const up = pickNumber(entry, UPLOAD_KEYS);
		if (down === null && up === null) continue;
		usable = true;
		if (down !== null) download.push({ x, y: down });
		if (up !== null) upload.push({ x, y: up });
	}

	if (!usable) return null;
	download.sort((a, b) => a.x - b.x);
	upload.sort((a, b) => a.x - b.x);
	return { download, upload };
}

/**
 * Heading for one usage entry shown as a record (when no chart can be drawn): the entry's date
 * and time ("Sep 25, 11:45 AM"), else its name, else "Period N".
 */
export function usagePointLabel(record: Record<string, unknown>, index: number): string {
	const at = pickTimestamp(record);
	if (at !== null) {
		const text = formatShortDateTime(new Date(at).toISOString());
		if (text !== '—') return text;
	}
	const name = labelOf(record);
	return name !== 'Unknown' ? name : `Period ${index + 1}`;
}

/** Best-effort label for a per-device usage row: nickname/hostname/mac/id, in that order. */
export function labelOf(record: Record<string, unknown>): string {
	for (const key of ['nickname', 'display_name', 'hostname', 'name', 'mac', 'id', 'device_id']) {
		const value = record[key];
		if (typeof value === 'string' && value) return value;
	}
	return 'Unknown';
}

export function downloadOf(record: Record<string, unknown>): number | null {
	return pickNumber(record, DOWNLOAD_KEYS);
}

export function uploadOf(record: Record<string, unknown>): number | null {
	return pickNumber(record, UPLOAD_KEYS);
}

/** The fields of a known device (`DeviceSummary`) that name it. */
export interface KnownDevice {
	id: string | null;
	mac: string | null;
	nickname: string | null;
	display_name: string | null;
	hostname: string | null;
	manufacturer: string | null;
}

/** How a per-device usage row reads: a name, its manufacturer as secondary text, a detail id. */
export interface UsageDeviceIdentity {
	/** The device's detail-page id, or null when the row matches no known device. */
	id: string | null;
	name: string;
	/** Shown under the name; null when unknown or when it already is the name. */
	manufacturer: string | null;
}

function text(value: unknown): string | null {
	return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function normalizeMac(value: unknown): string | null {
	const mac = text(value);
	return mac ? mac.toLowerCase().replace(/-/g, ':') : null;
}

/** "/2.2/networks/1/devices/abc123" -> "abc123". */
function idFromUrl(value: unknown): string | null {
	const url = text(value);
	if (!url) return null;
	const match = url.match(/\/devices\/([^/?#]+)\/?$/);
	return match ? match[1] : null;
}

/**
 * Name a per-device usage row the way the device list does: the device's own name (nickname,
 * then display name), else its hostname, else its manufacturer, else its MAC. The row is
 * matched to a known device by MAC (or id) so the name links to `/devices/<id>`. eero fills
 * `display_name` with the manufacturer for unnamed devices, so a name that only repeats the
 * manufacturer is skipped in favour of the hostname.
 */
export function usageDeviceIdentity(
	record: Record<string, unknown>,
	devices: readonly KnownDevice[] = []
): UsageDeviceIdentity {
	const mac = normalizeMac(record.mac);
	const recordId = text(record.id) ?? text(record.device_id) ?? idFromUrl(record.url);
	const known =
		(mac ? devices.find((d) => normalizeMac(d.mac) === mac) : undefined) ??
		(recordId ? devices.find((d) => d.id === recordId) : undefined);

	const manufacturer = text(known?.manufacturer) ?? text(record.manufacturer);
	const sameAsManufacturer = (value: string) =>
		!!manufacturer && value.toLowerCase() === manufacturer.toLowerCase();

	const names = [
		known?.nickname,
		record.nickname,
		known?.display_name,
		record.display_name,
		record.name
	]
		.map(text)
		.filter((value): value is string => !!value && !sameAsManufacturer(value));
	const hostname = text(known?.hostname) ?? text(record.hostname);

	const name =
		names[0] ??
		hostname ??
		manufacturer ??
		text(known?.mac) ??
		text(record.mac) ??
		'Unknown device';

	return {
		id: text(known?.id) ?? recordId,
		name,
		manufacturer: manufacturer && name !== manufacturer ? manufacturer : null
	};
}
