/**
 * Device detail profile field, end to end against a stateful mock backend: assign a device to
 * a profile, change it to another one, and remove it. Each change must send the right request,
 * and the page must show the profile eero reports after the read-back, not just what was
 * chosen (regression: changing a device's profile appeared to work and then snapped back).
 */

import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import { server } from '../../../../tests/mocks/server';
import { devicesStore, entitlementsStore, uiStore } from '$stores';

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

const profiles = [
	{
		id: 'p1',
		url: null,
		name: 'Kids',
		device_count: 0,
		paused: false,
		device_ids: [],
		devices: []
	},
	{
		id: 'p2',
		url: null,
		name: 'Guests',
		device_count: 0,
		paused: false,
		device_ids: [],
		devices: []
	}
];

/** The device's profile as the mock eero cloud currently reports it. */
let assigned: { id: string; name: string } | null;
let requests: { path: string; body: unknown }[];
/** When true, writes succeed but eero keeps reporting the old profile. */
let discardWrites: boolean;

function device() {
	return {
		id: 'dev-1',
		network_id: 'network-123',
		mac: 'aa:bb:cc:dd:ee:01',
		ip: '192.168.4.11',
		display_name: 'Phone',
		connected: true,
		wireless: true,
		blocked: false,
		paused: false,
		profile_id: assigned?.id ?? null,
		profile_name: assigned?.name ?? null
	};
}

function toasts(): string[] {
	return get(uiStore).toasts.map((t) => t.message);
}

async function profileSelect(): Promise<HTMLSelectElement> {
	const select = (await screen.findByLabelText('Profile')) as HTMLSelectElement;
	await waitFor(() => expect(select).not.toBeDisabled());
	await waitFor(() => expect(select.querySelectorAll('option').length).toBe(3));
	return select;
}

describe('device detail profile field', () => {
	beforeEach(async () => {
		server.resetHandlers();
		entitlementsStore.clear();
		for (const toast of get(uiStore).toasts) uiStore.removeToast(toast.id);
		assigned = null;
		requests = [];
		discardWrites = false;
		server.use(
			http.get('/api/devices/:deviceId', () => HttpResponse.json(device())),
			http.get('/api/profiles', () => HttpResponse.json(profiles)),
			http.post('/api/profiles/:profileId/assign-devices', async ({ params, request }) => {
				const body = await request.json();
				requests.push({ path: `assign:${params.profileId}`, body });
				const profile = profiles.find((p) => p.id === params.profileId)!;
				if (!discardWrites) assigned = { id: profile.id, name: profile.name };
				return HttpResponse.json({
					success: true,
					profile_id: params.profileId,
					assigned_count: 1,
					message: null
				});
			}),
			http.post('/api/profiles/:profileId/remove-devices', async ({ params, request }) => {
				const body = await request.json();
				requests.push({ path: `remove:${params.profileId}`, body });
				if (!discardWrites && assigned?.id === params.profileId) assigned = null;
				return HttpResponse.json({
					success: true,
					profile_id: params.profileId,
					removed_count: 1,
					message: null
				});
			})
		);
	});

	it('assigns, changes and removes the profile, each one confirmed by the read-back', async () => {
		render(Page);
		const select = await profileSelect();
		expect(select).toHaveValue('');

		// Assign: no profile -> Kids
		await fireEvent.change(select, { target: { value: 'p1' } });
		await waitFor(() => expect(toasts()).toContain('Device assigned to "Kids"'));
		expect(requests).toEqual([{ path: 'assign:p1', body: { device_ids: ['dev-1'] } }]);
		await waitFor(() => expect(select).toHaveValue('p1'));
		expect(screen.getByRole('link', { name: 'View Kids profile' })).toBeInTheDocument();

		// Change: Kids -> Guests
		await waitFor(() => expect(select).not.toBeDisabled());
		await fireEvent.change(select, { target: { value: 'p2' } });
		await waitFor(() => expect(toasts()).toContain('Device assigned to "Guests"'));
		expect(requests[1]).toEqual({ path: 'assign:p2', body: { device_ids: ['dev-1'] } });
		await waitFor(() => expect(select).toHaveValue('p2'));

		// Remove: Guests -> No profile (posts to the profile the device was in)
		await waitFor(() => expect(select).not.toBeDisabled());
		await fireEvent.change(select, { target: { value: '' } });
		await waitFor(() => expect(toasts()).toContain('Device removed from its profile'));
		expect(requests[2]).toEqual({ path: 'remove:p2', body: { device_ids: ['dev-1'] } });
		await waitFor(() => expect(select).toHaveValue(''));
		expect(assigned).toBeNull();
	});

	it('reports an error, not success, when eero accepts the write but keeps the old profile', async () => {
		assigned = { id: 'p1', name: 'Kids' };
		discardWrites = true;
		render(Page);
		const select = await profileSelect();
		expect(select).toHaveValue('p1');

		await fireEvent.change(select, { target: { value: 'p2' } });

		await waitFor(() => expect(toasts().some((m) => m.includes('not in "Guests" yet'))).toBe(true));
		expect(toasts()).not.toContain('Device assigned to "Guests"');
		await waitFor(() => expect(select).toHaveValue('p1'));
	});

	it('snaps back and shows the API error when the write fails', async () => {
		assigned = { id: 'p1', name: 'Kids' };
		server.use(
			http.post('/api/profiles/:profileId/assign-devices', () =>
				HttpResponse.json({ detail: 'eero said no' }, { status: 500 })
			)
		);
		render(Page);
		const select = await profileSelect();

		await fireEvent.change(select, { target: { value: 'p2' } });

		await waitFor(() => expect(toasts().length).toBeGreaterThan(0));
		await waitFor(() => expect(select).toHaveValue('p1'));
		expect(toasts()).not.toContain('Device assigned to "Guests"');
	});

	it('keeps the page and warns when the write succeeds but the read-back fails', async () => {
		assigned = { id: 'p1', name: 'Kids' };
		let reads = 0;
		server.use(
			http.get('/api/devices/:deviceId', () => {
				reads += 1;
				return reads === 1
					? HttpResponse.json(device())
					: // Not a retried status, so the read-back fails at once.
						HttpResponse.json({ detail: 'Device not found' }, { status: 404 });
			})
		);
		render(Page);
		const select = await profileSelect();

		await fireEvent.change(select, { target: { value: 'p2' } });

		await waitFor(() => expect(toasts().some((m) => /could not be read back/.test(m))).toBe(true));
		expect(toasts().some((m) => /not in "Guests" yet/.test(m))).toBe(false);
		expect(screen.queryByText('Could not load this device')).toBeNull();
		expect(select).toHaveValue('p2');
	});

	it('sets the shared device store to the read-back when eero did not apply the change', async () => {
		assigned = { id: 'p1', name: 'Kids' };
		discardWrites = true;
		server.use(http.get('/api/devices', () => HttpResponse.json([device()])));
		await devicesStore.fetch();
		render(Page);
		const select = await profileSelect();

		await fireEvent.change(select, { target: { value: 'p2' } });

		await waitFor(() => expect(toasts().some((m) => /not in "Guests" yet/.test(m))).toBe(true));
		expect(get(devicesStore).devices.find((d) => d.id === 'dev-1')).toMatchObject({
			profile_id: 'p1',
			profile_name: 'Kids'
		});
	});
});
