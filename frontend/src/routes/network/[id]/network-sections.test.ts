/**
 * Route tests for the network settings sections (`/network/:id` and `/network/:id/:section`).
 *
 * Coverage:
 * - `/network/:id` still renders Overview, with the section rail
 * - every section renders its own cards and marks its rail link as current
 * - an unknown section renders "Section not found" with a link back to Overview
 * - the DNS review dialog receives the pending `changes`
 * - settings-class rows carry their SafetyTags
 * - every section has its own rail icon
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { entitlementsStore, uiStore, networksStore, confirmDialog } from '$stores';
import { NETWORK_SECTIONS } from '#lib/components/network/sections/network-sections.js';

const routeState = vi.hoisted(() => ({
	params: { id: 'network-123' } as Record<string, string>
}));

vi.mock('$app/state', () => ({
	page: {
		get url() {
			const section = routeState.params.section;
			return new URL(`http://localhost/network/network-123${section ? `/${section}` : ''}`);
		},
		get params() {
			return routeState.params;
		},
		route: { id: '/network/[id]/[section]' },
		status: 200,
		error: null,
		data: {},
		form: null
	}
}));

async function renderRoute(section?: string) {
	routeState.params = section ? { id: 'network-123', section } : { id: 'network-123' };
	const Harness = (await import('../../../../tests/utils/RouteHarness.svelte')).default;
	const Layout = (await import('./+layout.svelte')).default;
	const Page = section
		? (await import('./[section]/+page.svelte')).default
		: (await import('./+page.svelte')).default;
	const result = render(Harness, { props: { Layout, Page } });
	await waitFor(
		() =>
			expect(screen.getByRole('heading', { level: 1, name: 'Home Network' })).toBeInTheDocument(),
		{ timeout: 15000 }
	);
	return result;
}

async function expectCards(titles: string[]) {
	for (const title of titles) {
		await waitFor(() => expect(screen.getByRole('heading', { name: title })).toBeInTheDocument(), {
			timeout: 10000
		});
	}
}

function currentRailLink(): HTMLElement {
	const nav = screen.getByRole('navigation', { name: 'Network settings sections' });
	const current = within(nav)
		.getAllByRole('link')
		.find((link) => link.getAttribute('aria-current') === 'page');
	expect(current).toBeDefined();
	return current!;
}

describe('network settings sections', () => {
	beforeEach(() => {
		entitlementsStore.clear();
		networksStore.clear();
		uiStore.closeConfirm();
	});

	it('/network/:id still renders Overview with the section rail', async () => {
		await renderRoute();
		await expectCards(['Overview', 'Hardware and features']);
		expect(currentRailLink()).toHaveTextContent('Overview');
		expect(screen.getByRole('combobox', { name: /section/i })).toBeInTheDocument();
	}, 30000);

	it.each([
		['overview', 'Overview', ['Overview', 'Hardware and features']],
		['wifi', 'Wi-Fi & security', ['Wi-Fi password', 'Wi-Fi security']],
		['internet', 'Internet & WAN', ['Internet settings', 'Secondary WAN access']],
		['lan', 'LAN & DHCP', ['DHCP & NAT', 'DHCP reservations', 'Port forwards']],
		['dns', 'DNS & filtering', ['DNS servers']],
		[
			'access',
			'Members & notifications',
			['Members', 'Pending invites', 'Notifications', 'Notification history']
		],
		['system', 'Updates & hardware', ['Firmware', 'Power-saving schedules']],
		['diagnostics', 'Diagnostics', ['Speed test', 'Speed test history', 'Network scan']],
		['roaming', 'Roaming', ['Roaming events']]
	])(
		'/network/:id/%s renders its cards',
		async (section, railLabel, titles) => {
			await renderRoute(section);
			await expectCards(titles);
			expect(currentRailLink()).toHaveTextContent(railLabel);
		},
		30000
	);

	it('an unknown section renders a not-found state with a link back to Overview', async () => {
		await renderRoute('bogus');
		expect(screen.getByText('Section not found')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Go to Overview' })).toHaveAttribute(
			'href',
			'/network/network-123'
		);
	}, 30000);

	it('the DNS Save opens a review dialog that receives the pending changes', async () => {
		await renderRoute('dns');
		await expectCards(['DNS servers']);

		await fireEvent.click(await screen.findByRole('radio', { name: /custom dns/i }));
		await fireEvent.input(screen.getByLabelText('IPv4 primary'), {
			target: { value: '9.9.9.9' }
		});
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.changes?.length).toBeGreaterThan(0);
		expect(dialog!.changes!.some((c) => c.next.includes('9.9.9.9'))).toBe(true);
	}, 30000);

	it('settings-class rows carry their SafetyTags', async () => {
		await renderRoute('internet');
		await expectCards(['Internet settings']);
		expect(screen.getAllByText(/restarts network/i).length).toBeGreaterThan(0);
		expect(screen.getAllByText(/not verified/i).length).toBeGreaterThan(0);
	}, 30000);

	it('gives every section its own rail icon', () => {
		const icons = NETWORK_SECTIONS.map((section) => section.icon);
		expect(new Set(icons).size).toBe(icons.length);
		// `router` draws like a padlock, so neither it nor `lock` marks a section.
		expect(icons).not.toContain('lock');
		expect(icons).not.toContain('router');
	});
});
