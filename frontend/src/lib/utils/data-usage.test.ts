import { describe, it, expect } from 'vitest';
import {
	usagePointLabel,
	deriveTimeSeries,
	labelOf,
	downloadOf,
	uploadOf,
	usageDeviceIdentity,
	type KnownDevice
} from './data-usage';

describe('deriveTimeSeries', () => {
	it('returns null when no entry carries a usable timestamp+value shape', () => {
		expect(deriveTimeSeries([{ foo: 'bar' }])).toBeNull();
		expect(deriveTimeSeries([])).toBeNull();
	});

	it('derives download/upload points from time+download/upload keys', () => {
		const result = deriveTimeSeries([
			{ time: '2026-01-01T00:00:00Z', download: 100, upload: 10 },
			{ time: '2026-01-02T00:00:00Z', download: 200, upload: 20 }
		]);

		expect(result).not.toBeNull();
		expect(result!.download).toEqual([
			{ x: Date.parse('2026-01-01T00:00:00Z'), y: 100 },
			{ x: Date.parse('2026-01-02T00:00:00Z'), y: 200 }
		]);
		expect(result!.upload).toEqual([
			{ x: Date.parse('2026-01-01T00:00:00Z'), y: 10 },
			{ x: Date.parse('2026-01-02T00:00:00Z'), y: 20 }
		]);
	});

	it('sorts points chronologically regardless of input order', () => {
		const result = deriveTimeSeries([
			{ timestamp: '2026-01-02T00:00:00Z', down: 2 },
			{ timestamp: '2026-01-01T00:00:00Z', down: 1 }
		]);

		expect(result!.download.map((p) => p.y)).toEqual([1, 2]);
	});

	it('reads download/upload from a nested usage/data sub-object', () => {
		const result = deriveTimeSeries([
			{ time: '2026-01-01T00:00:00Z', usage: { download: 50, upload: 5 } }
		]);

		expect(result!.download).toEqual([{ x: Date.parse('2026-01-01T00:00:00Z'), y: 50 }]);
	});
});

describe('labelOf', () => {
	it('prefers nickname, then falls back through hostname/mac/id', () => {
		expect(labelOf({ nickname: 'iPhone', mac: 'AA:BB' })).toBe('iPhone');
		expect(labelOf({ mac: 'AA:BB' })).toBe('AA:BB');
		expect(labelOf({})).toBe('Unknown');
	});
});

describe('downloadOf/uploadOf', () => {
	it('extracts numeric values from the known key spellings', () => {
		expect(downloadOf({ download_bytes: 42 })).toBe(42);
		expect(uploadOf({ up: 7 })).toBe(7);
		expect(downloadOf({})).toBeNull();
	});
});

describe('usageDeviceIdentity', () => {
	const device = (over: Partial<KnownDevice>): KnownDevice => ({
		id: 'dev-1',
		mac: 'aa:bb:cc:dd:ee:01',
		nickname: null,
		display_name: null,
		hostname: null,
		manufacturer: null,
		...over
	});

	it('uses the known device nickname, its id and its manufacturer as secondary text', () => {
		const known = [device({ nickname: 'Living room TV', manufacturer: 'Samsung' })];
		expect(usageDeviceIdentity({ mac: 'AA:BB:CC:DD:EE:01' }, known)).toEqual({
			id: 'dev-1',
			name: 'Living room TV',
			manufacturer: 'Samsung'
		});
	});

	it('skips a display name that only repeats the manufacturer in favour of the hostname', () => {
		const known = [
			device({ display_name: 'Apple', hostname: 'kitchen-ipad', manufacturer: 'Apple' })
		];
		expect(usageDeviceIdentity({ mac: 'aa-bb-cc-dd-ee-01' }, known)).toEqual({
			id: 'dev-1',
			name: 'kitchen-ipad',
			manufacturer: 'Apple'
		});
	});

	it('falls back to the manufacturer, with no repeated secondary text', () => {
		const known = [device({ display_name: 'Ring', manufacturer: 'Ring' })];
		expect(usageDeviceIdentity({ mac: 'aa:bb:cc:dd:ee:01' }, known)).toEqual({
			id: 'dev-1',
			name: 'Ring',
			manufacturer: null
		});
	});

	it('names an unknown row from its own fields and takes the id from its url', () => {
		expect(
			usageDeviceIdentity({
				mac: 'aa:bb:cc:dd:ee:99',
				hostname: 'printer',
				manufacturer: 'HP',
				url: '/2.2/networks/1/devices/abc123'
			})
		).toEqual({ id: 'abc123', name: 'printer', manufacturer: 'HP' });
	});

	it('ends at the MAC, then "Unknown device", with no link', () => {
		expect(usageDeviceIdentity({ mac: 'aa:bb:cc:dd:ee:99' })).toEqual({
			id: null,
			name: 'aa:bb:cc:dd:ee:99',
			manufacturer: null
		});
		expect(usageDeviceIdentity({})).toEqual({
			id: null,
			name: 'Unknown device',
			manufacturer: null
		});
	});
});

describe('usagePointLabel', () => {
	it('labels an entry by its date and time', () => {
		const label = usagePointLabel({ time: '2026-09-25T11:45:00.000Z', download: 1 }, 0);
		expect(label).not.toMatch(/entry/i);
		expect(label).toMatch(/Sep/);
		expect(label).toMatch(/\d{1,2}:\d{2}/);
	});

	it('falls back to the entry name, then to "Period N"', () => {
		expect(usagePointLabel({ name: 'Weekly', download: 1 }, 0)).toBe('Weekly');
		expect(usagePointLabel({ download: 1 }, 2)).toBe('Period 3');
	});
});
