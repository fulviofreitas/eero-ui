/**
 * Gating on the profile detail page with the experimental-writes flag OFF
 * (eero-api 8.5.3): profile delete is a verified write, so it stays available
 * (behind a danger confirm with no not-verified line), while per-profile
 * content categories and blocked applications stay gated.
 */

import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import { server } from '../../../../tests/mocks/server';
import { entitlementsStore, confirmDialog, uiStore } from '$stores';

vi.mock('$app/state', () => ({
	page: {
		url: new URL('http://localhost/profiles/profile-1'),
		params: { id: 'profile-1' },
		route: { id: '/profiles/[id]' },
		status: 200,
		error: null,
		data: {},
		form: null
	}
}));

let Page: (typeof import('./+page.svelte'))['default'];
beforeAll(async () => {
	Page = (await import('./+page.svelte')).default;
}, 60000);

describe('profile detail page - experimental flag off', () => {
	beforeEach(async () => {
		server.resetHandlers();
		uiStore.closeConfirm();
		entitlementsStore.clear();
		server.use(
			http.get('/api/profiles/:profileId', ({ params }) =>
				HttpResponse.json({
					id: params.profileId,
					url: `/profiles/${params.profileId}`,
					name: 'Kids',
					paused: false,
					device_count: 0,
					device_ids: [],
					devices: []
				})
			),
			http.get('/api/networks/:networkId/entitlements', () =>
				HttpResponse.json({
					features: [],
					upsell_features: [],
					is_premium: null,
					premium_status: null,
					capabilities: ['dns_policies'],
					experimental_writes: false
				})
			)
		);
		await entitlementsStore.fetch('network-123');
	});

	it('Delete is available and confirms as danger without a not-verified line', async () => {
		render(Page);
		await waitFor(() => expect(screen.getByText('Kids')).toBeInTheDocument());

		let deleteCalls = 0;
		server.use(
			http.delete('/api/profiles/:profileId', () => {
				deleteCalls++;
				return HttpResponse.json({ success: true });
			})
		);

		const danger = screen.getByRole('region', { name: 'Danger zone' });
		await fireEvent.click(within(danger).getByRole('button', { name: 'Delete profile' }));
		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.danger).toBe(true);
		expect((dialog!.details ?? []).join(' ')).not.toMatch(/not verified/i);
		expect(dialog!.title).toBe('Delete Profile');
		expect(dialog!.message).toBe(
			'Are you sure? Devices assigned to this profile will become unassigned.'
		);
		expect(deleteCalls).toBe(0);

		await dialog!.onConfirm();
		expect(deleteCalls).toBe(1);
	}, 15000);

	it('puts Rename first in the header and keeps Delete out of it', async () => {
		render(Page);
		await waitFor(() => expect(screen.getByText('Kids')).toBeInTheDocument());

		const header = document.querySelector('header.page-header') as HTMLElement;
		const headerButtons = within(header).getAllByRole('button');
		expect(headerButtons[0]).toHaveTextContent('Rename');
		expect(within(header).getByRole('button', { name: /Pause internet/ })).toHaveAttribute(
			'aria-pressed',
			'false'
		);
		expect(within(header).queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();

		// The danger zone is the last card on the page.
		const sections = document.querySelectorAll('section.card');
		expect(sections[sections.length - 1]).toHaveAccessibleName('Danger zone');
	}, 15000);

	it('pauses the profile from the header without a confirm', async () => {
		let pauseCalls = 0;
		server.use(
			http.post('/api/profiles/:profileId/pause', () => {
				pauseCalls++;
				return HttpResponse.json({ success: true, message: 'Paused' });
			})
		);
		render(Page);
		await waitFor(() => expect(screen.getByText('Kids')).toBeInTheDocument());

		await fireEvent.click(screen.getByRole('button', { name: /Pause internet/ }));
		expect(get(confirmDialog)).toBeNull();
		await waitFor(() => expect(pauseCalls).toBe(1));
		await waitFor(() =>
			expect(screen.getByRole('button', { name: /Resume internet/ })).toHaveAttribute(
				'aria-pressed',
				'true'
			)
		);
		expect(screen.getByText('Internet access paused')).toBeInTheDocument();
	}, 15000);

	it('shows operator notes for the still-gated cards (blocked apps, content categories)', async () => {
		render(Page);
		await waitFor(() => expect(screen.getByText('Kids')).toBeInTheDocument());
		await waitFor(() => expect(screen.getAllByRole('note').length).toBeGreaterThan(0));
		expect(screen.queryByLabelText('Application identifier')).not.toBeInTheDocument();
	}, 15000);
});
