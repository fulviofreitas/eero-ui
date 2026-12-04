/**
 * The one-row top bar (design system § Shell): breadcrumbs, network switcher with a text status,
 * search, theme button and the user menu, all in one `<header>`. The old centred account name,
 * raw role badge, unlabelled status dot and standalone Sign out button are gone.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { server } from '../../tests/mocks/server';
import { authStore, networksStore } from '$stores';
import Layout from './+layout.svelte';

describe('root layout - top bar', () => {
	beforeEach(async () => {
		authStore.logout().catch(() => {});
		networksStore.clear();
		vi.clearAllMocks();
	});

	it('renders breadcrumbs, network switcher, search, theme and user menu in one row', async () => {
		server.use(
			http.get('/api/auth/status', () =>
				HttpResponse.json({
					authenticated: true,
					preferred_network_id: 'network-123',
					user_email: 'operator@example.com',
					user_name: 'Operator Person',
					user_phone: null,
					user_role: 'owner',
					account_id: 'acct-1',
					premium_status: null,
					marketing_emails_consent: null
				})
			),
			http.get('/api/networks', () =>
				HttpResponse.json([{ id: 'network-123', name: 'House', status: 'online' }])
			),
			http.get('/api/health', () => HttpResponse.json({ status: 'ok' }))
		);

		render(Layout);

		const networkSelect = await screen.findByRole('combobox', { name: 'Network' });
		const topbar = networkSelect.closest('header.topbar') as HTMLElement;
		expect(topbar).not.toBeNull();

		const bar = within(topbar);
		const crumbs = bar.getByRole('navigation', { name: 'Breadcrumb' });
		const search = bar.getByRole('button', { name: /search devices, settings, actions/i });
		const theme = bar.getByRole('button', { name: /switch to (light|dark) theme/i });
		const avatar = bar.getByRole('button', { name: 'OP, account menu: Operator Person, Owner' });

		// The pill names the network and states its status in text.
		const pill = networkSelect.closest('.network-switcher') as HTMLElement;
		expect(pill.querySelector('.switcher-name')).toHaveTextContent('House');
		expect(within(pill).getByText('Online')).toBeInTheDocument();

		// Visual left-to-right order.
		const order = [crumbs, pill, search, theme, avatar];
		for (let i = 1; i < order.length; i++) {
			expect(
				order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING
			).toBeTruthy();
		}

		expect(avatar).toHaveTextContent('OP');
		expect(search.querySelector('kbd')).toHaveTextContent('⌘K');

		// Removed: standalone Sign out, raw role badge, unlabelled status dot.
		expect(screen.queryByRole('button', { name: /sign out/i })).toBeNull();
		expect(document.querySelector('.account-role, .status-dot, .status-indicator')).toBeNull();
	});

	it('shows the breadcrumb for the current page', async () => {
		server.use(
			http.get('/api/auth/status', () =>
				HttpResponse.json({
					authenticated: true,
					preferred_network_id: null,
					user_email: 'operator@example.com',
					user_name: 'Operator',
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

		const crumbs = await screen.findByRole('navigation', { name: 'Breadcrumb' });
		// The test page stub sits at "/", the Dashboard.
		expect(within(crumbs).getByText('Dashboard')).toHaveAttribute('aria-current', 'page');
	});
});
