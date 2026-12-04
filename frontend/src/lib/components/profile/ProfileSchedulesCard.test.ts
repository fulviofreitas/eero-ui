/**
 * Tests for ProfileSchedulesCard.
 *
 * Coverage:
 * - the list renders once loaded
 * - every write (including Edit) is available with the flag off, with no
 *   not-verified line anywhere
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

	it('gate off: Edit, create, bedtime, clear and delete are all available, with no note', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1' } });

		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		expect(screen.getByRole('button', { name: 'Add schedule' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Add bedtime' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Clear all' })).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Actions for School nights' }));
		expect(screen.getByRole('menuitem', { name: /Delete/ })).toBeInTheDocument();
		expect(screen.getByRole('menuitem', { name: /Edit/ })).toBeInTheDocument();
		expect(screen.queryByRole('note')).not.toBeInTheDocument();
		expect(screen.queryByText(/not verified/i)).not.toBeInTheDocument();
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

		await fireEvent.click(screen.getByRole('button', { name: /^Actions for / }));
		await fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }));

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

		await fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
		expect((get(confirmDialog)!.details ?? []).join(' ')).not.toMatch(/not verified/i);
		uiStore.closeConfirm();

		await fireEvent.click(screen.getByRole('button', { name: 'Add bedtime' }));
		expect((get(confirmDialog)!.details ?? []).join(' ')).not.toMatch(/not verified/i);
	});

	it('editing a schedule shows no not-verified note, even with the flag off', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1' } });
		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		await fireEvent.click(screen.getByRole('button', { name: /^Actions for / }));
		await fireEvent.click(screen.getByRole('menuitem', { name: /Edit/ }));
		await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Mon' })).toBeChecked());
		expect(screen.getByRole('checkbox', { name: 'Tue' })).toBeChecked();
		expect(document.querySelector('.update-note')).toBeNull();
		expect(screen.queryByText(/not verified/i)).not.toBeInTheDocument();
	});

	it('create modal has no not-verified note', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1' } });
		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		await fireEvent.click(screen.getByRole('button', { name: 'Add schedule' }));
		await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Mon' })).toBeInTheDocument());
		expect(document.querySelector('.update-note')).toBeNull();
	});

	it.each([
		['delete', 'Delete'],
		['clear all', 'Clear all'],
		['bedtime', 'Add bedtime']
	])('a confirmed %s write calls onChanged so the profile is refreshed', async (_name, label) => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');
		server.use(http.get('/api/profiles/:profileId/schedules', () => HttpResponse.json([SCHEDULE])));
		const onChanged = vi.fn();

		render(ProfileSchedulesCard, { props: { profileId: 'profile-1', onChanged } });
		await waitFor(() => expect(screen.getByText('School nights')).toBeInTheDocument());

		if (label === 'Delete') {
			await fireEvent.click(screen.getByRole('button', { name: /^Actions for / }));
			await fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }));
		} else {
			await fireEvent.click(screen.getByRole('button', { name: label }));
		}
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
		await fireEvent.click(screen.getByRole('button', { name: /^Actions for / }));
		await fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }));
		await get(confirmDialog)!.onConfirm();
		expect(onChanged).not.toHaveBeenCalled();

		uiStore.closeConfirm();
		server.use(
			http.delete('/api/profiles/:profileId/schedules/:scheduleId', () =>
				HttpResponse.json({ success: true, schedule_id: 'sched-1' })
			)
		);
		const before = get(uiStore).toasts.filter((t) => t.type === 'error').length;
		await fireEvent.click(screen.getByRole('button', { name: /^Actions for / }));
		await fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }));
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

		await fireEvent.click(screen.getByRole('button', { name: /^Actions for / }));
		await fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }));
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

		await fireEvent.click(screen.getByRole('button', { name: /^Actions for / }));
		await fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }));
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
