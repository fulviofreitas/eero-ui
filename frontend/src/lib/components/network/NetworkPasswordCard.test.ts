/**
 * Tests for NetworkPasswordCard (network Wi-Fi password set/clear).
 *
 * Coverage:
 * - Generate fills the password field with a 16-character value
 * - Set Password goes through ConfirmDialog before any PUT fires, and the
 *   submitted password is never rendered back
 * - Clear is disabled until the "opens the network" checkbox is acknowledged
 * - Clear goes through ConfirmDialog carrying the "network becomes OPEN"
 *   wording
 * - a 422 response on Set surfaces inline, not as a toast
 * - Clear password is a secondary button (like the guest network's) and the one "Not
 *   verified" tag sits beside the buttons, not on the card header
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import NetworkPasswordCard from './NetworkPasswordCard.svelte';
import { networkPasswordStore, uiStore, confirmDialog } from '$stores';
import { server } from '../../../../tests/mocks/server';

describe('NetworkPasswordCard', () => {
	beforeEach(() => {
		networkPasswordStore.clear();
		uiStore.closeConfirm();
	});

	it('Generate fills the input with a 16-character password', async () => {
		render(NetworkPasswordCard, { props: { networkId: 'network-123' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

		const input = screen.getByLabelText(/^new (guest )?password$/i) as HTMLInputElement;
		expect(input.value).toHaveLength(16);
	});

	it('does not fire a PUT until the confirmation is acknowledged', async () => {
		render(NetworkPasswordCard, { props: { networkId: 'network-123' } });

		let putCalls = 0;
		server.use(
			http.put('/api/networks/:networkId/password', () => {
				putCalls++;
				return HttpResponse.json({
					success: true,
					changed: true,
					reboot_expected: false,
					disconnects_clients: true,
					open_network: false
				});
			})
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Set password' }));

		expect(get(confirmDialog)).not.toBeNull();
		expect(putCalls).toBe(0);
	});

	it('never renders the submitted password back onto the page and shows the reconnect note', async () => {
		render(NetworkPasswordCard, { props: { networkId: 'network-123' } });
		server.use(
			http.put('/api/networks/:networkId/password', () =>
				HttpResponse.json({
					success: true,
					changed: true,
					reboot_expected: false,
					disconnects_clients: true,
					open_network: false
				})
			)
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
		const input = screen.getByLabelText(/^new (guest )?password$/i) as HTMLInputElement;
		const generated = input.value;

		await fireEvent.click(screen.getByRole('button', { name: 'Set password' }));
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(screen.getByText(/clients will reconnect/i)).toBeInTheDocument());
		expect(screen.queryByDisplayValue(generated)).not.toBeInTheDocument();
		expect(screen.queryByText(generated)).not.toBeInTheDocument();
	});

	it('disables Clear until the open-network acknowledgement checkbox is checked', async () => {
		render(NetworkPasswordCard, { props: { networkId: 'network-123' } });
		expect(screen.getByRole('button', { name: 'Clear password' })).toBeDisabled();

		await fireEvent.click(screen.getByRole('checkbox'));
		expect(screen.getByRole('button', { name: 'Clear password' })).not.toBeDisabled();
	});

	it('Clear goes through ConfirmDialog carrying "network becomes OPEN" wording', async () => {
		render(NetworkPasswordCard, { props: { networkId: 'network-123' } });
		await fireEvent.click(screen.getByRole('checkbox'));

		let deleteCalls = 0;
		server.use(
			http.delete('/api/networks/:networkId/password', () => {
				deleteCalls++;
				return HttpResponse.json({
					success: true,
					changed: true,
					reboot_expected: false,
					disconnects_clients: true,
					open_network: true
				});
			})
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Clear password' }));

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.danger).toBe(true);
		expect(dialog!.message).toMatch(/network becomes OPEN/i);
		expect(dialog!.details?.some((d) => /not verified end-to-end/i.test(d))).toBe(true);
		expect(deleteCalls).toBe(0);

		await dialog!.onConfirm();
		expect(deleteCalls).toBe(1);
	});

	it('S3: input is type=password by default, auto-reveals after Generate, and toggles back', async () => {
		render(NetworkPasswordCard, { props: { networkId: 'network-123' } });
		const input = screen.getByLabelText(/^new (guest )?password$/i) as HTMLInputElement;
		expect(input.type).toBe('password');
		expect(input.autocomplete).toBe('new-password');

		await fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
		expect(input.type).toBe('text');

		const toggle = screen.getByRole('button', { name: /hide password/i });
		expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await fireEvent.click(toggle);
		expect(input.type).toBe('password');
	});

	it('S3: clears the password field when the Set confirmation is cancelled', async () => {
		render(NetworkPasswordCard, { props: { networkId: 'network-123' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
		const input = screen.getByLabelText(/^new (guest )?password$/i) as HTMLInputElement;
		expect(input.value).toHaveLength(16);

		await fireEvent.click(screen.getByRole('button', { name: 'Set password' }));
		const dialog = get(confirmDialog);
		dialog!.onCancel?.();

		await waitFor(() => expect(input.value).toBe(''));
	});

	it('surfaces a 422 validation response inline on Set', async () => {
		render(NetworkPasswordCard, { props: { networkId: 'network-123' } });
		server.use(
			http.put('/api/networks/:networkId/password', () =>
				HttpResponse.json(
					{ detail: 'password must be 8-63 printable ASCII characters.' },
					{ status: 422 }
				)
			)
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Set password' }));
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		expect(
			await screen.findByText(/password must be 8-63 printable ascii characters/i)
		).toBeInTheDocument();
	});

	it('renders Clear password as secondary and tags the buttons, not the card header', () => {
		const { container } = render(NetworkPasswordCard, { props: { networkId: 'network-123' } });
		const clear = screen.getByRole('button', { name: 'Clear password' });
		expect(clear).toHaveClass('btn-secondary');
		expect(clear).not.toHaveClass('btn-danger-outline');
		expect(container.querySelector('.card-header .tag-safety')).toBeNull();
		expect(container.querySelector('.card-footer')!.textContent).toContain('Not verified');
	});
});
