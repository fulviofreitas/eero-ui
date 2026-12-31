/**
 * Tests for groupPermissions / sentenceLabel: dotted eero permission keys grouped by area with
 * readable, Sentence-case labels.
 */
import { describe, it, expect } from 'vitest';
import { groupPermissions, sentenceLabel } from './permission-groups';

describe('sentenceLabel', () => {
	it('reads underscores, hyphens and spaces as word breaks, in Sentence case', () => {
		expect(sentenceLabel(['admin_invites'])).toBe('Admin invites');
		expect(sentenceLabel(['conversations token'])).toBe('Conversations token');
		expect(sentenceLabel(['settings', 'port-forwards'])).toBe('Settings port forwards');
	});

	it('keeps acronyms and brand names', () => {
		expect(sentenceLabel(['multi_ssid'])).toBe('Multi SSID');
		expect(sentenceLabel(['iot'])).toBe('IoT');
		expect(sentenceLabel(['homekit'])).toBe('HomeKit');
		expect(sentenceLabel(['multistatic_ip', 'nat_with_portfwd'])).toBe(
			'Multistatic IP NAT with port forwarding'
		);
		expect(sentenceLabel(['dns_caching'])).toBe('DNS caching');
		expect(sentenceLabel(['wifi_password'])).toBe('Wi-Fi password');
		expect(sentenceLabel(['eero', 'reboot'])).toBe('eero reboot');
	});
});

describe('groupPermissions', () => {
	it('returns no groups for no keys', () => {
		expect(groupPermissions([])).toEqual([]);
	});

	it('groups subnet capabilities per subnet under "Subnets"', () => {
		const [subnets] = groupPermissions([
			'network.subnets.guest.multi_ssid',
			'network.subnets.guest.bandwidth_limit',
			'network.subnets.business.bandwidth_limit'
		]);
		expect(subnets.label).toBe('Subnets');
		expect(subnets.items).toEqual([]);
		expect(subnets.count).toBe(3);
		expect(subnets.subgroups).toEqual([
			{ id: 'business', label: 'Business', items: ['Bandwidth limit'] },
			{ id: 'guest', label: 'Guest', items: ['Bandwidth limit', 'Multi SSID'] }
		]);
	});

	it('groups by first segment, orders areas and puts a bare area key first as "Access"', () => {
		const groups = groupPermissions([
			'user.conversations_token',
			'amazon.account',
			'network.admin_invites',
			'network',
			'network.subnets.guest.multi_ssid',
			'eeros',
			'zigbee.pairing'
		]);
		expect(groups.map((g) => g.label)).toEqual([
			'Network',
			'Subnets',
			'eeros',
			'Your account',
			'Amazon',
			'Zigbee'
		]);
		expect(groups[0].items).toEqual(['Access', 'Admin invites']);
		expect(groups[2].items).toEqual(['Access']);
		expect(groups[3].items).toEqual(['Conversations token']);
		expect(groups[5].items).toEqual(['Pairing']);
	});

	it('accepts keys whose underscores already read as spaces, and any casing', () => {
		const [network, subnets] = groupPermissions([
			'Network.admin invites',
			'Network.subnets.guest.multi ssid'
		]);
		expect(network.items).toEqual(['Admin invites']);
		expect(subnets.subgroups[0]).toEqual({ id: 'guest', label: 'Guest', items: ['Multi SSID'] });
	});

	it('puts flat can_* flags under "General" with their readable labels, last', () => {
		const groups = groupPermissions(['can_manage_devices', 'network.reboot', 'can_edit_dns']);
		expect(groups.map((g) => g.label)).toEqual(['Network', 'General']);
		expect(groups[1].items).toEqual(['Edit DNS', 'Manage devices']);
	});

	it('labels a bare subnet key "Access" and ignores empty keys', () => {
		const groups = groupPermissions(['network.subnets.guest', '', ' . ']);
		expect(groups).toHaveLength(1);
		expect(groups[0].subgroups).toEqual([{ id: 'guest', label: 'Guest', items: ['Access'] }]);
	});
});
