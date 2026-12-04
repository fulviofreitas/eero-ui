import { describe, it, expect } from 'vitest';
import { NAV_GROUPS, activeNavId, navHref } from './nav';
import {
	NETWORK_SECTIONS,
	networkSectionHref
} from '#lib/components/network/sections/network-sections.js';
import { SETTINGS_INDEX } from './settings-index';
import { ICON_PATHS } from '#lib/icons/paths.js';

describe('shell nav model', () => {
	it('groups the destinations as Monitor, Inventory, Configure', () => {
		expect(NAV_GROUPS.map((g) => [g.label, g.items.map((i) => i.label)])).toEqual([
			['Monitor', ['Dashboard', 'Topology', 'Diagnostics', 'Roaming']],
			['Inventory', ['Devices', 'Eeros', 'Profiles']],
			['Configure', ['Network settings', 'Account']]
		]);
	});

	it('uses activity for Diagnostics and shuffle for Roaming, and only icons that exist', () => {
		const icons = Object.fromEntries(NAV_GROUPS.flatMap((g) => g.items).map((i) => [i.id, i.icon]));
		expect(icons.diagnostics).toBe('activity');
		expect(icons.roaming).toBe('shuffle');
		for (const icon of Object.values(icons)) expect(ICON_PATHS[icon]).toBeTruthy();
	});

	it('resolves network-scoped links only with a network id', () => {
		expect(navHref('diagnostics', 'n1')).toBe('/network/n1/diagnostics');
		expect(navHref('roaming', 'n1')).toBe('/network/n1/roaming');
		expect(navHref('network', 'n1')).toBe('/network/n1');
		expect(navHref('network', null)).toBeNull();
		expect(navHref('diagnostics', undefined)).toBeNull();
		expect(navHref('devices', null)).toBe('/devices');
		expect(networkSectionHref('a b', 'dns')).toBe('/network/a%20b/dns');
	});

	it.each([
		['/', 'dashboard'],
		['/topology', 'topology'],
		['/devices', 'devices'],
		['/devices/d1', 'devices'],
		['/eeros/e1', 'eeros'],
		['/profiles/p1', 'profiles'],
		['/account', 'account'],
		['/network/n1', 'network'],
		['/network/n1/wifi', 'network'],
		['/network/n1/diagnostics', 'diagnostics'],
		['/network/n1/roaming', 'roaming'],
		['/login', null],
		['/network', null]
	])('%s belongs to %s', (path, id) => {
		expect(activeNavId(path)).toBe(id);
	});

	it('maps every indexed setting to a known network section', () => {
		const sections = new Set(NETWORK_SECTIONS.map((s) => s.id));
		for (const setting of SETTINGS_INDEX) expect(sections.has(setting.section)).toBe(true);
	});
});
