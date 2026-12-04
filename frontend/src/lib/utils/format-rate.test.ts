import { describe, expect, it } from 'vitest';
import { formatMbps, formatMbpsValue } from './format-rate';

describe('formatMbpsValue', () => {
	it('renders unknown values as a dash', () => {
		expect(formatMbpsValue(null)).toBe('—');
		expect(formatMbpsValue(undefined)).toBe('—');
		expect(formatMbpsValue(NaN)).toBe('—');
		expect(formatMbpsValue(Infinity)).toBe('—');
	});

	it('uses whole numbers from 100 and one decimal below, without a trailing .0', () => {
		expect(formatMbpsValue(0)).toBe('0');
		expect(formatMbpsValue(5)).toBe('5');
		expect(formatMbpsValue(72.24)).toBe('72.2');
		expect(formatMbpsValue(99.96)).toBe('100');
		expect(formatMbpsValue(412.3)).toBe('412');
		expect(formatMbpsValue(5482.04)).toBe('5482');
	});
});

describe('formatMbps', () => {
	it('adds the unit, never Gbps', () => {
		expect(formatMbps(5482.0)).toBe('5482 Mbps');
		expect(formatMbps(0)).toBe('0 Mbps');
		expect(formatMbps(null)).toBe('—');
	});
});
