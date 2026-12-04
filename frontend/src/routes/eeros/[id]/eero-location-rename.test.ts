/**
 * Tests for the eero detail page's location rename control
 * (phase-6.0-revamp.md § 7 WP7 follow-up (c): `PUT /eeros/{id}/location`).
 *
 * Coverage:
 * - gate-off hides the rename control
 * - the Rename button opens the shared RenameModal; Save hands off to the confirm
 * - gate-on: renaming goes through ConfirmDialog naming "not verified
 *   end-to-end" before any PUT fires
 * - a successful confirmation updates the page's own `eero.location`
 * - `changed: false` (no-op) surfaces as an info toast, not success
 * - a failed write surfaces an error toast
 *
 * `$app/state`'s `page` is mocked here to supply a route param, since the
 * shared stub in tests/mocks/app-state.ts always resolves `params` to `{}`.
 */

import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import { entitlementsStore, uiStore, confirmDialog } from '$stores';
import { server } from '../../../../tests/mocks/server';

vi.mock('$app/state', () => ({
	page: {
		url: new URL('http://localhost/eeros/eero-1'),
		params: { id: 'eero-1' },
		route: { id: '/eeros/[id]' },
		status: 200,
		error: null,
		data: {},
		form: null
	}
}));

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

// The page's module graph (charts, cards) is transformed once here, outside any timed
// test, so the first test does not pay the cold transform cost under load.
let Page: (typeof import('./+page.svelte'))['default'];
beforeAll(async () => {
	Page = (await import('./+page.svelte')).default;
}, 60000);

async function waitForEeroHeading() {
	await waitFor(
		() =>
			expect(screen.getByRole('heading', { level: 1, name: 'Living Room' })).toBeInTheDocument(),
		{ timeout: 15000 }
	);
}

async function renameTo(location: string) {
	await fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
	await fireEvent.input(screen.getByLabelText('Location'), { target: { value: location } });
	await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
}

describe('eero detail page - location rename', () => {
	beforeEach(() => {
		entitlementsStore.clear();
		uiStore.closeConfirm();
		for (const toast of get(uiStore).toasts) uiStore.removeToast(toast.id);
	});

	it('shows Rename disabled with a reason when the experimental-writes gate is off', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');

		render(Page);
		await waitForEeroHeading();

		const rename = screen.getByRole('button', { name: /Rename/ });
		expect(rename).toBeDisabled();
		expect(rename).toHaveAccessibleDescription(/Disabled by operator/);
	}, 20000);

	it('closes the rename dialog when the gate turns off, and keeps it closed on re-enable', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(Page);
		await waitForEeroHeading();

		await fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
		expect(screen.getByRole('dialog', { name: 'Rename Eero' })).toBeInTheDocument();

		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');
		await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		await waitFor(() => expect(screen.getByRole('button', { name: 'Rename' })).toBeEnabled());
		expect(screen.queryByRole('dialog')).toBeNull();
	}, 20000);

	it('leads the header actions with Rename and keeps Reboot in the Danger zone too', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(Page);
		const heading = await screen.findByRole('heading', { level: 1, name: 'Living Room' });
		const header = heading.closest('header')!;
		expect(within(header).getAllByRole('button')[0]).toHaveTextContent('Rename');

		const zone = screen.getByRole('region', { name: 'Danger zone' });
		await fireEvent.click(within(zone).getByRole('button', { name: /Reboot/ }));
		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.danger).toBe(true);
	}, 20000);

	it('gate-on: renaming goes through ConfirmDialog naming "not verified end-to-end"', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(Page);
		await waitForEeroHeading();

		let putCalls = 0;
		server.use(
			http.put('/api/eeros/:eeroId/location', () => {
				putCalls++;
				return HttpResponse.json({ success: true, changed: true, location: 'Kitchen' });
			})
		);

		await renameTo('Kitchen');

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.details).toContain(
			'This action is not verified end-to-end against the eero cloud.'
		);
		expect(putCalls).toBe(0);
	}, 20000);

	it('a successful confirmation updates the page and toasts success', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(Page);
		await waitForEeroHeading();

		server.use(
			http.put('/api/eeros/:eeroId/location', () =>
				HttpResponse.json({ success: true, changed: true, location: 'Kitchen' })
			)
		);

		await renameTo('Kitchen');
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(
			() => expect(screen.getByRole('heading', { level: 1, name: 'Kitchen' })).toBeInTheDocument(),
			{ timeout: 15000 }
		);
		expect(get(uiStore).toasts.some((t) => t.type === 'success')).toBe(true);
	}, 20000);

	it('changed:false surfaces as an info toast, not success', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(Page);
		await waitForEeroHeading();

		server.use(
			http.put('/api/eeros/:eeroId/location', () =>
				HttpResponse.json({ success: true, changed: false, location: 'Living Room' })
			)
		);

		await renameTo('Living Room');
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'info')).toBe(true), {
			timeout: 15000
		});
		expect(get(uiStore).toasts.some((t) => t.type === 'success')).toBe(false);
	}, 20000);

	it('surfaces a failed write as an error toast', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(Page);
		await waitForEeroHeading();

		server.use(
			http.put('/api/eeros/:eeroId/location', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		await renameTo('Kitchen');
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'error')).toBe(true), {
			timeout: 15000
		});
	}, 20000);
});
