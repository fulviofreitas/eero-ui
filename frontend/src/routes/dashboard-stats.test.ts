/**
 * Dashboard status strip: every number comes from the same data as its page, and "devices in
 * profiles" counts unique currently known devices, so it never exceeds the total.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { server } from '../../tests/mocks/server';
import { networksStore } from '$stores';
import Page from './+page.svelte';

const device = (id: string, overrides: Record<string, unknown> = {}) => ({
	id,
	url: null,
	mac: `aa:bb:cc:dd:ee:${id}`,
	ip: null,
	nickname: `Device ${id}`,
	hostname: null,
	display_name: `Device ${id}`,
	manufacturer: 'Acme',
	model_name: null,
	device_type: null,
	connected: true,
	wireless: true,
	blocked: false,
	paused: false,
	is_guest: false,
	connection_type: 'wireless',
	signal_strength: null,
	frequency: '5GHz',
	connected_to_eero: null,
	last_active: null,
	profile_id: null,
	profile_name: null,
	...overrides
});

const profile = (id: string, name: string, device_ids: string[], paused = false) => ({
	id,
	url: null,
	name,
	paused,
	device_count: device_ids.length,
	device_ids,
	devices: []
});

describe('dashboard status strip', () => {
	beforeEach(async () => {
		server.resetHandlers();
		networksStore.clear();
		server.use(
			http.get('/api/networks', () =>
				HttpResponse.json([{ id: 'network-123', name: 'Home Network', status: 'online' }])
			),
			http.get('/api/networks/:networkId', () =>
				HttpResponse.json({ id: 'network-123', name: 'Home Network', status: 'online' })
			),
			http.get('/api/eeros', () => HttpResponse.json([])),
			http.get('/api/devices', () =>
				HttpResponse.json([device('01'), device('02'), device('03', { connected: false })])
			),
			// 2 + 3 + 1 = 6 listed members, but only devices 01 and 02 are known: count is 2.
			http.get('/api/profiles', () =>
				HttpResponse.json([
					profile('p1', 'Kids', ['01', '02']),
					profile('p2', 'Guests', ['01', 'gone-1', 'gone-2'], true),
					profile('p3', 'Work', ['02'])
				])
			)
		);
		await networksStore.fetch();
	});

	it('counts each known device in a profile once and never above the total', async () => {
		render(Page);

		const profilesCard = await screen.findByRole('link', { name: /Profiles/ });
		await waitFor(() => {
			expect(
				within(profilesCard).getByText(/2 devices in profiles · 1 paused/)
			).toBeInTheDocument();
		});
		expect(within(profilesCard).getByText('Guests paused')).toBeInTheDocument();

		const devicesCard = screen.getByRole('link', { name: /Devices/ });
		expect(
			within(devicesCard).getByText(/2 connected · 1 offline · 0 blocked/)
		).toBeInTheDocument();
	});

	it('links each stat card to the page its numbers come from', async () => {
		render(Page);

		expect(await screen.findByRole('link', { name: /Profiles/ })).toHaveAttribute(
			'href',
			'/profiles'
		);
		expect(screen.getByRole('link', { name: /Devices/ })).toHaveAttribute('href', '/devices');
		expect(screen.getByRole('link', { name: /Eeros/ })).toHaveAttribute('href', '/eeros');
		expect(screen.getByRole('link', { name: /Internet/ })).toHaveAttribute(
			'href',
			'/network/network-123'
		);
	});

	it('gives every stat card the same structure, with the badge row even when it is empty', async () => {
		render(Page);

		await screen.findByRole('link', { name: /Profiles/ });
		const summary = screen.getByRole('region', { name: 'Network summary' });
		const cards = summary.querySelectorAll(':scope > .card');
		expect(cards).toHaveLength(4);
		for (const card of cards) {
			expect(card.querySelectorAll('.card-body > .stat')).toHaveLength(1);
			expect(card.querySelectorAll('.card-body > .stat-badges')).toHaveLength(1);
		}
		// No eeros and no update: the Eeros card has nothing to flag but keeps the row.
		const eerosCard = screen.getByRole('link', { name: /Eeros/ });
		expect(eerosCard.querySelector('.stat-badges')?.children).toHaveLength(0);
	});
});
