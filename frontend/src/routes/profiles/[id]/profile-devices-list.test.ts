/**
 * Tests for the profile-devices table after the DataTable migration.
 *
 * `$app/state`'s `page` is mocked here to supply a route param, since the shared stub in
 * tests/mocks/app-state.ts always resolves `params` to `{}` (see that file's own comment).
 */

import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { server } from '../../../../tests/mocks/server';
import { devicesStore, entitlementsStore } from '$stores';

vi.mock('$app/state', () => ({
	page: {
		url: new URL('http://localhost/profiles/profile-1'),
		params: { id: 'profile-1' },
		route: { id: '/profiles/[id]' },
		status: 200,
		error: null,
		data: {},
		form: null
	}
}));

const baseDevices = [
	{
		id: 'dev-1',
		url: '/devices/dev-1',
		mac: 'AA:BB:CC:00:00:01',
		ip: '10.0.5.10',
		nickname: null,
		hostname: 'zulu-laptop',
		display_name: 'Zulu Laptop',
		manufacturer: 'Acme',
		connected: true,
		wireless: true,
		paused: false
	},
	{
		id: 'dev-2',
		url: '/devices/dev-2',
		mac: 'AA:BB:CC:00:00:02',
		ip: '10.0.5.20',
		nickname: null,
		hostname: 'alpha-phone',
		display_name: 'Alpha Phone',
		manufacturer: 'Acme',
		connected: false,
		wireless: true,
		paused: true
	}
];

// The page's module graph (InsightsCard/DataUsageMiniCard pull in Chart.js) is transformed
// once here, outside any timed test, so no test pays the cold transform cost under load.
let Page: (typeof import('./+page.svelte'))['default'];
beforeAll(async () => {
	Page = (await import('./+page.svelte')).default;
}, 60000);

// R2: the row no longer carries `onRowClick`/`role="button"` - a nested
// <button> (the device-name link) inside an interactive row is invalid a11y. Body rows are
// still read via `querySelector` (not `getAllByRole('row')`) purely because that's simplest
// given the existing helper shape, not because of any residual role override.
function bodyRowFirstCellText() {
	return Array.from(screen.getByRole('table').querySelectorAll('tbody tr')).map((row) =>
		row.querySelector('.cell-primary a')?.textContent?.trim()
	);
}

describe('profile detail page - devices list view', () => {
	beforeEach(() => {
		server.resetHandlers();
		server.use(
			http.get('/api/profiles/:profileId', ({ params }) =>
				HttpResponse.json({
					id: params.profileId,
					url: `/profiles/${params.profileId}`,
					name: 'Kids',
					paused: false,
					device_count: 2,
					device_ids: ['dev-1', 'dev-2'],
					devices: baseDevices
				})
			)
		);
	});

	async function renderListView() {
		render(Page);
		await waitFor(() => expect(screen.getByText('Kids')).toBeInTheDocument());
		await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument());
	}

	// 15s timeout (default 5s): the profile detail page now also pulls in
	// InsightsCard/DataUsageMiniCard (deliverable
	// 6/7), which transitively load Chart.js - the first cold transform of
	// that tree inside this test's dynamic `importPage()` can exceed 5s.
	it('defaults to sorting by name ascending', async () => {
		await renderListView();

		const nameHeader = screen.getByRole('columnheader', { name: /^Device/ });
		expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
		// API order is Zulu, Alpha - ascending-by-name flips it to Alpha, Zulu.
		expect(bodyRowFirstCellText()).toEqual(['Alpha Phone', 'Zulu Laptop']);
	}, 15000);

	it('lists a device the API repeats once and counts unique devices in the header', async () => {
		server.use(
			http.get('/api/profiles/:profileId', ({ params }) =>
				HttpResponse.json({
					id: params.profileId,
					url: `/profiles/${params.profileId}`,
					name: 'Kids',
					paused: false,
					device_count: 3,
					device_ids: ['dev-1', 'dev-2', 'dev-1-old'],
					devices: [
						...baseDevices,
						{ ...baseDevices[0], id: 'dev-1-old', url: '/devices/dev-1-old', connected: false }
					]
				})
			)
		);
		await renderListView();

		expect(bodyRowFirstCellText()).toEqual(['Alpha Phone', 'Zulu Laptop']);
		// Page header and Devices card both count unique devices.
		expect(screen.getAllByText('2 devices · 1 online')).toHaveLength(2);
		expect(screen.queryByText(/3 devices/)).toBeNull();
	}, 15000);

	function ipCellOf(name: string) {
		const row = Array.from(screen.getByRole('table').querySelectorAll('tbody tr')).find(
			(r) => r.querySelector('.cell-primary a')?.textContent?.trim() === name
		)!;
		return row.querySelector('td .mono')?.textContent?.trim();
	}

	it('shows each device IP address', async () => {
		devicesStore.clear();
		await renderListView();
		expect(ipCellOf('Zulu Laptop')).toBe('10.0.5.10');
		expect(ipCellOf('Alpha Phone')).toBe('10.0.5.20');
	}, 15000);

	it('falls back to the network device list when a profile entry has no IP', async () => {
		server.use(
			http.get('/api/devices', () =>
				HttpResponse.json([
					{ ...baseDevices[0], ip: '10.0.5.99' },
					{ ...baseDevices[1], id: 'other-id', ip: '10.0.5.42' }
				])
			),
			http.get('/api/profiles/:profileId', ({ params }) =>
				HttpResponse.json({
					id: params.profileId,
					url: `/profiles/${params.profileId}`,
					name: 'Kids',
					paused: false,
					device_count: 2,
					device_ids: ['dev-1', 'dev-2'],
					// dev-1 keeps its own IP; dev-2 has none and matches by MAC.
					devices: [baseDevices[0], { ...baseDevices[1], ip: null }]
				})
			)
		);
		devicesStore.clear();
		await devicesStore.fetch();
		await renderListView();
		expect(ipCellOf('Zulu Laptop')).toBe('10.0.5.10');
		expect(ipCellOf('Alpha Phone')).toBe('10.0.5.42');
		devicesStore.clear();
	}, 15000);

	it('shows the Danger zone delete as an outlined danger button', async () => {
		await renderListView();
		const zone = screen.getByRole('region', { name: 'Danger zone' });
		const button = within(zone).getByRole('button', { name: /Delete profile/ });
		expect(button).toHaveClass('btn-danger-outline');
		expect(button).not.toHaveClass('btn-danger');
	}, 15000);

	it('keeps the three Filtering cards in stretching grid cells', async () => {
		server.use(
			http.get('/api/networks/:networkId/entitlements', () =>
				HttpResponse.json({
					features: [],
					upsell_features: [],
					is_premium: null,
					premium_status: null,
					capabilities: ['dns_policies'],
					experimental_writes: false
				})
			)
		);
		entitlementsStore.clear();
		await entitlementsStore.fetch('network-123');
		await renderListView();
		const section = document.querySelector('section[aria-labelledby="filtering"]')!;
		await waitFor(() => expect(section.querySelectorAll('.grid > .span-4')).toHaveLength(3));
		// `.grid > .stack > .card:last-child` grows, so the three cards share one height.
		for (const cell of section.querySelectorAll('.grid > .span-4')) {
			expect(cell).toHaveClass('stack');
			expect(cell.lastElementChild).toHaveClass('card');
		}
	}, 15000);

	it('shows an empty state when the profile has no devices', async () => {
		server.use(
			http.get('/api/profiles/:profileId', ({ params }) =>
				HttpResponse.json({
					id: params.profileId,
					url: `/profiles/${params.profileId}`,
					name: 'Guests',
					paused: false,
					device_count: 0,
					device_ids: [],
					devices: []
				})
			)
		);

		render(Page);

		await waitFor(() =>
			expect(screen.getByText('No devices found for this profile.')).toBeInTheDocument()
		);
	}, 15000);
});
