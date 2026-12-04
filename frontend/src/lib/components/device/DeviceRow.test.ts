/**
 * Tests for DeviceRow.svelte's action menu (plan § 5, § 8.2, WP5 A6):
 * - Block is pessimistic and unverified: the confirm dialog it queues via
 *   `uiStore.confirm()` carries wording that says so, so an operator isn't
 *   left assuming the write is as trustworthy as unblock/rename.
 * - Unblock and rename do NOT go through a confirm dialog at all (Verified,
 *   § 5 - safe for the existing optimistic pattern).
 * - Rename opens the shared RenameModal (not a native `prompt()`).
 * - The menu is now the Dropdown primitive: aria-haspopup/expanded on the
 *   trigger, Escape closes and refocuses the trigger, no mouseleave-only close.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import DeviceRow from './DeviceRow.svelte';
import { devicesStore, uiStore } from '$stores';
import type { DeviceSummary } from '$api/types';

function makeDevice(overrides: Partial<DeviceSummary> = {}): DeviceSummary {
	return {
		id: 'dev-1',
		url: null,
		mac: 'AA:BB:CC:DD:EE:01',
		ip: '192.168.1.100',
		nickname: 'iPhone',
		hostname: 'iphone',
		display_name: 'iPhone',
		manufacturer: 'Apple',
		model_name: null,
		device_type: 'phone',
		connected: true,
		wireless: true,
		blocked: false,
		paused: false,
		is_guest: false,
		connection_type: 'wireless',
		signal_strength: -50,
		frequency: '5GHz',
		connected_to_eero: 'Living Room',
		last_active: null,
		profile_id: null,
		profile_name: null,
		...overrides
	};
}

async function openActionMenu() {
	await fireEvent.click(screen.getByRole('button', { name: 'Device actions' }));
}

describe('DeviceRow action menu', () => {
	beforeEach(() => {
		uiStore.closeConfirm();
	});

	it('block (Unverified, § 5) queues a confirm dialog whose details mention it is not verified', async () => {
		render(DeviceRow, { props: { device: makeDevice({ blocked: false }) } });

		await openActionMenu();
		await fireEvent.click(screen.getByRole('menuitem', { name: /Block/ }));

		await waitFor(() => expect(get(uiStore).confirmDialog).not.toBeNull());
		const dialog = get(uiStore).confirmDialog!;
		expect(dialog.danger).toBe(true);
		expect(dialog.details?.join(' ')).toMatch(/not verified/i);
	});

	it('copies the MAC address from the row menu', async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
		const device = makeDevice();
		render(DeviceRow, { props: { device } });

		await openActionMenu();
		await fireEvent.click(screen.getByRole('menuitem', { name: /Copy MAC/ }));

		expect(writeText).toHaveBeenCalledWith(device.mac);
	});

	it('unblock (Verified, § 5) never queues a confirm dialog', async () => {
		render(DeviceRow, { props: { device: makeDevice({ blocked: true }) } });

		await openActionMenu();
		await fireEvent.click(screen.getByRole('menuitem', { name: /Unblock/ }));

		// Give any (incorrect) confirm() call a tick to land before asserting its absence.
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(get(uiStore).confirmDialog).toBeNull();
	});

	it('rename (Verified, § 5) opens the rename dialog and saves without a confirm', async () => {
		const promptSpy = vi.spyOn(window, 'prompt');
		const setNickname = vi.spyOn(devicesStore, 'setNickname').mockResolvedValue(true);
		render(DeviceRow, { props: { device: makeDevice() } });

		await openActionMenu();
		await fireEvent.click(screen.getByRole('menuitem', { name: /Rename/ }));

		const input = (await screen.findByLabelText('New name')) as HTMLInputElement;
		expect(screen.getByRole('dialog', { name: 'Rename Device' })).toBeInTheDocument();
		expect(input.value).toBe('iPhone');

		await fireEvent.input(input, { target: { value: ' Work Phone ' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(setNickname).toHaveBeenCalledWith('dev-1', 'Work Phone');
		expect(get(uiStore).confirmDialog).toBeNull();
		expect(promptSpy).not.toHaveBeenCalled();

		setNickname.mockRestore();
		promptSpy.mockRestore();
	});

	it('exposes aria-haspopup/aria-expanded on the trigger and closes on Escape, refocusing it', async () => {
		render(DeviceRow, { props: { device: makeDevice({ blocked: false }) } });
		const trigger = screen.getByRole('button', { name: 'Device actions' });

		expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
		expect(trigger).toHaveAttribute('aria-expanded', 'false');

		await fireEvent.click(trigger);
		expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await waitFor(() => expect(screen.getByRole('menuitem', { name: /Rename/ })).toHaveFocus());

		await fireEvent.keyDown(screen.getByRole('menuitem', { name: /Rename/ }), { key: 'Escape' });
		expect(screen.queryByRole('menu')).toBeNull();
		expect(trigger).toHaveFocus();
	});

	it('shows Block for an unblocked device and Unblock for a blocked one', async () => {
		const { rerender } = render(DeviceRow, { props: { device: makeDevice({ blocked: false }) } });
		await openActionMenu();
		expect(screen.getByRole('menuitem', { name: /Block/ })).toBeInTheDocument();
		expect(screen.queryByRole('menuitem', { name: /Unblock/ })).toBeNull();

		// The menu is still open across the prop update (same component
		// instance) - re-opening it here would toggle it closed instead.
		await rerender({ device: makeDevice({ blocked: true }) });
		expect(screen.getByRole('menuitem', { name: /Unblock/ })).toBeInTheDocument();
	});
});
