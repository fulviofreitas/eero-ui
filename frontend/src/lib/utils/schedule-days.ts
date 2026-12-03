/**
 * Schedule day helpers.
 *
 * eero-api 8.4.x uses capitalised day names (`Monday`..`Sunday`) end to end.
 * Older cached data (and any upstream that still emits lowercase) must keep
 * working, so every day read from the API goes through `normalizeScheduleDays`
 * and the form always writes the capitalised form.
 */

export const SCHEDULE_DAYS = [
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday',
	'Sunday'
] as const;

export type ScheduleDay = (typeof SCHEDULE_DAYS)[number];

/** Canonicalise one day name case-insensitively; unknown values are returned trimmed, as-is. */
export function normalizeScheduleDay(day: string): string {
	const trimmed = day.trim();
	const match = SCHEDULE_DAYS.find((d) => d.toLowerCase() === trimmed.toLowerCase());
	return match ?? trimmed;
}

/** Canonicalise and de-duplicate a list of day names, preserving first-seen order. */
export function normalizeScheduleDays(days: readonly string[] | null | undefined): string[] {
	return [...new Set((days ?? []).map(normalizeScheduleDay).filter((d) => d.length > 0))];
}
