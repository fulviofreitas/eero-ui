import { describe, it, expect } from 'vitest';
import { signalQuality, bandLabel } from './signal';

describe('signalQuality', () => {
	it('maps RSSI to a level and a word', () => {
		expect(signalQuality(-45)).toEqual({ level: 4, label: 'Excellent' });
		expect(signalQuality(-58)).toEqual({ level: 3, label: 'Good' });
		expect(signalQuality(-66)).toEqual({ level: 2, label: 'Fair' });
		expect(signalQuality(-77)).toEqual({ level: 1, label: 'Weak' });
	});
});

describe('bandLabel', () => {
	it('puts a space before GHz', () => {
		expect(bandLabel('5GHz')).toBe('5 GHz');
		expect(bandLabel('2.4GHz')).toBe('2.4 GHz');
		expect(bandLabel(null)).toBeNull();
	});
});
