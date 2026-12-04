/**
 * Tests for the profiles list view after the DataTable migration.
 *
 * MSW's default fixture (tests/mocks/handlers.ts) returns profiles in API order "Kids", "Guests"
 * - deliberately non-alphabetical, so a passing default-sort assertion proves DataTable (not the
 * fixture) is doing the sorting, per lessons-learned.md's alphabetical-by-name house rule.
 *
 * The profiles table is row-clickable (`onRowClick`, navigates to the profile detail page),
 * which gives every body `<tr>` an explicit `role="button"` for keyboard accessibility - that
 * intentionally overrides its implicit `row` role, so body rows must be read via
 * `querySelector` rather than `getAllByRole('row')` (which would only ever find the header row).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { server } from '../../../tests/mocks/server';
import Page from './+page.svelte';

function bodyRowFirstCellText() {
	return Array.from(screen.getByRole('table').querySelectorAll('tbody tr')).map((row) =>
		row.querySelector('td a')?.textContent?.trim()
	);
}

async function renderListView() {
	render(Page);
	await waitFor(() => expect(screen.getByText('Kids')).toBeInTheDocument());
	await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument());
}

describe('profiles page - list view', () => {
	beforeEach(() => {
		server.resetHandlers();
	});

	it('pauses a profile from its row optimistically, without a confirm', async () => {
		let paused = 0;
		server.use(
			http.post('/api/profiles/:profileId/pause', () => {
				paused++;
				return HttpResponse.json({
					success: true,
					profile_id: 'p',
					action: 'pause',
					message: null
				});
			})
		);
		await renderListView();

		const pause = screen.getByRole('button', { name: /Pause internet for Kids/ });
		await fireEvent.click(pause);
		await waitFor(() => expect(paused).toBe(1));
		expect(screen.getByRole('button', { name: /Resume internet for Kids/ })).toBeInTheDocument();
	});

	// The DataTable's own view switch is the only view control, the same as on Eeros.
	it('renders the table directly, with no page-level Grid / List toggle', async () => {
		await renderListView();
		expect(screen.queryByRole('group', { name: 'Layout' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Grid' })).toBeNull();
		expect(screen.getByRole('button', { name: /Pause internet for Kids/ })).toHaveClass(
			'btn-secondary',
			'btn-sm'
		);
	});

	it('counts unique devices per profile, not raw list entries', async () => {
		const dev = (id: string, mac: string, connected: boolean) => ({
			id,
			url: `/2.2/networks/n/devices/${id}`,
			mac,
			ip: null,
			nickname: null,
			hostname: null,
			display_name: id,
			manufacturer: null,
			connected,
			wireless: true,
			paused: false
		});
		server.use(
			http.get('/api/profiles', () =>
				HttpResponse.json([
					{
						id: 'profile-9',
						url: '/profiles/profile-9',
						name: 'Household',
						paused: false,
						// The raw list holds the phone three times (two of them historical entries).
						device_count: 4,
						device_ids: ['phone', 'phone-old', 'phone-older', 'tv'],
						devices: [
							dev('phone', 'AA:00:00:00:00:01', true),
							dev('phone-old', 'aa:00:00:00:00:01', false),
							dev('phone-older', 'AA:00:00:00:00:01', false),
							dev('tv', 'AA:00:00:00:00:02', false)
						]
					}
				])
			)
		);
		render(Page);
		await waitFor(() => expect(screen.getByText('Household')).toBeInTheDocument());

		const row = screen.getByRole('table').querySelector('tbody tr')!;
		expect(row.querySelector('td[data-col="devices"]')?.textContent?.trim()).toBe('2');
		expect(row.querySelector('td[data-col="online"]')?.textContent?.trim()).toBe('1');
	});

	it('defaults to sorting by name ascending', async () => {
		await renderListView();

		const nameHeader = screen.getByRole('columnheader', { name: /^Profile/ });
		expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
		// API order is Kids, Guests - ascending-by-name flips it to Guests, Kids.
		expect(bodyRowFirstCellText()).toEqual(['Guests', 'Kids']);
	});

	it('cycles aria-sort on the Devices header via keyboard activation', async () => {
		await renderListView();

		const devicesHeader = () => screen.getByRole('columnheader', { name: /^Devices/ });
		const sortButton = () => within(devicesHeader()).getByRole('button');

		expect(devicesHeader()).toHaveAttribute('aria-sort', 'none');

		await fireEvent.click(sortButton());
		expect(devicesHeader()).toHaveAttribute('aria-sort', 'ascending');
		// Guests has 0 devices, Kids has 3 - ascending puts Guests first.
		expect(bodyRowFirstCellText()).toEqual(['Guests', 'Kids']);

		await fireEvent.click(sortButton());
		expect(devicesHeader()).toHaveAttribute('aria-sort', 'descending');
		expect(bodyRowFirstCellText()).toEqual(['Kids', 'Guests']);
	});

	it('shows an empty state when there are no profiles', async () => {
		server.use(http.get('/api/profiles', () => HttpResponse.json([])));
		render(Page);

		await waitFor(() => expect(screen.getByText('No profiles found.')).toBeInTheDocument());
	});
});
