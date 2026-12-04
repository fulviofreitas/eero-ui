/**
 * User menu (design system § Shell): the avatar button opens a menu with the signed-in name, the
 * humanised role, Account, Keyboard shortcuts and Sign out.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { server } from '../../tests/mocks/server';
import { authStore, networksStore } from '$stores';
import Layout from './+layout.svelte';

const gotoMock = vi.fn();
vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => gotoMock(...args),
	afterNavigate: () => {},
	onNavigate: () => {}
}));

async function renderAuthenticatedLayout() {
	server.use(
		http.get('/api/auth/status', () =>
			HttpResponse.json({
				authenticated: true,
				preferred_network_id: null,
				user_email: 'sarah@example.com',
				user_name: 'Sarah Example',
				user_phone: null,
				user_role: 'owner',
				account_id: 'acct-1',
				premium_status: null,
				marketing_emails_consent: null
			})
		),
		http.get('/api/networks', () => HttpResponse.json([])),
		http.get('/api/health', () => HttpResponse.json({ status: 'ok' }))
	);

	render(Layout);

	return screen.findByRole('button', { name: 'SE, account menu: Sarah Example, Owner' });
}

describe('root layout - user menu', () => {
	beforeEach(() => {
		authStore.logout().catch(() => {});
		networksStore.clear();
		localStorage.clear();
		gotoMock.mockClear();
	});

	it('shows initials, then name, humanised role and the menu items when opened', async () => {
		const avatar = await renderAuthenticatedLayout();
		expect(avatar).toHaveTextContent('SE');
		expect(avatar).toHaveAttribute('aria-haspopup', 'menu');
		expect(avatar).toHaveAttribute('aria-expanded', 'false');

		await fireEvent.click(avatar);

		expect(avatar).toHaveAttribute('aria-expanded', 'true');
		expect(screen.getByText('Sarah Example')).toBeInTheDocument();
		expect(screen.getByText('Owner')).toBeInTheDocument();
		expect(screen.queryByText('owner')).toBeNull();

		const menu = screen.getByRole('menu', { name: 'Account' });
		expect(menu).toBeInTheDocument();
		for (const name of ['Account', /keyboard shortcuts/i, 'Sign out']) {
			expect(screen.getByRole('menuitem', { name })).toBeInTheDocument();
		}
		await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Account' })).toHaveFocus());
	});

	it('moves with the arrow keys and closes on Escape, returning focus to the avatar', async () => {
		const avatar = await renderAuthenticatedLayout();
		await fireEvent.click(avatar);
		const account = screen.getByRole('menuitem', { name: 'Account' });
		await waitFor(() => expect(account).toHaveFocus());

		await fireEvent.keyDown(account, { key: 'ArrowDown' });
		expect(screen.getByRole('menuitem', { name: /keyboard shortcuts/i })).toHaveFocus();

		await fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
		expect(screen.queryByRole('menu')).toBeNull();
		expect(avatar).toHaveFocus();
	});

	it('Account navigates to /account', async () => {
		const avatar = await renderAuthenticatedLayout();
		await fireEvent.click(avatar);
		await fireEvent.click(screen.getByRole('menuitem', { name: 'Account' }));

		expect(gotoMock).toHaveBeenCalledWith('/account');
		expect(screen.queryByRole('menu')).toBeNull();
	});

	it('Keyboard shortcuts opens the shortcuts help', async () => {
		const avatar = await renderAuthenticatedLayout();
		await fireEvent.click(avatar);
		await fireEvent.click(screen.getByRole('menuitem', { name: /keyboard shortcuts/i }));

		await waitFor(() =>
			expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument()
		);
	});

	it('Sign out signs out and goes to /login', async () => {
		let loggedOut = false;
		server.use(
			http.post('/api/auth/logout', () => {
				loggedOut = true;
				return HttpResponse.json({ success: true });
			})
		);
		const avatar = await renderAuthenticatedLayout();
		await fireEvent.click(avatar);
		await fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));

		await waitFor(() => expect(gotoMock).toHaveBeenCalledWith('/login'));
		expect(loggedOut).toBe(true);
	});
});
