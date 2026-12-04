/**
 * Tests for PowerSavingSchedulesCard. NOT settings-class - own sub-resource, no documented reboot
 * behaviour.
 *
 * Coverage:
 * - the list renders once loaded
 * - write controls (Add Schedule; Edit and Delete in the row menu) are shown with the flag off
 * - Delete goes through ConfirmDialog (no not-verified line) before any
 *   DELETE fires
 * - a successful delete confirmation re-fetches the (now empty) list
 * - a failed write surfaces an error toast, not a thrown crash
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import PowerSavingSchedulesCard from './PowerSavingSchedulesCard.svelte';
import { powerSavingSchedulesStore, entitlementsStore, uiStore, confirmDialog } from '$stores';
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

async function chooseRowAction(name: RegExp) {
	await fireEvent.click(screen.getByRole('button', { name: 'Actions for Overnight' }));
	await fireEvent.click(screen.getByRole('menuitem', { name }));
}

const SCHEDULE = {
	id: 'schedule-1',
	name: 'Overnight',
	days: ['Monday', 'Tuesday'],
	start_time: '01:00',
	end_time: '06:00',
	enabled: true
};

describe('PowerSavingSchedulesCard', () => {
	beforeEach(() => {
		powerSavingSchedulesStore.clear();
		entitlementsStore.clear();
		uiStore.closeConfirm();
	});

	it('renders the schedule list once loaded', async () => {
		server.use(
			http.get('/api/networks/:networkId/power-saving/schedules', () =>
				HttpResponse.json({ schedules: [SCHEDULE] })
			)
		);

		render(PowerSavingSchedulesCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Overnight')).toBeInTheDocument());
		expect(screen.getByText('Monday, Tuesday')).toBeInTheDocument();
	});

	it('shows every write control with the experimental-writes flag off, with no note', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');
		server.use(
			http.get('/api/networks/:networkId/power-saving/schedules', () =>
				HttpResponse.json({ schedules: [SCHEDULE] })
			)
		);

		render(PowerSavingSchedulesCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Overnight')).toBeInTheDocument());

		expect(screen.getByRole('button', { name: 'Add schedule' })).toBeInTheDocument();
		// Edit and Delete sit in the row's kebab menu.
		await fireEvent.click(screen.getByRole('button', { name: 'Actions for Overnight' }));
		expect(screen.getByRole('menuitem', { name: /Edit/ })).toBeInTheDocument();
		expect(screen.getByRole('menuitem', { name: /Delete/ })).toBeInTheDocument();
		expect(screen.queryByRole('note')).not.toBeInTheDocument();
	});

	it('legacy lowercase days from the API are shown as capitalised full names', async () => {
		server.use(
			http.get('/api/networks/:networkId/power-saving/schedules', () =>
				HttpResponse.json({ schedules: [{ ...SCHEDULE, days: ['mon', 'tue'] }] })
			)
		);

		render(PowerSavingSchedulesCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Monday, Tuesday')).toBeInTheDocument());
	});

	it('Delete goes through a ConfirmDialog without a not-verified line before any DELETE fires', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');
		server.use(
			http.get('/api/networks/:networkId/power-saving/schedules', () =>
				HttpResponse.json({ schedules: [SCHEDULE] })
			)
		);

		render(PowerSavingSchedulesCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Overnight')).toBeInTheDocument());

		let deleteCalls = 0;
		server.use(
			http.delete('/api/networks/:networkId/power-saving/schedules/:scheduleId', () => {
				deleteCalls++;
				return HttpResponse.json({ success: true, schedule: null });
			})
		);

		await chooseRowAction(/Delete/);

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.danger).toBe(true);
		expect((dialog!.details ?? []).join(' ')).not.toMatch(/not verified/i);
		expect(deleteCalls).toBe(0);
	});

	it('a successful delete confirmation re-fetches and renders the (now empty) list', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		server.use(
			http.get('/api/networks/:networkId/power-saving/schedules', () =>
				HttpResponse.json({ schedules: [SCHEDULE] })
			)
		);

		render(PowerSavingSchedulesCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Overnight')).toBeInTheDocument());

		server.use(
			http.delete('/api/networks/:networkId/power-saving/schedules/:scheduleId', () =>
				HttpResponse.json({ success: true, schedule: null })
			),
			http.get('/api/networks/:networkId/power-saving/schedules', () =>
				HttpResponse.json({ schedules: [] })
			)
		);

		await chooseRowAction(/Delete/);
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(screen.queryByText('Overnight')).not.toBeInTheDocument());
	});

	it('surfaces a failed write as an error toast, leaving the stale row in place', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		server.use(
			http.get('/api/networks/:networkId/power-saving/schedules', () =>
				HttpResponse.json({ schedules: [SCHEDULE] })
			)
		);

		render(PowerSavingSchedulesCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Overnight')).toBeInTheDocument());

		server.use(
			http.delete('/api/networks/:networkId/power-saving/schedules/:scheduleId', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		await chooseRowAction(/Delete/);
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'error')).toBe(true));
		expect(screen.getByText('Overnight')).toBeInTheDocument();
		expect(get(powerSavingSchedulesStore).error).toBeNull();
	});
});
