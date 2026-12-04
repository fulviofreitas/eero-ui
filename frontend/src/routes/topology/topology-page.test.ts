/**
 * Topology page: Refresh sits in the page header (like every other page), not in the map's
 * toolbar, and reloads the topology.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/svelte';
import { topologyStore } from '#lib/stores/topology.js';
import Page from './+page.svelte';

describe('topology page', () => {
	it('puts Refresh in the page header and reloads the map with it', async () => {
		const load = vi.spyOn(topologyStore, 'loadTopology').mockResolvedValue();
		render(Page);

		const header = screen.getByRole('heading', { level: 1, name: 'Topology' }).closest('header')!;
		const refresh = within(header).getByRole('button', { name: 'Refresh' });
		expect(refresh).toHaveClass('btn-secondary');

		// The map loads once on mount; the header button loads again.
		const before = load.mock.calls.length;
		await fireEvent.click(refresh);
		expect(load).toHaveBeenCalledTimes(before + 1);
		// The map's toolbar keeps the view options only.
		const toolbar = screen.getByRole('region', { name: 'Network map' }).querySelector('.toolbar');
		expect(toolbar).not.toBeNull();
		expect(within(toolbar as HTMLElement).queryByRole('button', { name: 'Refresh' })).toBeNull();
		load.mockRestore();
	});
});
