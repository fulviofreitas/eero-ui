import { describe, it, expect } from 'vitest';
import { humanizeEventType } from './event-type';

describe('humanizeEventType', () => {
	it.each([
		['device_connected', 'Device connected'],
		['DEVICE_DISCONNECTED', 'Device disconnected'],
		['wan-link-down', 'WAN link down'],
		['profileSchedulePaused', 'Profile schedule paused'],
		['dhcp_lease_renewed', 'DHCP lease renewed'],
		['ipv6_enabled', 'IPv6 enabled'],
		['reboot', 'Reboot'],
		['network.updated', 'Network updated']
	])('%s -> %s', (input, expected) => {
		expect(humanizeEventType(input)).toBe(expected);
	});

	it('leaves text that already reads as words unchanged', () => {
		expect(humanizeEventType('Speed test completed')).toBe('Speed test completed');
	});

	it('gives an em dash for empty or missing values', () => {
		expect(humanizeEventType('')).toBe('—');
		expect(humanizeEventType('  ')).toBe('—');
		expect(humanizeEventType(null)).toBe('—');
		expect(humanizeEventType(undefined)).toBe('—');
		expect(humanizeEventType('__')).toBe('—');
	});

	it('stringifies non-string values', () => {
		expect(humanizeEventType(42)).toBe('42');
	});
});
