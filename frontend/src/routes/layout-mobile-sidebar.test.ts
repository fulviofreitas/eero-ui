/**
 * Navigation drawer below 1024px (design system § Shell: "Hidden means inert").
 *
 * From 1024px the sidebar is persistent and there is no hamburger. Below 1024px the sidebar is an
 * overlay drawer: closed, it is `inert` (its links cannot be focused); open, the page behind it is
 * `inert`, focus moves to the first nav link, and Escape closes it and returns focus to the
 * hamburger.
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { server } from '../../tests/mocks/server';
import { authStore, networksStore } from '$stores';
import Layout from './+layout.svelte';

// jsdom has no `HTMLElement.inert`; browsers reflect the property to the attribute. Svelte sets
// the property, so mirror the browser behaviour here to assert on the attribute.
if (!('inert' in HTMLElement.prototype)) {
	Object.defineProperty(HTMLElement.prototype, 'inert', {
		configurable: true,
		get(this: HTMLElement) {
			return this.hasAttribute('inert');
		},
		set(this: HTMLElement, value: boolean) {
			this.toggleAttribute('inert', Boolean(value));
		}
	});
}

function setViewportWidth(width: number) {
	Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
}

async function renderAuthenticatedLayout() {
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

	await waitFor(() =>
		expect(screen.getByRole('complementary', { name: 'Primary', hidden: true })).toBeInTheDocument()
	);
}

const sidebar = () => screen.getByRole('complementary', { name: 'Primary', hidden: true });
const mainColumn = () => document.querySelector('.main') as HTMLElement;

describe('root layout - navigation drawer', () => {
	beforeEach(async () => {
		authStore.logout().catch(() => {});
		networksStore.clear();
		localStorage.clear();
		vi.clearAllMocks();
		setViewportWidth(390);
	});

	afterEach(() => {
		setViewportWidth(1024);
	});

	it('keeps the closed drawer inert and the page interactive', async () => {
		await renderAuthenticatedLayout();

		const toggle = screen.getByRole('button', { name: 'Open navigation' });
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		expect(toggle).toHaveAttribute('aria-controls', sidebar().id);
		expect(sidebar()).toHaveAttribute('inert');
		expect(mainColumn()).not.toHaveAttribute('inert');
	});

	it('opens on click, inerts the page behind it and moves focus to the first nav link', async () => {
		await renderAuthenticatedLayout();

		const toggle = screen.getByRole('button', { name: 'Open navigation' });
		await fireEvent.click(toggle);

		expect(toggle).toHaveAttribute('aria-expanded', 'true');
		expect(sidebar()).not.toHaveAttribute('inert');
		expect(mainColumn()).toHaveAttribute('inert');
		await waitFor(() => expect(screen.getByRole('link', { name: /dashboard/i })).toHaveFocus());
	});

	it('closes on Escape and returns focus to the hamburger', async () => {
		await renderAuthenticatedLayout();

		const toggle = screen.getByRole('button', { name: 'Open navigation' });
		await fireEvent.click(toggle);
		await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'true'));

		await fireEvent.keyDown(window, { key: 'Escape' });

		await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'false'));
		expect(sidebar()).toHaveAttribute('inert');
		expect(mainColumn()).not.toHaveAttribute('inert');
		await waitFor(() => expect(toggle).toHaveFocus());
	});

	it('closes from the close button inside the drawer', async () => {
		await renderAuthenticatedLayout();

		const toggle = screen.getByRole('button', { name: 'Open navigation' });
		await fireEvent.click(toggle);
		await fireEvent.click(screen.getByRole('button', { name: 'Close navigation' }));

		await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'false'));
		await waitFor(() => expect(toggle).toHaveFocus());
	});

	it('uses the drawer up to 1023px', async () => {
		setViewportWidth(1023);
		await renderAuthenticatedLayout();

		expect(screen.getByRole('button', { name: 'Open navigation' })).toBeInTheDocument();
		expect(sidebar()).toHaveAttribute('inert');
	});

	it('shows a persistent, never-inert sidebar and no hamburger from 1024px', async () => {
		setViewportWidth(1024);
		await renderAuthenticatedLayout();

		expect(screen.queryByRole('button', { name: 'Open navigation' })).toBeNull();
		expect(sidebar()).not.toHaveAttribute('inert');
		expect(mainColumn()).not.toHaveAttribute('inert');

		// Escape is a no-op for a persistent sidebar.
		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(sidebar()).not.toHaveAttribute('inert');
	});
});
