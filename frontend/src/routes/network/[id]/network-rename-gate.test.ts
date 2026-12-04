/**
 * Tests for the network rename control's experimental-writes gate
 * (phase-6.0-revamp.md § 7 WP7 follow-up: the rename route
 * (`PUT /networks/{id}/name`) was retrofitted with `_NETWORK_NAME_GATE` by a
 * BACKEND-SME security-review pass, 2026-09-24 - this control now needs the
 * same `ExperimentalGate` every other unverified-write control gets).
 *
 * Coverage:
 * - gate-off hides the Rename button entirely
 * - gate-on shows it
 * - maintainer decision 3: the rename dialog shows the "Not verified" and "restarts every
 *   eero" notes inline, and Save performs the write directly (no second confirm dialog)
 * - a 403 `experimental_disabled` response (gate flipped off server-side
 *   after the client already believed it was on) surfaces as an error toast,
 *   not a thrown crash
 *
 * `$app/state`'s `page` is mocked here to supply a route param, since the
 * shared stub in tests/mocks/app-state.ts always resolves `params` to `{}`.
 * The full network detail page mounts a large card tree, so every wait below
 * uses a generous timeout rather than the 5s default.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import { entitlementsStore, uiStore, networksStore, confirmDialog } from '$stores';
import { server } from '../../../../tests/mocks/server';

vi.mock('$app/state', () => ({
	page: {
		url: new URL('http://localhost/network/network-123'),
		params: { id: 'network-123' },
		route: { id: '/network/[id]' },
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

async function importPage() {
	const Harness = (await import('./route-harness.svelte')).default;
	const Page = (await import('./+page.svelte')).default;
	return { Harness, Page };
}

async function waitForHeading() {
	await waitFor(
		() =>
			expect(screen.getByRole('heading', { level: 1, name: 'Home Network' })).toBeInTheDocument(),
		{ timeout: 15000 }
	);
}

describe('network detail page - rename gate', () => {
	beforeEach(() => {
		entitlementsStore.clear();
		networksStore.clear();
		uiStore.closeConfirm();
	});

	it('hides the Rename button when the experimental-writes gate is off', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');

		const { Harness, Page } = await importPage();
		render(Harness, { props: { Page } });
		await waitForHeading();

		expect(screen.queryByRole('button', { name: /rename/i })).not.toBeInTheDocument();
	}, 20000);

	it('shows the Rename button when the experimental-writes gate is on', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		const { Harness, Page } = await importPage();
		render(Harness, { props: { Page } });
		await waitForHeading();

		expect(screen.getByRole('button', { name: /rename/i })).toBeInTheDocument();
	}, 20000);

	it('shows the unverified and restart notes inside the rename dialog', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		const { Harness, Page } = await importPage();
		render(Harness, { props: { Page } });
		await waitForHeading();

		await fireEvent.click(screen.getByRole('button', { name: /rename/i }));
		const dialog = screen.getByRole('dialog', { name: 'Rename Network' });
		const notes = within(dialog).getAllByRole('note');
		expect(notes).toHaveLength(2);
		expect(notes[0]).toHaveTextContent('Not verified');
		expect(notes[0]).toHaveTextContent('check the name after the restart');
		expect(notes[1]).toHaveTextContent('Restarts network');
		expect(notes[1]).toHaveTextContent('Renaming restarts every eero');
		expect(notes[1]).toHaveTextContent('disconnected for a short time');
		expect(screen.getByLabelText('New name')).toHaveAccessibleDescription(
			/Not verified.*Restarts network/s
		);
	}, 20000);

	it('renames on Save without a second confirm, then shows the new name', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		let putCount = 0;
		server.use(
			http.put('/api/networks/:networkId/name', async ({ params, request }) => {
				putCount += 1;
				const body = (await request.json()) as { name: string };
				return HttpResponse.json({
					success: true,
					changed: true,
					network_id: params.networkId,
					name: body.name
				});
			})
		);

		const { Harness, Page } = await importPage();
		render(Harness, { props: { Page } });
		await waitForHeading();

		await fireEvent.click(screen.getByRole('button', { name: /rename/i }));
		await fireEvent.input(screen.getByLabelText('New name'), { target: { value: 'Cabin' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(get(confirmDialog)).toBeNull();
		await waitFor(
			() => expect(screen.getByRole('heading', { level: 1, name: 'Cabin' })).toBeInTheDocument(),
			{ timeout: 15000 }
		);
		expect(putCount).toBe(1);
		expect(get(uiStore).toasts.some((t) => t.type === 'success')).toBe(true);
	}, 20000);

	it('toasts a 403 experimental_disabled response rather than crashing', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');
		server.use(
			http.put('/api/networks/:networkId/name', () =>
				HttpResponse.json(
					{ detail: 'Experimental writes are disabled.', type: 'experimental_disabled' },
					{ status: 403 }
				)
			)
		);

		const { Harness, Page } = await importPage();
		render(Harness, { props: { Page } });
		await waitForHeading();

		await fireEvent.click(screen.getByRole('button', { name: /rename/i }));
		await fireEvent.input(screen.getByLabelText('New name'), { target: { value: 'New Name' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(get(confirmDialog)).toBeNull();
		await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'error')).toBe(true), {
			timeout: 15000
		});
	}, 20000);
});
