import { describe, it, expect } from 'vitest';
import { meshQuality, eeroStatusKey, eeroRole } from './mesh-quality';

describe('meshQuality', () => {
	it('maps eero bars to a four-step level with a word', () => {
		expect(meshQuality(5)).toEqual({ level: 4, label: 'Excellent' });
		expect(meshQuality(4)).toEqual({ level: 3, label: 'Good' });
		expect(meshQuality(3)).toEqual({ level: 2, label: 'Fair' });
		expect(meshQuality(1)).toEqual({ level: 1, label: 'Poor' });
		expect(meshQuality(0)).toEqual({ level: 0, label: 'No signal' });
	});

	it('is null when eero reports nothing', () => {
		expect(meshQuality(null)).toBeNull();
		expect(meshQuality(undefined)).toBeNull();
	});
});

describe('eeroStatusKey', () => {
	it('normalises the colour and word forms', () => {
		expect(eeroStatusKey('green')).toBe('online');
		expect(eeroStatusKey('online')).toBe('online');
		expect(eeroStatusKey('yellow')).toBe('warning');
		expect(eeroStatusKey('red')).toBe('offline');
		expect(eeroStatusKey(null)).toBe('offline');
	});
});

describe('eeroRole', () => {
	it('names the gateway and the nodes', () => {
		expect(eeroRole({ is_gateway: true })).toBe('Gateway');
		expect(eeroRole({ is_gateway: false })).toBe('Node');
	});
});
