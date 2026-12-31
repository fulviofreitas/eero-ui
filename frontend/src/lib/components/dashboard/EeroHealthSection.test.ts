/**
 * EeroHealthSection - the eero table is fetched after the first render, so the dashboard's
 * first load does not carry the DataTable code. The rows must still appear once it loads,
 * gateway first and then by location.
 */

import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import EeroHealthSection from './EeroHealthSection.svelte';
import type { EeroSummary } from '$api/types';

const eeros = [
	{
		id: 'e2',
		location: 'Office',
		model: 'eero 6',
		is_gateway: false,
		status: 'green',
		connected_clients_count: 4,
		mesh_quality_bars: 4,
		wired: false
	},
	{
		id: 'e1',
		location: 'Living room',
		model: 'eero Pro 6E',
		is_gateway: true,
		status: 'green',
		connected_clients_count: 9,
		mesh_quality_bars: 5,
		wired: true
	}
] as unknown as EeroSummary[];

describe('EeroHealthSection', () => {
	it('renders one row per eero once the table has loaded, gateway first', async () => {
		render(EeroHealthSection, { props: { eeros } });
		const table = await screen.findByRole('table', {}, { timeout: 3000 });
		const links = within(table).getAllByRole('link');
		expect(links.map((l) => l.textContent?.trim())).toEqual(['Living room', 'Office']);
		expect(links[0].getAttribute('href')).toBe('/eeros/e1');
	});

	it('places the view switch only from four eeros, like DataTable', async () => {
		const { unmount } = render(EeroHealthSection, { props: { eeros } });
		await screen.findByRole('table', {}, { timeout: 3000 });
		expect(screen.queryByRole('group', { name: 'View for Eero health' })).not.toBeInTheDocument();
		unmount();

		const many = [0, 1, 2, 3].map((i) => ({
			...eeros[0],
			id: `e${i}`,
			location: `Room ${i}`
		})) as unknown as EeroSummary[];
		render(EeroHealthSection, { props: { eeros: many } });
		expect(screen.getByRole('group', { name: 'View for Eero health' })).toBeInTheDocument();
	});
});
