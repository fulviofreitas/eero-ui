/**
 * Tests for ProfileContentCategoriesCard (eero-api 8.5.x content categories).
 *
 * Coverage:
 * - dns_policies_enabled: one toggle per flag (10), writes inside the gate
 * - capable but not enabled: informational note, no toggles
 * - not capable: "not available" note
 * - gate off: no write controls (read-only readout instead)
 * - confirm names the not-verified line and the uncharacterised-write warning
 * - applied:false surfaces a warning; 409 and 403 surface specific errors
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import ProfileContentCategoriesCard from './ProfileContentCategoriesCard.svelte';
import { profileDnsPoliciesStore, entitlementsStore, uiStore, confirmDialog } from '$stores';
import { PROFILE_CONTENT_FILTER_FLAGS } from '$api/types';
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

function mockPolicies(overrides: {
	dns_policies_enabled: boolean | null;
	capable: boolean | null;
}) {
	server.use(
		http.get('/api/profiles/:profileId/dns-policies', ({ params }) =>
			HttpResponse.json({
				profile_id: params.profileId,
				filters: Object.fromEntries(PROFILE_CONTENT_FILTER_FLAGS.map((f) => [f, false])),
				is_content_filters_set: true,
				available_flags: [...PROFILE_CONTENT_FILTER_FLAGS],
				...overrides
			})
		)
	);
}

async function renderEnabled(experimentalWrites = true) {
	mockEntitlements(experimentalWrites);
	await entitlementsStore.fetch('network-123');
	render(ProfileContentCategoriesCard, { props: { profileId: 'profile-1' } });
	await waitFor(() => expect(screen.getByText('Gaming')).toBeInTheDocument());
}

describe('ProfileContentCategoriesCard', () => {
	beforeEach(() => {
		profileDnsPoliciesStore.clear();
		entitlementsStore.clear();
		uiStore.closeConfirm();
		for (const t of get(uiStore).toasts) uiStore.removeToast(t.id);
	});

	it('renders 10 toggles when DNS policies are enabled and writes are allowed', async () => {
		await renderEnabled();

		expect(screen.getAllByRole('checkbox')).toHaveLength(10);
		expect(screen.getByRole('checkbox', { name: 'SafeSearch' })).toBeChecked();
		expect(screen.getByRole('checkbox', { name: 'Gaming' })).not.toBeChecked();
	});

	it('capable but not enabled: shows an informational note and no toggles', async () => {
		mockPolicies({ dns_policies_enabled: false, capable: true });
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		render(ProfileContentCategoriesCard, { props: { profileId: 'profile-1' } });

		await waitFor(() =>
			expect(screen.getByText(/DNS policies are not enabled/)).toBeInTheDocument()
		);
		expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
	});

	it('not capable: shows the unavailable note and no toggles', async () => {
		mockPolicies({ dns_policies_enabled: null, capable: false });
		render(ProfileContentCategoriesCard, { props: { profileId: 'profile-1' } });

		await waitFor(() =>
			expect(screen.getByText(/not available on this network/)).toBeInTheDocument()
		);
		expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
	});

	it('gate off: no write controls, read-only readout and operator note instead', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');
		render(ProfileContentCategoriesCard, { props: { profileId: 'profile-1' } });

		await waitFor(() =>
			expect(screen.getByLabelText('Current content categories')).toBeInTheDocument()
		);
		expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
		expect(screen.getAllByRole('note').length).toBeGreaterThan(0);
	});

	it('toggling opens a confirm with the not-verified line and the uncharacterised warning, with no PUT yet', async () => {
		await renderEnabled();
		let puts = 0;
		server.use(
			http.put('/api/profiles/:profileId/content-filters', () => {
				puts++;
				return HttpResponse.json({ success: true, changed: true, applied: true, filters: {} });
			})
		);

		await fireEvent.click(screen.getByRole('checkbox', { name: 'Gaming' }));

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.details).toContain(
			'This action is not verified end-to-end against the eero cloud.'
		);
		expect((dialog!.details ?? []).join(' ')).toMatch(/not characterised/);
		expect((dialog!.details ?? []).join(' ')).toMatch(/nodes restart/);
		expect(puts).toBe(0);
		// Pessimistic: the checkbox did not move.
		expect(screen.getByRole('checkbox', { name: 'Gaming' })).not.toBeChecked();
	});

	it('confirming applies the change and reflects the read-back', async () => {
		await renderEnabled();

		await fireEvent.click(screen.getByRole('checkbox', { name: 'Gaming' }));
		await get(confirmDialog)!.onConfirm();

		await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Gaming' })).toBeChecked());
		expect(get(uiStore).toasts.some((t) => t.type === 'success')).toBe(true);
	});

	it('applied:false shows a warning toast and a persistent warning, and keeps the read-back', async () => {
		await renderEnabled();
		server.use(
			http.put('/api/profiles/:profileId/content-filters', () =>
				HttpResponse.json({
					success: true,
					changed: true,
					applied: false,
					filters: Object.fromEntries(PROFILE_CONTENT_FILTER_FLAGS.map((f) => [f, false]))
				})
			)
		);

		await fireEvent.click(screen.getByRole('checkbox', { name: 'Gaming' }));
		await get(confirmDialog)!.onConfirm();

		await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'warning')).toBe(true));
		expect(get(uiStore).toasts.some((t) => t.type === 'success')).toBe(false);
		expect(screen.getByRole('alert')).toHaveTextContent(/did not apply/);
		expect(screen.getByRole('checkbox', { name: 'Gaming' })).not.toBeChecked();
	});

	it('409 dns_policies_disabled shows the specific error and falls back to the info state', async () => {
		await renderEnabled();
		server.use(
			http.put('/api/profiles/:profileId/content-filters', () =>
				HttpResponse.json(
					{ detail: 'DNS policies are not enabled.', type: 'dns_policies_disabled' },
					{ status: 409 }
				)
			)
		);

		await fireEvent.click(screen.getByRole('checkbox', { name: 'Gaming' }));
		await get(confirmDialog)!.onConfirm();

		await waitFor(() =>
			expect(
				get(uiStore).toasts.some(
					(t) =>
						t.type === 'error' && /DNS policies are not enabled on this network/.test(t.message)
				)
			).toBe(true)
		);
		await waitFor(() => expect(screen.queryAllByRole('checkbox')).toHaveLength(0));
		expect(screen.getByRole('note')).toHaveTextContent(/DNS policies are not enabled/);
	});

	it('403 shows the operator-disabled error', async () => {
		await renderEnabled();
		server.use(
			http.put('/api/profiles/:profileId/content-filters', () =>
				HttpResponse.json(
					{ detail: 'Experimental writes are disabled.', type: 'experimental_disabled' },
					{ status: 403 }
				)
			)
		);

		await fireEvent.click(screen.getByRole('checkbox', { name: 'Gaming' }));
		await get(confirmDialog)!.onConfirm();

		await waitFor(() =>
			expect(
				get(uiStore).toasts.some(
					(t) => t.type === 'error' && /disabled by the operator/.test(t.message)
				)
			).toBe(true)
		);
		expect(screen.getAllByRole('checkbox')).toHaveLength(10);
	});
});
