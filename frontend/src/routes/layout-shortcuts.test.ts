/**
 * Global navigation shortcuts (lib/shortcuts.ts): "/" opens search, and "g" followed by a key goes
 * to a page. None of them fire while typing in a field.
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
				preferred_network_id: 'network-123',
				user_email: 'operator@example.com',
				user_name: 'Operator',
				user_phone: null,
				user_role: 'owner',
				account_id: 'acct-1',
				premium_status: null,
				marketing_emails_consent: null
			})
		),
		http.get('/api/health', () => HttpResponse.json({ status: 'ok' }))
	);

	render(Layout);

	// Default fixture network "Home Network" (network-123) is selected.
	await screen.findByRole('combobox', { name: 'Network' });
}

async function press(...keys: string[]) {
	for (const key of keys) await fireEvent.keyDown(document.body, { key });
}

describe('root layout - navigation shortcuts', () => {
	beforeEach(() => {
		authStore.logout().catch(() => {});
		networksStore.clear();
		localStorage.clear();
		gotoMock.mockClear();
	});

	it('"/" opens the command palette', async () => {
		await renderAuthenticatedLayout();

		await press('/');

		await waitFor(() => expect(screen.getByRole('dialog', { name: 'Search' })).toBeInTheDocument());
	});

	it('ignores "/" while typing in an input', async () => {
		await renderAuthenticatedLayout();
		const input = document.createElement('input');
		document.body.appendChild(input);
		input.focus();

		await fireEvent.keyDown(input, { key: '/' });

		expect(screen.queryByRole('dialog', { name: 'Search' })).toBeNull();
		document.body.removeChild(input);
	});

	it.each([
		['d', '/'],
		['v', '/devices'],
		['e', '/eeros'],
		['p', '/profiles'],
		['n', '/network/network-123'],
		['x', '/network/network-123/diagnostics'],
		['r', '/network/network-123/roaming']
	])('"g %s" goes to %s', async (key, href) => {
		await renderAuthenticatedLayout();

		await press('g', key);

		expect(gotoMock).toHaveBeenCalledWith(href);
	});

	it('does nothing for "g" followed by an unknown key, or a lone second key', async () => {
		await renderAuthenticatedLayout();

		await press('g', 'z', 'd');

		expect(gotoMock).not.toHaveBeenCalled();
	});

	it('ignores "g" sequences typed into an input', async () => {
		await renderAuthenticatedLayout();
		const input = document.createElement('input');
		document.body.appendChild(input);
		input.focus();

		await fireEvent.keyDown(input, { key: 'g' });
		await fireEvent.keyDown(input, { key: 'd' });

		expect(gotoMock).not.toHaveBeenCalled();
		document.body.removeChild(input);
	});
});
