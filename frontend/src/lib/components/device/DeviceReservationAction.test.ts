/**
 * Tests for DeviceReservationAction ("Reserve IP" in the device Network card).
 *
 * Coverage:
 * - create success: confirm first, POST body {ip, mac, description}, flips to "Reserved" from the re-read
 * - already reserved (MAC match, case-insensitive): badge + link, no button; differing IP is noted
 * - offline / no IP / no MAC: disabled with a visible reason
 * - operator-disabled: disabled with "Disabled by operator", no confirm
 * - API error on create: error toast, button usable again, nothing reported as reserved
 * - reservation list load failure: action stays usable with a non-blocking note
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import DeviceReservationAction from './DeviceReservationAction.svelte';
import { entitlementsStore, uiStore, confirmDialog } from '$stores';
import { server } from '../../../../tests/mocks/server';
import type { DeviceDetail } from '$api/types';

function mockEntitlements(experimentalWrites: boolean) {
	server.use(
		http.get('/api/networks/:networkId/entitlements', () =>
			HttpResponse.json({
				features: [],
				upsell_features: [],
				is_premium: null,
				premium_status: null,
				capabilities: [],
				experimental_writes: experimentalWrites
			})
		)
	);
}

function makeDevice(overrides: Partial<DeviceDetail> = {}): DeviceDetail {
	return {
		id: 'dev-1',
		network_id: 'network-123',
		mac: '11:22:33:44:55:66',
		ip: '192.168.1.77',
		ipv4: null,
		connected: true,
		nickname: 'Living room TV',
		display_name: 'Living room TV',
		hostname: 'tv',
		...overrides
	} as DeviceDetail;
}

function mockReservations(rows: Array<Record<string, unknown>>) {
	server.use(
		http.get('/api/networks/:networkId/reservations', () =>
			HttpResponse.json({ reservations: rows })
		)
	);
}

const reserveButton = () => screen.getByRole('button', { name: 'Reserve IP' });

describe('DeviceReservationAction', () => {
	beforeEach(async () => {
		entitlementsStore.clear();
		uiStore.closeConfirm();
		vi.restoreAllMocks();
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		mockReservations([]);
	});

	it('confirms, POSTs {ip, mac, description}, then shows Reserved from the re-read', async () => {
		let posted: Record<string, unknown> | null = null;
		let created = false;
		server.use(
			http.get('/api/networks/:networkId/reservations', () =>
				HttpResponse.json({
					reservations: created
						? [
								{
									id: 'r-new',
									ip: '192.168.1.77',
									mac: '11:22:33:44:55:66',
									description: 'Living room TV',
									public_static_ip: null
								}
							]
						: []
				})
			),
			http.post('/api/networks/:networkId/reservations', async ({ request }) => {
				posted = (await request.json()) as Record<string, unknown>;
				created = true;
				return HttpResponse.json({ id: 'r-new', ...posted }, { status: 201 });
			})
		);
		const successSpy = vi.spyOn(uiStore, 'success');

		render(DeviceReservationAction, { props: { device: makeDevice() } });
		await waitFor(() => expect(reserveButton()).toBeEnabled());
		await fireEvent.click(reserveButton());

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.message).toContain('192.168.1.77');
		expect(posted).toBeNull();

		await dialog!.onConfirm();

		expect(posted).toEqual({
			ip: '192.168.1.77',
			mac: '11:22:33:44:55:66',
			description: 'Living room TV'
		});
		expect(successSpy).toHaveBeenCalled();
		expect(await screen.findByText('Reserved')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Reserve IP' })).not.toBeInTheDocument();
	});

	it('trims the description to 64 bytes', async () => {
		let posted: Record<string, unknown> | null = null;
		server.use(
			http.post('/api/networks/:networkId/reservations', async ({ request }) => {
				posted = (await request.json()) as Record<string, unknown>;
				return HttpResponse.json({ id: 'r' }, { status: 201 });
			})
		);
		render(DeviceReservationAction, {
			props: { device: makeDevice({ nickname: 'é'.repeat(50) }) }
		});
		await waitFor(() => expect(reserveButton()).toBeEnabled());
		await fireEvent.click(reserveButton());
		await get(confirmDialog)!.onConfirm();

		const description = (posted as unknown as { description: string }).description;
		expect(new TextEncoder().encode(description).length).toBeLessThanOrEqual(64);
		expect(description.length).toBe(32);
	});

	it('shows Reserved with the IP and a LAN link, and no button, when a reservation matches the MAC', async () => {
		mockReservations([
			{
				id: 'r1',
				ip: '192.168.1.77',
				mac: '11:22:33:44:55:66'.toUpperCase(),
				description: 'TV',
				public_static_ip: null
			}
		]);

		render(DeviceReservationAction, { props: { device: makeDevice() } });

		expect(await screen.findByText('Reserved')).toBeInTheDocument();
		expect(screen.getByText('192.168.1.77')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /LAN & DHCP/ })).toHaveAttribute(
			'href',
			'/network/network-123/lan#reservations'
		);
		expect(screen.queryByRole('button', { name: 'Reserve IP' })).not.toBeInTheDocument();
	});

	it('notes when the reserved IP differs from the current IP', async () => {
		mockReservations([
			{
				id: 'r1',
				ip: '192.168.1.10',
				mac: '11:22:33:44:55:66',
				description: null,
				public_static_ip: null
			}
		]);

		render(DeviceReservationAction, { props: { device: makeDevice() } });

		expect(await screen.findByText('192.168.1.10')).toBeInTheDocument();
		expect(screen.getByText(/differs from the current address/)).toBeInTheDocument();
	});

	it.each([
		['offline', { connected: false }, /offline/i],
		['without an IP', { ip: null, ipv4: null }, /no IP address/i],
		['without a MAC', { mac: null }, /no MAC address/i]
	])('disables the button with a visible reason when the device is %s', async (_n, patch, re) => {
		render(DeviceReservationAction, {
			props: { device: makeDevice(patch as Partial<DeviceDetail>) }
		});

		expect(reserveButton()).toBeDisabled();
		expect(screen.getByText(re)).toBeInTheDocument();
		await fireEvent.click(reserveButton());
		expect(get(confirmDialog)).toBeNull();
	});

	it('is disabled with "Disabled by operator" when experimental writes are off', async () => {
		entitlementsStore.clear();
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');

		render(DeviceReservationAction, { props: { device: makeDevice() } });

		expect(reserveButton()).toBeDisabled();
		expect(screen.getByText('Disabled by operator')).toBeInTheDocument();
		await fireEvent.click(reserveButton());
		expect(get(confirmDialog)).toBeNull();
	});

	it('shows an error toast on API failure and reports nothing as reserved', async () => {
		server.use(
			http.post('/api/networks/:networkId/reservations', () =>
				HttpResponse.json({ detail: 'IP already in use' }, { status: 409 })
			)
		);
		const errorSpy = vi.spyOn(uiStore, 'error');
		const successSpy = vi.spyOn(uiStore, 'success');

		render(DeviceReservationAction, { props: { device: makeDevice() } });
		await waitFor(() => expect(reserveButton()).toBeEnabled());
		await fireEvent.click(reserveButton());
		await get(confirmDialog)!.onConfirm();

		expect(errorSpy).toHaveBeenCalledWith(expect.stringMatching(/already in use/i));
		expect(successSpy).not.toHaveBeenCalled();
		expect(screen.queryByText('Reserved')).not.toBeInTheDocument();
		expect(reserveButton()).toBeEnabled();
	});

	it('keeps the action usable with a note when the reservation list fails to load', async () => {
		server.use(
			http.get('/api/networks/:networkId/reservations', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 400 })
			)
		);

		render(DeviceReservationAction, { props: { device: makeDevice() } });

		expect(await screen.findByText(/Could not check existing reservations/)).toBeInTheDocument();
		expect(reserveButton()).toBeEnabled();
		await fireEvent.click(reserveButton());
		expect(get(confirmDialog)!.details?.some((d) => /could not be confirmed/i.test(d))).toBe(true);
	});

	it('uses the IPv4 address of a dual-stack device', async () => {
		let posted: Record<string, unknown> | null = null;
		server.use(
			http.post('/api/networks/:networkId/reservations', async ({ request }) => {
				posted = (await request.json()) as Record<string, unknown>;
				return HttpResponse.json({ id: 'r1', ...posted }, { status: 201 });
			})
		);
		render(DeviceReservationAction, {
			props: { device: makeDevice({ ip: 'fd00::77', ipv4: '192.168.1.77' }) }
		});

		await waitFor(() => expect(reserveButton()).toBeEnabled());
		await fireEvent.click(reserveButton());
		expect(get(confirmDialog)!.message).toContain('192.168.1.77');
		await get(confirmDialog)!.onConfirm();
		await waitFor(() => expect(posted).toMatchObject({ ip: '192.168.1.77' }));
	});

	it('stays disabled until the first reservations read settles', async () => {
		let release: () => void = () => {};
		const gate = new Promise<void>((resolve) => (release = resolve));
		server.use(
			http.get('/api/networks/:networkId/reservations', async () => {
				await gate;
				return HttpResponse.json({ reservations: [] });
			})
		);
		render(DeviceReservationAction, { props: { device: makeDevice() } });

		expect(reserveButton()).toBeDisabled();
		expect(screen.getByText('Checking existing reservations…')).toBeInTheDocument();
		release();
		await waitFor(() => expect(reserveButton()).toBeEnabled());
	});

	it('shows the reservation when a failed create was applied anyway', async () => {
		let created = false;
		server.use(
			http.get('/api/networks/:networkId/reservations', () =>
				HttpResponse.json({
					reservations: created
						? [{ id: 'r1', ip: '192.168.1.77', mac: '11:22:33:44:55:66', description: null }]
						: []
				})
			),
			http.post('/api/networks/:networkId/reservations', () => {
				created = true;
				return HttpResponse.json({ detail: 'timed out' }, { status: 504 });
			})
		);
		render(DeviceReservationAction, { props: { device: makeDevice() } });

		await waitFor(() => expect(reserveButton()).toBeEnabled());
		await fireEvent.click(reserveButton());
		await get(confirmDialog)!.onConfirm();

		expect(await screen.findByText('Reserved')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Reserve IP' })).toBeNull();
		expect(get(uiStore).toasts.some((t) => /now reserved/.test(t.message))).toBe(true);
	});

	it('warns about a possible duplicate after a create that failed and is not listed', async () => {
		server.use(
			http.post('/api/networks/:networkId/reservations', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);
		render(DeviceReservationAction, { props: { device: makeDevice() } });

		await waitFor(() => expect(reserveButton()).toBeEnabled());
		await fireEvent.click(reserveButton());
		await get(confirmDialog)!.onConfirm();
		await waitFor(() => expect(reserveButton()).toBeEnabled());

		uiStore.closeConfirm();
		await fireEvent.click(reserveButton());
		expect(get(confirmDialog)!.details?.some((d) => /may duplicate/i.test(d))).toBe(true);
	});
});
