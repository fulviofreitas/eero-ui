/**
 * Grouped sidebar navigation (design system § Shell): Monitor, Inventory, Configure, with
 * inventory counts, network-scoped links for the selected network and `aria-current="page"` on
 * the item the current URL belongs to. Breadcrumbs use entity names the shell already holds.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { server } from '../../tests/mocks/server';
import { page } from '$app/state';
import { authStore, networksStore, devicesStore } from '$stores';
import { shellInventory } from '$components/shell/inventory';
import Layout from './+layout.svelte';

function setPath(pathname: string) {
	(page as unknown as { url: URL }).url = new URL(`http://localhost${pathname}`);
}

async function renderAt(pathname: string) {
	setPath(pathname);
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
		http.get('/api/health', () => HttpResponse.json({ status: 'ok' }))
	);
	render(Layout);
	// Network-scoped links appear once the default fixture network is selected.
	const nav = await screen.findByRole('navigation', { name: 'Main' });
	await within(nav).findByRole('link', { name: /network settings/i });
	return nav;
}

describe('root layout - grouped navigation', () => {
	beforeEach(() => {
		authStore.logout().catch(() => {});
		networksStore.clear();
		devicesStore.clear();
		shellInventory.clear();
		localStorage.clear();
		vi.clearAllMocks();
		Object.defineProperty(window, 'innerWidth', {
			writable: true,
			configurable: true,
			value: 1440
		});
	});

	afterEach(() => setPath('/'));

	it('groups items under Monitor, Inventory and Configure with network-scoped links', async () => {
		const nav = await renderAt('/');

		const headings = within(nav)
			.getAllByRole('heading')
			.map((h) => h.textContent);
		expect(headings).toEqual(['Monitor', 'Inventory', 'Configure', 'Integrations']);

		const lists = nav.querySelectorAll('ul');
		const labels = (list: Element) =>
			within(list as HTMLElement)
				.getAllByRole('link')
				.map((a) => a.querySelector('span')?.textContent);
		expect(labels(lists[0])).toEqual(['Dashboard', 'Topology', 'Diagnostics', 'Roaming']);
		expect(labels(lists[1])).toEqual(['Devices', 'Eeros', 'Profiles']);
		expect(labels(lists[2])).toEqual(['Network settings', 'Account']);
		expect(within(nav).getByRole('link', { name: 'MQTT' })).toHaveAttribute('href', '/mqtt');
		for (const label of ['NAS', 'VPN', 'Virtualization']) {
			const link = await within(nav).findByRole('link', { name: label });
			expect(link).toHaveAttribute('href', `/${label.toLowerCase()}`);
		}

		expect(within(nav).getByRole('link', { name: /diagnostics/i })).toHaveAttribute(
			'href',
			'/network/network-123/diagnostics'
		);
		expect(within(nav).getByRole('link', { name: /roaming/i })).toHaveAttribute(
			'href',
			'/network/network-123/roaming'
		);
		expect(within(nav).getByRole('link', { name: /network settings/i })).toHaveAttribute(
			'href',
			'/network/network-123'
		);
		expect(within(nav).getByRole('link', { name: /dashboard/i })).toHaveAttribute(
			'aria-current',
			'page'
		);
	});

	it('shows inventory counts once the lists are known', async () => {
		const nav = await renderAt('/');

		// Default fixtures: 2 eeros, 2 profiles.
		await waitFor(() =>
			expect(within(nav).getByRole('link', { name: /eeros/i })).toHaveTextContent(/Eeros\s*2/)
		);
		expect(within(nav).getByRole('link', { name: /profiles/i })).toHaveTextContent(/Profiles\s*2/);

		// Devices count comes from the devices store, after it has loaded.
		expect(
			within(nav)
				.getByRole('link', { name: /devices/i })
				.querySelector('.nav-count')
		).toBeNull();
		await devicesStore.fetch();
		await waitFor(() =>
			expect(
				within(nav)
					.getByRole('link', { name: /devices/i })
					.querySelector('.nav-count')
			).not.toBeNull()
		);
	});

	it.each([
		['/network/network-123', /network settings/i],
		['/network/network-123/dns', /network settings/i],
		['/network/network-123/diagnostics', /diagnostics/i],
		['/network/network-123/roaming', /roaming/i],
		['/devices/dev-1', /devices/i],
		['/account', /account/i]
	])('marks the right item current at %s', async (path, current) => {
		const nav = await renderAt(path);

		const currentLinks = within(nav)
			.getAllByRole('link')
			.filter((a) => a.getAttribute('aria-current') === 'page');
		expect(currentLinks).toHaveLength(1);
		expect(currentLinks[0]).toHaveAccessibleName(current);
	});

	it('names the eero in the breadcrumbs from the shell inventory', async () => {
		await renderAt('/eeros/eero-1');

		const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
		expect(within(crumbs).getByRole('link', { name: 'Eeros' })).toHaveAttribute('href', '/eeros');
		await waitFor(() =>
			expect(within(crumbs).getByText('Living Room')).toHaveAttribute('aria-current', 'page')
		);
	});
});
