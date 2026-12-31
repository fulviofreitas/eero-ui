/**
 * One way to print a data rate everywhere (speed tests, WAN throughput, link rates, tables).
 *
 * Always Mbps, so figures on different pages and on chart axes compare at a glance:
 * whole numbers from 100 up ("5482"), one decimal below that ("72.2"), and no
 * trailing ".0" ("5", "0"). Unknown values are an em dash.
 */

/** The number only, for a stat with a separate unit element: "5482", "72.2", "—". */
export function formatMbpsValue(value: number | null | undefined): string {
	if (value === null || value === undefined || !Number.isFinite(value)) return '—';
	if (Math.abs(value) >= 100) return String(Math.round(value));
	const rounded = Math.round(value * 10) / 10;
	return String(Object.is(rounded, -0) ? 0 : rounded);
}

/** Number and unit: "5482 Mbps", "72.2 Mbps", "—". */
export function formatMbps(value: number | null | undefined): string {
	const text = formatMbpsValue(value);
	return text === '—' ? text : `${text} Mbps`;
}
