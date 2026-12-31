import { describe, it, expect } from 'vitest';
import type { ProfileDevice } from '$api/types';
import { uniqueProfileDevices, profileDeviceCount, profileOnlineCount } from './profile-devices';

function device(overrides: Partial<ProfileDevice> = {}): ProfileDevice {
	return {
		id: 'd1',
		url: '/2.2/networks/n/devices/d1',
		mac: 'AA:BB:CC:DD:EE:01',
		ip: null,
		nickname: null,
		hostname: null,
		display_name: 'Phone',
		manufacturer: null,
		connected: false,
		wireless: true,
		paused: false,
		...overrides
	};
}

describe('profile devices', () => {
	it('counts a device listed twice (same MAC, any case) once', () => {
		const devices = [
			device(),
			device({ mac: 'aa:bb:cc:dd:ee:01', url: '/2.2/networks/n/devices/d1b', id: 'd1b' }),
			device({ id: 'd2', url: '/x/d2', mac: 'AA:BB:CC:DD:EE:02' })
		];
		expect(uniqueProfileDevices(devices)).toHaveLength(2);
		expect(profileDeviceCount({ devices, device_ids: [], device_count: 3 })).toBe(2);
	});

	it('falls back to the URL, then the id, when there is no MAC', () => {
		const devices = [
			device({ mac: null }),
			device({ mac: null, id: 'other' }),
			device({ mac: null, url: null, id: 'd3' }),
			device({ mac: null, url: null, id: 'd3' })
		];
		expect(uniqueProfileDevices(devices)).toHaveLength(2);
	});

	it('keeps the connected entry when a device appears twice', () => {
		const devices = [device({ connected: false }), device({ connected: true, ip: '10.0.0.2' })];
		const [only] = uniqueProfileDevices(devices);
		expect(only.connected).toBe(true);
		expect(only.ip).toBe('10.0.0.2');
		expect(profileOnlineCount({ devices })).toBe(1);
	});

	it('uses unique device ids when the list is empty, then device_count', () => {
		expect(profileDeviceCount({ devices: [], device_ids: ['a', 'b', 'a'], device_count: 3 })).toBe(
			2
		);
		expect(profileDeviceCount({ devices: [], device_ids: [], device_count: 4 })).toBe(4);
	});
});
