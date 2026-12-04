import { describe, it, expect } from 'vitest';
import { deviceTypeLabel } from './device-type';

describe('deviceTypeLabel', () => {
	it('humanises raw enums in sentence case', () => {
		expect(deviceTypeLabel('security_camera')).toBe('Security camera');
		expect(deviceTypeLabel('game_console')).toBe('Game console');
	});

	it('keeps acronyms and eero shorthand readable', () => {
		expect(deviceTypeLabel('iot')).toBe('Smart home');
		expect(deviceTypeLabel('tv')).toBe('TV');
	});

	it('uses one em dash when there is no type', () => {
		expect(deviceTypeLabel(null)).toBe('—');
		expect(deviceTypeLabel('')).toBe('—');
	});
});
