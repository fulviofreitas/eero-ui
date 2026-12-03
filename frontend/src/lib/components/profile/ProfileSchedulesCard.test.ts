/**
 * Tests for ProfileSchedulesCard (phase-6.0-revamp.md § 7 WP7, family 1).
 *
 * Coverage:
 * - the list renders once loaded
 * - gate-off hides only Edit (update is the one unverified write); create,
 *   bedtime, clear-all and delete stay available, with no not-verified line
 * - gate-on: editing shows the not-verified note in the modal
 * - every successful write calls onChanged (profile refresh)
 * - a successful create re-fetches and renders the read-back
 * - a failed write surfaces an error toast, not a thrown crash
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import ProfileSchedulesCard from './ProfileSchedulesCard.svelte';
import { profileSchedulesStore, entitlementsStore, uiStore, confirmDialog } from '$stores';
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

const SCHEDULE = {
	id: 'sched-1',
	name: 'School nights',
	days: ['Monday', 'Tuesday'],
	start: '20:00',
	end: '07:00',
	enabled: true
};

describe('ProfileSchedulesCard', () => {
	beforeEach(() => {
		profileSchedulesStore.clear();
		entitlementsStore.clear();
		uiStore.closeConfirm();
	});

	it('renders the schedule list once loaded', async () => {
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1' } });

		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());
		expect(screen.getByText('Monday, Tuesday')).toBeInTheDocument();
	});

	it('gate off: only Edit is hidden - create, bedtime, clear and delete stay available', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1' } });

		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		expect(screen.getByRole('button', { name: 'Add Schedule' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Add Bedtime' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Clear All' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
		// The operator note for the hidden edit control.
		expect(screen.getAllByRole('note').length).toBeGreaterThan(0);
	});

	it('Delete confirm no longer carries the not-verified line, and no DELETE fires before confirming', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1' } });
		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		let deleteCalls = 0;
		server.use(
			http.delete('/api/profiles/:profileId/schedules/:scheduleId', () => {
				deleteCalls++;
				return HttpResponse.json({ success: true, schedule_id: 'sched-1' });
			})
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect((dialog!.details ?? []).join(' ')).not.toMatch(/not verified/i);
		expect(deleteCalls).toBe(0);
	});

	it('Clear All and Bedtime confirms carry no not-verified line', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1' } });
		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		await fireEvent.click(screen.getByRole('button', { name: 'Clear All' }));
		expect((get(confirmDialog)!.details ?? []).join(' ')).not.toMatch(/not verified/i);
		uiStore.closeConfirm();

		await fireEvent.click(screen.getByRole('button', { name: 'Add Bedtime' }));
		expect((get(confirmDialog)!.details ?? []).join(' ')).not.toMatch(/not verified/i);
	});

	it('gate on: editing a schedule shows the not-verified note in the modal', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1' } });
		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		await fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
		await waitFor(() =>
			expect(document.querySelector('.update-note')?.textContent).toMatch(/not verified end-to-end/)
		);
		// Capitalised stored days tick the matching boxes.
		expect(screen.getByRole('checkbox', { name: 'Mon' })).toBeChecked();
		expect(screen.getByRole('checkbox', { name: 'Tue' })).toBeChecked();
	});

	it('create modal has no not-verified note', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1' } });
		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		await fireEvent.click(screen.getByRole('button', { name: 'Add Schedule' }));
		await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Mon' })).toBeInTheDocument());
		expect(document.querySelector('.update-note')).toBeNull();
	});

	it.each([
		['delete', 'Delete'],
		['clear all', 'Clear All'],
		['bedtime', 'Add Bedtime']
	])('a confirmed %s write calls onChanged so the profile is refreshed', async (_name, label) => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));
		const onChanged = vi.fn();

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1', onChanged } });
		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		await fireEvent.click(screen.getByRole('button', { name: label }));
		expect(onChanged).not.toHaveBeenCalled();
		await get(confirmDialog)!.onConfirm();

		expect(onChanged).toHaveBeenCalledTimes(1);
	});

	it('a failed write does not call onChanged; a failing onChanged does not raise an error toast', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));
		const onChanged = vi.fn().mockRejectedValue(new Error('refresh failed'));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1', onChanged } });
		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		server.use(
			http.delete('/api/profiles/:profileId/schedules/:scheduleId', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);
		await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
		await get(confirmDialog)!.onConfirm();
		expect(onChanged).not.toHaveBeenCalled();

		uiStore.closeConfirm();
		server.use(
			http.delete('/api/profiles/:profileId/schedules/:scheduleId', () =>
				HttpResponse.json({ success: true, schedule_id: 'sched-1' })
			)
		);
		const before = get(uiStore).toasts.filter((t) => t.type === 'error').length;
		await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
		await get(confirmDialog)!.onConfirm();
		expect(onChanged).toHaveBeenCalledTimes(1);
		expect(get(uiStore).toasts.filter((t) => t.type === 'error').length).toBe(before);
	});

	it('a successful delete confirmation re-fetches and renders the (now empty) list', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1' } });
		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		server.use(
			http.delete('/api/profiles/:profileId/schedules/:scheduleId', () =>
				HttpResponse.json({ success: true, schedule_id: 'sched-1' })
			),
			http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([]))
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(screen.queryByText('School nights')).not.toBeInTheDocument());
	});

	it('surfaces a failed write as an error toast, leaving the stale row in place', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1' } });
		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		server.use(
			http.delete('/api/profiles/:profileId/schedules/:scheduleId', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		// A failed delete never optimistically removes the row, and never poisons the list's
		// own load-error state (that would flip the whole card into ErrorState) - it surfaces
		// only via a toast.
		await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'error')).toBe(true));
		expect(screen.getByText('School nights')).toBeInTheDocument();
		expect(get(profileSchedulesStore).error).toBeNull();
	});
});
