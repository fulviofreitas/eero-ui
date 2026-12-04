/**
 * countDevicesInProfiles: the dashboard's "devices in profiles" figure (decision 4) counts each
 * currently known device once and never exceeds the total number of devices.
 */

import { describe, it, expect } from 'vitest';
import { countDevicesInProfiles } from './devices';

const device = (id: string, profile_id: string | null = null, mac: string | null = null) => ({
	id,
	mac: mac ?? `aa:bb:cc:dd:ee:${id}`,
	profile_id
});

const profile = (
	id: string,
	device_ids: string[],
	devices: { id: string | null; mac: string | null }[] = []
) => ({
	id,
	device_ids,
	// The helper only reads id and mac from each member.
	devices: devices as never
});

describe('countDevicesInProfiles', () => {
	it('counts a device listed by two profiles once', () => {
		const devices = [device('01'), device('02'), device('03')];
		const profiles = [profile('p1', ['01', '02']), profile('p2', ['02'])];
		expect(countDevicesInProfiles(profiles, devices)).toBe(2);
	});

	it('ignores profile members that are no longer known devices', () => {
		const devices = [device('01')];
		const profiles = [profile('p1', ['01', 'gone-1', 'gone-2'])];
		expect(countDevicesInProfiles(profiles, devices)).toBe(1);
	});

	it('never exceeds the total number of devices', () => {
		const devices = [device('01'), device('02')];
		const profiles = [
			profile('p1', ['01', '02', 'x', 'y']),
			profile('p2', ['01', '02', 'z']),
			profile('p3', ['01'])
		];
		const count = countDevicesInProfiles(profiles, devices);
		expect(count).toBe(2);
		expect(count).toBeLessThanOrEqual(devices.length);
	});

	it('matches by the device profile_id and by member MAC as well as by id', () => {
		const devices = [device('01', 'p1'), device('02', null, 'AA:00:00:00:00:02'), device('03')];
		const profiles = [
			profile('p1', []),
			profile('p2', [], [{ id: null, mac: 'aa:00:00:00:00:02' }])
		];
		expect(countDevicesInProfiles(profiles, devices)).toBe(2);
	});

	it('is zero with no profiles or no devices', () => {
		expect(countDevicesInProfiles([], [device('01')])).toBe(0);
		expect(countDevicesInProfiles([profile('p1', ['01'])], [])).toBe(0);
	});
});
