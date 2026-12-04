/**
 * Device detail layout: Rename leads the header actions, Block keeps its danger confirm, and the
 * settings-class secondary WAN control sits in the Danger zone at the bottom of the page.
 */

import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import { server } from '../../../../tests/mocks/server';
import { confirmDialog, uiStore, entitlementsStore } from '$stores';

vi.mock('$app/state', () => ({
	page: {
		url: new URL('http://localhost/devices/dev-1'),
		params: { id: 'dev-1' },
		route: { id: '/devices/[id]' },
		status: 200,
		error: null,
		data: {},
		form: null
	}
}));

let Page: (typeof import('./+page.svelte'))['default'];
beforeAll(async () => {
	Page = (await import('./+page.svelte')).default;
}, 60000);

const device = {
	id: 'dev-1',
	url: '/devices/dev-1',
	network_id: 'network-123',
	mac: 'aa:bb:cc:dd:ee:01',
	ip: '192.168.4.11',
	ips: ['192.168.4.11'],
	ipv4: '192.168.4.11',
	nickname: 'Phone',
	hostname: 'phone',
	display_name: 'Phone',
	manufacturer: 'Apple',
	model_name: null,
	device_type: 'security_camera',
	connected: true,
	wireless: true,
	connection_type: 'wireless',
	blocked: false,
	paused: false,
	is_guest: false,
	is_private: false,
	signal_strength: -60,
	signal_bars: 3,
	frequency: '5GHz',
	frequency_mhz: 5180,
	channel: 36,
	ssid: 'Home',
	rx_bitrate: null,
	tx_bitrate: null,
	connected_to_eero: 'Office',
	connected_to_eero_id: 'e1',
	connected_to_eero_model: 'eero 7',
	last_active: null,
	first_active: null,
	profile_id: null,
	profile_name: null,
	subnet_kind: 'main',
	auth: null
};

describe('device detail page', () => {
	beforeEach(async () => {
		server.resetHandlers();
		uiStore.closeConfirm();
		entitlementsStore.clear();
		server.use(
			http.get('/api/devices/:deviceId', () => HttpResponse.json(device)),
			http.get('/api/profiles', () => HttpResponse.json([])),
			http.get('/api/networks/:networkId/entitlements', () =>
				HttpResponse.json({
					features: [],
					upsell_features: [],
					is_premium: false,
					premium_status: null,
					capabilities: [],
					experimental_writes: true
				})
			)
		);
		await entitlementsStore.fetch('network-123');
	});

	it('leads the header actions with Rename and humanises the device type', async () => {
		render(Page);
		const heading = await screen.findByRole('heading', { level: 1, name: 'Phone' });
		const header = heading.closest('header')!;
		const buttons = within(header).getAllByRole('button');
		expect(buttons[0]).toHaveTextContent('Rename');
		expect(within(header).getByText(/Apple · Security camera/)).toBeInTheDocument();
		expect(screen.queryByText('security_camera')).toBeNull();
	});

	it('keeps the danger confirm on Block', async () => {
		render(Page);
		await screen.findByRole('heading', { level: 1, name: 'Phone' });
		await fireEvent.click(screen.getByRole('button', { name: /^Block$/ }));
		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.danger).toBe(true);
	});

	it('puts secondary WAN access in the Danger zone, last on the page, with its confirm', async () => {
		render(Page);
		const danger = await screen.findByRole('region', { name: 'Danger zone' });
		const sections = document.querySelectorAll('section.card');
		expect(sections[sections.length - 1]).toBe(danger);

		await fireEvent.click(
			within(danger).getByRole('button', { name: /Deny secondary WAN access/ })
		);
		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.danger).toBe(true);
		expect((dialog!.details ?? []).join(' ')).toMatch(/short time/);
	});

	it('collapses the locked eero Plus features into one stack', async () => {
		render(Page);
		await screen.findByRole('heading', { level: 1, name: 'Phone' });
		const notes = await screen.findAllByText(/needs an eero Plus subscription/);
		expect(notes.length).toBe(2);
		expect(notes[0].closest('.locked-stack')).toBe(notes[1].closest('.locked-stack'));
	});

	it('prints link rates in Mbps through the shared formatter', async () => {
		server.use(
			http.get('/api/devices/:deviceId', () =>
				HttpResponse.json({ ...device, tx_bitrate: '72.2 MBit/s', rx_bitrate: '6.0 MBit/s' })
			)
		);
		render(Page);
		const rates = await screen.findByRole('region', { name: 'Transfer rates' });
		expect(within(rates).getByText('72.2 Mbps')).toBeInTheDocument();
		expect(within(rates).getByText('6 Mbps')).toBeInTheDocument();
		expect(screen.queryByText(/MBit\/s/)).toBeNull();
	});

	it('shows each identification fact once', async () => {
		render(Page);
		const identification = await screen.findByRole('region', { name: 'Identification' });
		expect(within(identification).queryByText('Display name')).toBeNull();
		expect(within(identification).getByText('Nickname')).toBeInTheDocument();

		const network = screen.getByRole('region', { name: 'Network' });
		expect(within(network).getByText('IP address')).toBeInTheDocument();
		// ip and ipv4 are the same address: one row.
		expect(within(network).queryByText('IPv4')).toBeNull();
		expect(within(network).getAllByText('192.168.4.11')).toHaveLength(1);
	});

	it('gives the header More menu the same secondary button look as the other actions', async () => {
		render(Page);
		const heading = await screen.findByRole('heading', { level: 1, name: 'Phone' });
		const header = heading.closest('header')!;
		const more = within(header).getByRole('button', { name: /More/ });
		expect(more).toHaveClass('btn', 'btn-secondary');
		expect(within(header).getByRole('button', { name: /Rename/ })).toHaveClass('btn-secondary');
	});

	it('stretches the eero Plus usage cards to one row height', async () => {
		server.use(
			http.get('/api/networks/:networkId/entitlements', () =>
				HttpResponse.json({
					features: [],
					upsell_features: [],
					is_premium: true,
					premium_status: null,
					capabilities: [],
					experimental_writes: true
				})
			)
		);
		await entitlementsStore.fetch('network-123');
		render(Page);
		const insights = await screen.findByRole('region', { name: 'Insights' });
		const usage = screen.getByRole('region', { name: 'Data usage' });
		for (const card of [insights, usage]) {
			expect(card.parentElement).toHaveClass('span-6', 'stack');
			expect(card.parentElement!.parentElement).toHaveClass('grid');
		}
	});
});
