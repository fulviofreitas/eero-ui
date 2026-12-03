/**
 * Network switcher with eero Multi-Admin networks: the API lists owned networks first, then
 * networks the account only administers (same shape, no ownership marker). Every one of them
 * must appear in the switcher, in API order, and be selectable.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import { server } from '../../tests/mocks/server';
import { authStore, networksStore } from '$stores';
import Layout from './+layout.svelte';

describe('root layout - network switcher (Multi-Admin)', () => {
	beforeEach(() => {
		authStore.logout().catch(() => {});
		networksStore.clear();
		localStorage.removeItem('eero_selected_network');
		vi.clearAllMocks();
	});

	it('lists owned then administered networks and switches to an administered one', async () => {
		const setPreferredCalls: string[] = [];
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
			http.get('/api/networks', () =>
				HttpResponse.json([
					{ id: 'network-123', name: 'House', status: 'online' },
					{ id: '222', name: 'Bosch', status: 'online' }
				])
			),
			http.post('/api/networks/:networkId/set-preferred', ({ params }) => {
				setPreferredCalls.push(params.networkId as string);
				return HttpResponse.json({ success: true });
			}),
			http.get('/api/health', () => HttpResponse.json({ status: 'ok' }))
		);

		render(Layout);

		const select = (await screen.findByRole('combobox', { name: /network/i })) as HTMLSelectElement;
		await waitFor(() => expect(select.options).toHaveLength(2));
		expect(Array.from(select.options).map((o) => o.textContent?.trim())).toEqual([
			'House',
			'Bosch'
		]);
		expect(select.value).toBe('network-123');

		await fireEvent.change(select, { target: { value: '222' } });

		await waitFor(() => expect(get(networksStore).selectedNetworkId).toBe('222'));
		// selectNetwork updates the store before it awaits setPreferred.
		await waitFor(() => expect(setPreferredCalls).toContain('222'));
	});
});
