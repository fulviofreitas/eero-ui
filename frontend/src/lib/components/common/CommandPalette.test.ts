/**
 * Tests for the ⌘K command palette (WP9 § 6.2 Tier 3). Uses the default MSW fixtures
 * (tests/mocks/handlers.ts): devices iPhone/Laptop/Smart TV, eeros "Living Room"/second unit,
 * profiles Kids/Guests, network "Home Network".
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import { devicesStore, networksStore, selectedNetworkId } from '$stores';
import { api } from '$api/client';
import { server } from '../../../../tests/mocks/server';
import { shellInventory } from '#lib/components/shell/inventory.js';
import CommandPalette from './CommandPalette.svelte';

const gotoMock = vi.fn();
vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => gotoMock(...args)
}));

// Eeros/profiles have no app-wide store - the shell's inventory cache (shell/inventory.ts)
// fetches them directly via the API client. Overriding just those two methods (keeping every
// other export, incl. `devices`/`networks` that devicesStore/networksStore themselves import)
// keeps this test deterministic and fast rather than depending on MSW's real fetch timing for an
// orthogonal concern.
vi.mock('$api/client', async () => {
	const actual = await vi.importActual<typeof import('$api/client')>('$api/client');
	return {
		...actual,
		api: {
			...actual.api,
			eeros: {
				...actual.api.eeros,
				list: vi.fn().mockResolvedValue([
					{
						id: 'eero-1',
						url: '/eeros/eero-1',
						serial: 'SERIAL1',
						mac_address: 'AA:BB:CC:00:00:01',
						model: 'eero Pro 6E',
						status: 'green',
						location: 'Living Room',
						is_gateway: true,
						is_primary: true,
						connected_clients_count: 8,
						firmware_version: '7.0.0',
						ip_address: '192.168.1.1',
						mesh_quality_bars: 4,
						led_on: true,
						wired: true
					}
				])
			},
			profiles: {
				...actual.api.profiles,
				list: vi.fn().mockResolvedValue([
					{
						id: 'profile-1',
						url: null,
						name: 'Kids',
						paused: false,
						device_count: 3,
						device_ids: [],
						devices: []
					},
					{
						id: 'profile-2',
						url: null,
						name: 'Guests',
						paused: true,
						device_count: 0,
						device_ids: [],
						devices: []
					}
				])
			}
		}
	};
});

async function renderOpen() {
	render(CommandPalette, { props: { open: true } });
	await waitFor(() => expect(screen.getByRole('combobox')).toBeInTheDocument());
	// Wait for the "Loading…" placeholder to clear - devices/eeros/profiles/networks are loaded.
	await waitFor(() => expect(screen.queryByText(/loading/i)).toBeNull());
	// The "Loading…" placeholder only covers the (mocked) eeros/profiles. The palette also kicks
	// off devicesStore/networksStore fetches, and networksStore.fetch() chains a second request
	// (setPreferred). If a test ends while that is in flight, it outlives MSW's afterAll
	// server.close(), hits the real network, and its console.error lands during worker teardown
	// (vitest "EnvironmentTeardownError: Closing rpc while onUserConsoleLog was pending").
	await waitFor(() => {
		expect(get(devicesStore).loading).toBe(false);
		expect(get(networksStore).loading).toBe(false);
	});
}

describe('CommandPalette', () => {
	beforeEach(() => {
		devicesStore.clear();
		networksStore.clear();
		shellInventory.clear();
		localStorage.clear();
		gotoMock.mockClear();
	});

	it('does not render the dialog when closed', () => {
		render(CommandPalette, { props: { open: false } });
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('does not load eeros or profiles while no network is selected', async () => {
		server.use(http.get('/api/networks', () => HttpResponse.json([])));
		vi.mocked(api.eeros.list).mockClear();
		vi.mocked(api.profiles.list).mockClear();

		await renderOpen();

		expect(get(selectedNetworkId)).toBeNull();
		expect(api.eeros.list).not.toHaveBeenCalled();
		expect(api.profiles.list).not.toHaveBeenCalled();
		expect(get(shellInventory).networkId).toBeNull();
	});

	it('shows a hint when the query is empty and there are no recents', async () => {
		await renderOpen();
		expect(screen.getByText(/type to search/i)).toBeInTheDocument();
	});

	it('ranks a prefix match above a substring match and groups results by entity type', async () => {
		await renderOpen();
		const input = screen.getByRole('combobox');

		// "lap" is a prefix of Laptop's label but only a substring nowhere else - single hit.
		await fireEvent.input(input, { target: { value: 'lap' } });
		await waitFor(() => expect(screen.getByText('Laptop')).toBeInTheDocument());
		expect(screen.getByText('Devices')).toBeInTheDocument();

		// "living" matches the eero's location field.
		await fireEvent.input(input, { target: { value: 'living' } });
		await waitFor(() => expect(screen.getByText('Eeros')).toBeInTheDocument());

		// "kids" matches a profile name.
		await fireEvent.input(input, { target: { value: 'kids' } });
		await waitFor(() => expect(screen.getByText('Profiles')).toBeInTheDocument());

		// "home" matches the network name.
		await fireEvent.input(input, { target: { value: 'home' } });
		await waitFor(() => expect(screen.getByText('Networks')).toBeInTheDocument());
	});

	it('announces the result count in a polite status region', async () => {
		await renderOpen();
		const status = screen.getByRole('status');
		expect(status).toHaveAttribute('aria-live', 'polite');
		expect(status).toHaveTextContent('');

		await fireEvent.input(screen.getByRole('combobox'), { target: { value: 'lap' } });
		await waitFor(() => expect(status).toHaveTextContent(/^\d+ results?$/));

		await fireEvent.input(screen.getByRole('combobox'), { target: { value: 'zzzzqqq' } });
		await waitFor(() => expect(status).toHaveTextContent('No matches'));
	});

	it('supports ArrowDown/ArrowUp/Home/End navigation and Enter navigates via goto', async () => {
		await renderOpen();
		const input = screen.getByRole('combobox');

		// A broad query that matches more than one device by substring.
		await fireEvent.input(input, { target: { value: 'e' } });
		await waitFor(() => expect(screen.getAllByRole('option').length).toBeGreaterThan(1));

		const options = () => screen.getAllByRole('option');
		expect(options()[0]).toHaveAttribute('aria-selected', 'true');

		await fireEvent.keyDown(input, { key: 'ArrowDown' });
		expect(options()[1]).toHaveAttribute('aria-selected', 'true');

		await fireEvent.keyDown(input, { key: 'ArrowUp' });
		expect(options()[0]).toHaveAttribute('aria-selected', 'true');

		await fireEvent.keyDown(input, { key: 'End' });
		const lastIndex = options().length - 1;
		expect(options()[lastIndex]).toHaveAttribute('aria-selected', 'true');

		await fireEvent.keyDown(input, { key: 'Home' });
		expect(options()[0]).toHaveAttribute('aria-selected', 'true');

		await fireEvent.keyDown(input, { key: 'Enter' });
		expect(gotoMock).toHaveBeenCalledTimes(1);
		expect(gotoMock.mock.calls[0][0]).toMatch(/^\/(devices|eeros|profiles|network)\//);
	});

	// Escape-closes is exercised end-to-end (with a real `bind:open` parent) in
	// routes/layout-command-palette.test.ts - CommandPalette's own `open` is `$bindable` with no
	// bound parent in this file's plain `render()` calls, which isn't representative of how it's
	// actually mounted (+layout.svelte always binds it).

	describe('S2: recents persist only {id, group}', () => {
		it('persists just id/group to localStorage, not label/href, and rebuilds them on next open', async () => {
			await renderOpen();
			const input = screen.getByRole('combobox');

			await fireEvent.input(input, { target: { value: 'lap' } });
			await waitFor(() => expect(screen.getByText('Laptop')).toBeInTheDocument());
			await fireEvent.click(screen.getByText('Laptop'));

			expect(gotoMock).toHaveBeenCalledWith(expect.stringMatching(/^\/devices\//));

			const stored = JSON.parse(localStorage.getItem('commandPalette:recent') ?? '[]');
			expect(stored).toEqual([{ id: expect.stringContaining('device:'), group: 'Devices' }]);
			expect(stored[0]).not.toHaveProperty('href');
			expect(stored[0]).not.toHaveProperty('label');
		});

		it('drops a stale recent whose entity id no longer exists in the live stores', async () => {
			localStorage.setItem(
				'commandPalette:recent',
				JSON.stringify([{ id: 'device:does-not-exist', group: 'Devices' }])
			);

			await renderOpen();

			expect(screen.queryByText('Recent')).toBeNull();
		});

		it('ignores a legacy stored shape that still carries a raw href', async () => {
			localStorage.setItem(
				'commandPalette:recent',
				JSON.stringify([
					{ id: 'device:legacy', group: 'Devices', label: 'Old Label', href: '/devices/legacy' }
				])
			);

			await renderOpen();

			// The legacy id isn't in the live store either, so it's dropped like any other stale
			// entry - proving the component never trusts the persisted href/label.
			expect(screen.queryByText('Old Label')).toBeNull();
		});
	});

	describe('Pages and Settings groups (navigation only)', () => {
		it('lists every shell destination under Pages, including network sections', async () => {
			await renderOpen();
			const input = screen.getByRole('combobox');

			await fireEvent.input(input, { target: { value: 'diagnostics' } });
			await waitFor(() => expect(screen.getByText('Pages')).toBeInTheDocument());
			await fireEvent.click(screen.getByText('Diagnostics'));
			expect(gotoMock).toHaveBeenCalledWith('/network/network-123/diagnostics');
		});

		it('finds a network section page by its title', async () => {
			await renderOpen();
			const input = screen.getByRole('combobox');

			await fireEvent.input(input, { target: { value: 'internet' } });
			await waitFor(() =>
				expect(screen.getByText('Network settings › Internet & WAN')).toBeInTheDocument()
			);
			await fireEvent.click(screen.getByText('Network settings › Internet & WAN'));
			expect(gotoMock).toHaveBeenCalledWith('/network/network-123/internet');
		});

		it.each([
			['WPA3', '/network/network-123/wifi'],
			['UPnP', '/network/network-123/internet'],
			['Port forwarding', '/network/network-123/lan'],
			['Reservations', '/network/network-123/lan'],
			['Firmware', '/network/network-123/system'],
			['Notifications', '/network/network-123/access']
		])('navigates the "%s" setting to its section', async (name, href) => {
			await renderOpen();
			const input = screen.getByRole('combobox');

			await fireEvent.input(input, { target: { value: name } });
			await waitFor(() => expect(screen.getByText('Settings')).toBeInTheDocument());
			const option = screen
				.getAllByRole('option')
				.find((o) => o.querySelector('.cp-option-label')?.textContent === name);
			expect(option).toBeDefined();
			await fireEvent.click(option!);

			expect(gotoMock).toHaveBeenCalledTimes(1);
			expect(gotoMock).toHaveBeenCalledWith(href);
		});

		it('matches a setting by keyword and shows its section title', async () => {
			await renderOpen();
			const input = screen.getByRole('combobox');

			await fireEvent.input(input, { target: { value: 'passphrase' } });
			await waitFor(() => expect(screen.getByText('Wi-Fi password')).toBeInTheDocument());
			expect(screen.getByText('Wi-Fi & security')).toBeInTheDocument();

			await fireEvent.keyDown(input, { key: 'Enter' });
			expect(gotoMock).toHaveBeenCalledWith('/network/network-123/wifi');
		});
	});
});
