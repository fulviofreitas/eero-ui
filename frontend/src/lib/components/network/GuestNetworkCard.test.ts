/**
 * Tests for GuestNetworkCard: the guest network on/off switch and its password section.
 *
 * Coverage:
 * - the header switch reflects and toggles the guest network
 * - shows has_password status once loaded
 * - Generate fills the password field with a 16-character value
 * - Set Password goes through ConfirmDialog before any PUT fires
 * - Clear is disabled when no password is set
 * - the submitted password is never rendered back to the page
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import GuestNetworkCard from './GuestNetworkCard.svelte';
import { guestPasswordStore, uiStore, confirmDialog } from '$stores';
import { server } from '../../../../tests/mocks/server';

async function renderLoaded(hasPassword = false) {
	server.use(
		http.get('/api/networks/:networkId/guest', () =>
			HttpResponse.json({ enabled: true, name: 'Guest', has_password: hasPassword })
		)
	);
	const utils = render(GuestNetworkCard, {
		props: { networkId: 'network-123', enabled: true, loading: false, onToggle: () => {} }
	});
	await waitFor(() =>
		expect(
			screen.getByText(hasPassword ? 'Password is set' : 'No password set (open network)')
		).toBeInTheDocument()
	);
	return utils;
}

describe('GuestNetworkCard password section', () => {
	beforeEach(() => {
		guestPasswordStore.clear();
		uiStore.closeConfirm();
	});

	it('shows "No password set" when has_password is false', async () => {
		await renderLoaded(false);
		expect(screen.getByText('No password set (open network)')).toBeInTheDocument();
	});

	it('shows "Password is set" when has_password is true', async () => {
		await renderLoaded(true);
		expect(screen.getByText('Password is set')).toBeInTheDocument();
	});

	it('Generate fills the input with a 16-character password', async () => {
		await renderLoaded(false);
		await fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

		const input = screen.getByLabelText(/^new (guest )?password$/i) as HTMLInputElement;
		expect(input.value).toHaveLength(16);
	});

	it('S3: input is type=password by default and auto-reveals after Generate', async () => {
		await renderLoaded(false);
		const input = screen.getByLabelText(/^new (guest )?password$/i) as HTMLInputElement;
		expect(input.type).toBe('password');
		expect(input.autocomplete).toBe('new-password');

		await fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
		expect(input.type).toBe('text');
		expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
	});

	it('S3: clears the password field when the Set confirmation is cancelled', async () => {
		await renderLoaded(false);
		await fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
		const input = screen.getByLabelText(/^new (guest )?password$/i) as HTMLInputElement;
		expect(input.value).toHaveLength(16);

		await fireEvent.click(screen.getByRole('button', { name: 'Set password' }));
		const dialog = get(confirmDialog);
		dialog!.onCancel?.();

		await waitFor(() => expect(input.value).toBe(''));
	});

	it('does not fire a PUT until the confirmation is acknowledged', async () => {
		await renderLoaded(false);

		let putCalls = 0;
		server.use(
			http.put('/api/networks/:networkId/guest/password', () => {
				putCalls++;
				return HttpResponse.json({
					success: true,
					guest_network: { enabled: true, name: 'Guest', has_password: true }
				});
			})
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Set password' }));

		expect(get(confirmDialog)).not.toBeNull();
		expect(putCalls).toBe(0);
	});

	it('never renders the submitted password back onto the page', async () => {
		await renderLoaded(false);
		server.use(
			http.put('/api/networks/:networkId/guest/password', () =>
				HttpResponse.json({
					success: true,
					guest_network: { enabled: true, name: 'Guest', has_password: true }
				})
			)
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
		const input = screen.getByLabelText(/^new (guest )?password$/i) as HTMLInputElement;
		const generated = input.value;

		await fireEvent.click(screen.getByRole('button', { name: 'Set password' }));
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(screen.getByText('Password is set')).toBeInTheDocument());
		expect(screen.queryByDisplayValue(generated)).not.toBeInTheDocument();
		expect(screen.queryByText(generated)).not.toBeInTheDocument();
	});

	it('disables Clear when no password is set', async () => {
		await renderLoaded(false);
		expect(screen.getByRole('button', { name: 'Clear password' })).toBeDisabled();
	});

	it('Clear is enabled when a password is set and goes through ConfirmDialog', async () => {
		await renderLoaded(true);
		const clearButton = screen.getByRole('button', { name: 'Clear password' });
		// One variant for both Clear buttons (Wi-Fi and guest): the dialog carries the danger.
		expect(clearButton).toHaveClass('btn-secondary');
		expect(clearButton).not.toBeDisabled();

		let deleteCalls = 0;
		server.use(
			http.delete('/api/networks/:networkId/guest/password', () => {
				deleteCalls++;
				return HttpResponse.json({
					success: true,
					guest_network: { enabled: true, name: 'Guest', has_password: false }
				});
			})
		);

		await fireEvent.click(clearButton);
		expect(get(confirmDialog)).not.toBeNull();
		expect(deleteCalls).toBe(0);
	});
});

describe('GuestNetworkCard switch', () => {
	beforeEach(() => {
		guestPasswordStore.clear();
		uiStore.closeConfirm();
	});

	it('shows a checked switch and "Guests can join" when the guest network is on', () => {
		render(GuestNetworkCard, {
			props: { networkId: 'network-123', enabled: true, loading: false, onToggle: () => {} }
		});
		expect(screen.getByRole('switch', { name: 'Guest network' })).toBeChecked();
		expect(screen.getByText('Guests can join')).toBeInTheDocument();
	});

	it('shows an unchecked switch when the guest network is off', () => {
		render(GuestNetworkCard, {
			props: { networkId: 'network-123', enabled: false, loading: false, onToggle: () => {} }
		});
		expect(screen.getByRole('switch', { name: 'Guest network' })).not.toBeChecked();
		expect(screen.getByText('Guest network is off')).toBeInTheDocument();
	});

	it('calls onToggle when the switch changes', async () => {
		const onToggle = vi.fn();
		render(GuestNetworkCard, {
			props: { networkId: 'network-123', enabled: true, loading: false, onToggle }
		});
		await fireEvent.click(screen.getByRole('switch', { name: 'Guest network' }));
		expect(onToggle).toHaveBeenCalledOnce();
	});

	it('disables the switch while a toggle is in flight', () => {
		render(GuestNetworkCard, {
			props: { networkId: 'network-123', enabled: true, loading: true, onToggle: () => {} }
		});
		expect(screen.getByRole('switch', { name: 'Guest network' })).toBeDisabled();
	});
});

describe('GuestNetworkCard layout', () => {
	beforeEach(() => {
		guestPasswordStore.clear();
		uiStore.closeConfirm();
	});

	it('renders the switch and the password controls in one card', async () => {
		await renderLoaded(true);
		const cards = screen.getAllByRole('region');
		expect(cards).toHaveLength(1);
		const card = screen.getByRole('region', { name: 'Guest network' });
		expect(within(card).getByRole('switch', { name: 'Guest network' })).toBeInTheDocument();
		expect(within(card).getByRole('heading', { level: 3, name: 'Password' })).toBeInTheDocument();
		expect(within(card).getByLabelText('New guest password')).toBeInTheDocument();
		expect(within(card).getByRole('button', { name: 'Set password' })).toBeInTheDocument();
		expect(card.querySelector('#guest-password')).not.toBeNull();
	});
});
