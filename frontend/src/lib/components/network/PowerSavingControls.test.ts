/**
 * Tests for PowerSavingControls (power-saving enable/schedule_enabled toggles).
 *
 * Coverage:
 * - gate-off shows both switches disabled with the reason "Disabled by operator"
 * - gate-on: toggling goes through ConfirmDialog naming the mesh reboot and
 *   own disconnection
 * - a backend changed:false shows an info toast, not a success toast
 * - a failed toggle surfaces an error toast
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import PowerSavingControls from './PowerSavingControls.svelte';
import { securityWanStore, entitlementsStore, uiStore, confirmDialog } from '$stores';
import { resetSettingsLock } from '#lib/stores/settingsLock.js';
import { server } from '../../../../tests/mocks/server';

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

describe('PowerSavingControls', () => {
	beforeEach(async () => {
		securityWanStore.clear();
		entitlementsStore.clear();
		uiStore.closeConfirm();
		resetSettingsLock();
		await securityWanStore.fetch('network-123');
	});

	it('disables both switches with a visible reason when the experimental-writes gate is off', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');

		render(PowerSavingControls, { props: { networkId: 'network-123' } });

		expect(screen.getByRole('switch', { name: 'Power saving' })).toBeDisabled();
		expect(screen.getByRole('switch', { name: 'Power-saving schedule' })).toBeDisabled();
		expect(screen.getAllByText('Disabled by operator')).toHaveLength(2);
		expect(screen.getAllByText('Restarts network')).toHaveLength(2);
		// One tag per restarting control: the unverified note lives in the confirm dialog.
		expect(screen.queryByText('Not verified')).toBeNull();
	});

	it('gate-off: a forced toggle opens no confirm, calls no store and snaps back', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');
		const spy = vi.spyOn(securityWanStore, 'updatePowerSaving');

		render(PowerSavingControls, { props: { networkId: 'network-123' } });

		const toggle = screen.getByRole('switch', { name: 'Power saving' }) as HTMLInputElement;
		const before = toggle.checked;
		toggle.disabled = false;
		await fireEvent.click(toggle);

		expect(get(confirmDialog)).toBeNull();
		expect(spy).not.toHaveBeenCalled();
		expect(toggle.checked).toBe(before);
		spy.mockRestore();
	});

	it('gate-on: toggling Power Saving goes through ConfirmDialog naming the reboot and own disconnection', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(PowerSavingControls, { props: { networkId: 'network-123' } });

		let receivedBody: Record<string, unknown> | null = null;
		server.use(
			http.put('/api/networks/:networkId/power-saving', async ({ request }) => {
				receivedBody = (await request.json()) as Record<string, unknown>;
				return HttpResponse.json({
					success: true,
					changed: true,
					reboot_expected: true,
					enable: true,
					schedule_enabled: null
				});
			})
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Power saving' }));

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.danger).toBe(true);
		expect(dialog!.details?.some((d) => /restart|reboot/i.test(d))).toBe(true);
		expect(dialog!.details?.some((d) => /lose your own connection/i.test(d))).toBe(true);
		expect(dialog!.details?.some((d) => /not verified end-to-end/i.test(d))).toBe(true);
		expect(receivedBody).toBeNull();

		await dialog!.onConfirm();

		expect(receivedBody).toEqual({ enable: true });
	});

	it('shows an info toast, not a success toast, when the backend reports changed:false', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(PowerSavingControls, { props: { networkId: 'network-123' } });

		server.use(
			http.put('/api/networks/:networkId/power-saving', () =>
				HttpResponse.json({
					success: true,
					changed: false,
					reboot_expected: true,
					enable: false,
					schedule_enabled: null
				})
			)
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Power saving' }));
		const dialog = get(confirmDialog);
		const infoSpy = vi.spyOn(uiStore, 'info');
		const successSpy = vi.spyOn(uiStore, 'success');

		await dialog!.onConfirm();

		expect(infoSpy).toHaveBeenCalledWith(expect.stringMatching(/already set/i));
		expect(successSpy).not.toHaveBeenCalled();

		infoSpy.mockRestore();
		successSpy.mockRestore();
	});

	it('surfaces an error toast when the write fails', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(PowerSavingControls, { props: { networkId: 'network-123' } });

		server.use(
			http.put('/api/networks/:networkId/power-saving', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Power saving' }));
		const dialog = get(confirmDialog);
		const errorSpy = vi.spyOn(uiStore, 'error');

		await dialog!.onConfirm();

		expect(errorSpy).toHaveBeenCalled();
		errorSpy.mockRestore();
	});
});
