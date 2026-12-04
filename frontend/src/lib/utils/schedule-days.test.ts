import { describe, it, expect } from 'vitest';
import { normalizeScheduleDay, normalizeScheduleDays, SCHEDULE_DAYS } from './schedule-days';

describe('schedule-days', () => {
	it('capitalises any-case day names', () => {
		expect(normalizeScheduleDay('monday')).toBe('Monday');
		expect(normalizeScheduleDay('FRIDAY')).toBe('Friday');
		expect(normalizeScheduleDay(' Sunday ')).toBe('Sunday');
	});

	it('maps legacy three-letter codes case-insensitively', () => {
		expect(normalizeScheduleDay('mon')).toBe('Monday');
		expect(normalizeScheduleDay('THU')).toBe('Thursday');
		expect(normalizeScheduleDays(['sun', 'Sunday', 'sat'])).toEqual(['Sunday', 'Saturday']);
	});

	it('leaves unknown values alone', () => {
		expect(normalizeScheduleDay('someday')).toBe('someday');
	});

	it('normalises and de-duplicates lists', () => {
		expect(normalizeScheduleDays(['monday', 'Monday', 'TUESDAY'])).toEqual(['Monday', 'Tuesday']);
		expect(normalizeScheduleDays(null)).toEqual([]);
	});

	it('lists seven capitalised days', () => {
		expect(SCHEDULE_DAYS).toHaveLength(7);
	});
});
