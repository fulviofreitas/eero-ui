import { describe, it, expect } from 'vitest';
import {
	meshQuality,
	eeroStatusKey,
	eeroRole,
	backhaulShort,
	upstreamLabel,
	uplinkLabel
} from './mesh-quality';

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

describe('uplinkLabel', () => {
	it('names the gateway link, the backhaul type and a wireless band', () => {
		expect(uplinkLabel({ is_gateway: true, backhaul_type: 'wired' })).toBe('Wired · internet');
		expect(uplinkLabel({ is_gateway: false, backhaul_type: 'wired' })).toBe('Wired backhaul');
		expect(
			uplinkLabel({ is_gateway: false, backhaul_type: 'wireless', backhaul_band: '6GHz' })
		).toBe('Wireless backhaul · 6 GHz');
		expect(uplinkLabel({ is_gateway: false, backhaul_type: 'wireless' })).toBe('Wireless backhaul');
	});

	it('says unknown instead of guessing wireless', () => {
		expect(uplinkLabel({ is_gateway: false, backhaul_type: 'unknown' })).toBe('Unknown backhaul');
		expect(backhaulShort({ is_gateway: false, backhaul_type: 'unknown' })).toBe('Unknown');
		expect(backhaulShort({ is_gateway: true, backhaul_type: 'wireless' })).toBe('Wired');
	});

	it("keeps eero's 5 bars as Excellent on a wired backhaul", () => {
		expect(meshQuality(5)?.label).toBe('Excellent');
	});
});

describe('upstreamLabel', () => {
	it('is a dash on the gateway, the parent name when known, and Unknown otherwise', () => {
		expect(upstreamLabel({ is_gateway: true })).toBe('—');
		expect(
			upstreamLabel({ is_gateway: false, upstream_eero_id: '1', upstream_location: 'Kitchen' })
		).toBe('Kitchen');
		expect(
			upstreamLabel({ is_gateway: false, upstream_eero_id: '1', upstream_location: null })
		).toBe('1');
		expect(upstreamLabel({ is_gateway: false, upstream_eero_id: null })).toBe('Unknown');
		// A resolved parent without an ID still shows its location.
		expect(
			upstreamLabel({ is_gateway: false, upstream_eero_id: null, upstream_location: 'Kitchen' })
		).toBe('Kitchen');
	});
});
