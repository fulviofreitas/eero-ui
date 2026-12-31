/**
 * Tests for WanControls (multistaticip form + bulk secondary-WAN deny table).
 *
 * Coverage:
 * - gate-off: the multi-static-IP switch is disabled with "Disabled by operator", no Save,
 *   and the secondary-WAN list is replaced by the operator note
 * - the multi-static-IP card shows its Discard / Save footer only once the form changes;
 *   Save stays disabled with the reason beside it until the fields are valid, and carries
 *   the one "Restarts network" tag; Discard resets the form
 * - gate-on: saving multi-static-IP goes through ConfirmDialog naming the
 *   mesh reboot, own disconnection and the "not verified" note
 * - a backend changed:false shows an info toast, not a success toast
 * - adding a device MAC and applying secondary-WAN access sends the bulk
 *   payload through its own ConfirmDialog; its Apply button carries the restart tag
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import WanControls from './WanControls.svelte';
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

describe('WanControls', () => {
	beforeEach(async () => {
		securityWanStore.clear();
		entitlementsStore.clear();
		uiStore.closeConfirm();
		resetSettingsLock();
		await securityWanStore.fetch('network-123');
	});

	it('disables every control when the experimental-writes gate is off', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');

		render(WanControls, { props: { networkId: 'network-123' } });

		const toggle = screen.getByRole('switch', { name: 'Multi-static IP' });
		expect(toggle).toBeDisabled();
		expect(toggle).toHaveAccessibleDescription(/Disabled by operator/);
		expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
		expect(screen.getByText(/EERO_DASHBOARD_EXPERIMENTAL_WRITES/i)).toBeInTheDocument();
	});

	it('shows the Discard / Save footer only for a changed form, with Save disabled until valid', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(WanControls, { props: { networkId: 'network-123', part: 'multistaticip' } });

		// Clean form: no footer, no tag, no stray hint.
		expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Discard changes' })).not.toBeInTheDocument();
		expect(screen.queryByText('Restarts network')).not.toBeInTheDocument();

		await fireEvent.click(screen.getByRole('switch', { name: 'Multi-static IP' }));
		const save = screen.getByRole('button', { name: 'Save' });
		expect(save).toBeDisabled();
		expect(save).toHaveAccessibleDescription('Enter the router IP, subnet IP and subnet mask');
		expect(screen.getAllByText('Restarts network')).toHaveLength(1);
		// Empty required fields are explained by the Save reason, not flagged one by one.
		expect(screen.queryAllByRole('alert')).toHaveLength(0);

		await fireEvent.input(screen.getByLabelText('Router IP'), { target: { value: '203.0.113' } });
		expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid IPv4 address');

		await fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
		expect(screen.getByRole('switch', { name: 'Multi-static IP' })).not.toBeChecked();
		expect(screen.queryByLabelText('Router IP')).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
	});

	it('gate-on: saving multi-static-IP goes through ConfirmDialog naming the reboot and own disconnection', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(WanControls, { props: { networkId: 'network-123' } });

		await fireEvent.click(screen.getByRole('switch', { name: 'Multi-static IP' }));
		await fireEvent.input(screen.getByLabelText('Router IP'), {
			target: { value: '203.0.113.1' }
		});
		await fireEvent.input(screen.getByLabelText('Subnet IP'), {
			target: { value: '203.0.113.0' }
		});
		await fireEvent.input(screen.getByLabelText('Subnet mask'), {
			target: { value: '255.255.255.248' }
		});

		let receivedBody: Record<string, unknown> | null = null;
		server.use(
			http.put('/api/networks/:networkId/multistaticip', async ({ request }) => {
				receivedBody = (await request.json()) as Record<string, unknown>;
				return HttpResponse.json({
					success: true,
					changed: true,
					reboot_expected: true,
					config: receivedBody
				});
			})
		);

		const save = screen.getByRole('button', { name: 'Save' });
		expect(save).toBeEnabled();
		await fireEvent.click(save);

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.danger).toBe(true);
		expect(dialog!.details?.some((d) => /restart|reboot/i.test(d))).toBe(true);
		expect(dialog!.details?.some((d) => /lose your own connection/i.test(d))).toBe(true);
		expect(dialog!.details?.some((d) => /not verified end-to-end/i.test(d))).toBe(true);
		expect(receivedBody).toBeNull();

		await dialog!.onConfirm();

		expect(receivedBody).toMatchObject({ enabled: true, type: 'P' });
	});

	it('shows an info toast, not a success toast, when the backend reports changed:false', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(WanControls, { props: { networkId: 'network-123' } });

		server.use(
			http.put('/api/networks/:networkId/multistaticip', () =>
				HttpResponse.json({
					success: true,
					changed: false,
					reboot_expected: true,
					config: { enabled: false }
				})
			)
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Multi-static IP' }));
		await fireEvent.input(screen.getByLabelText('Router IP'), {
			target: { value: '203.0.113.1' }
		});
		await fireEvent.input(screen.getByLabelText('Subnet IP'), {
			target: { value: '203.0.113.0' }
		});
		await fireEvent.input(screen.getByLabelText('Subnet mask'), {
			target: { value: '255.255.255.248' }
		});
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
		const dialog = get(confirmDialog);
		const infoSpy = vi.spyOn(uiStore, 'info');
		const successSpy = vi.spyOn(uiStore, 'success');

		await dialog!.onConfirm();

		expect(infoSpy).toHaveBeenCalledWith(expect.stringMatching(/already set/i));
		expect(successSpy).not.toHaveBeenCalled();

		infoSpy.mockRestore();
		successSpy.mockRestore();
	});

	it('adds a device MAC and applies secondary-WAN access through its own ConfirmDialog', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(WanControls, { props: { networkId: 'network-123' } });

		const macInput = screen.getByLabelText('Add device MAC');
		await fireEvent.input(macInput, { target: { value: 'aa:bb:cc:dd:ee:ff' } });
		await fireEvent.keyDown(macInput, { key: 'Enter' });

		let receivedBody: Record<string, unknown> | null = null;
		server.use(
			http.put('/api/networks/:networkId/secondary-wan', async ({ request }) => {
				receivedBody = (await request.json()) as Record<string, unknown>;
				return HttpResponse.json({
					success: true,
					changed: true,
					reboot_expected: true,
					config: receivedBody
				});
			})
		);

		const apply = screen.getByRole('button', { name: /apply secondary wan access/i });
		expect(apply.parentElement!.textContent).toContain('Restarts network');
		await fireEvent.click(apply);

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(receivedBody).toBeNull();

		await dialog!.onConfirm();

		expect(receivedBody).toEqual({
			devices: [{ mac: 'aa:bb:cc:dd:ee:ff', secondary_wan_deny_access: true }]
		});
	});
});
