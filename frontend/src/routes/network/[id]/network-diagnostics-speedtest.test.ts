/**
 * The Diagnostics section shows speed-test history exactly once.
 *
 * It used to render both `SpeedTestHistoryCard` (the eero cloud's own test history, chart and
 * table) and the VictoriaMetrics-backed `SpeedtestChart` ("Speedtest History") below it - two
 * cards with the same data under near-identical titles. The cloud history is the one kept; the
 * metrics chart stays on the dashboard only.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/svelte';
import { entitlementsStore, networksStore } from '$stores';

vi.mock('$app/state', () => ({
	page: {
		url: new URL('http://localhost/network/network-123/diagnostics'),
		params: { id: 'network-123', section: 'diagnostics' },
		route: { id: '/network/[id]/[section]' },
		status: 200,
		error: null,
		data: {},
		form: null
	}
}));

describe('network detail page - diagnostics speed test history', () => {
	beforeEach(() => {
		entitlementsStore.clear();
		networksStore.clear();
	});

	it('renders a single speed test history card', async () => {
		const Harness = (await import('../../../../tests/utils/RouteHarness.svelte')).default;
		const Layout = (await import('./+layout.svelte')).default;
		const Page = (await import('./[section]/+page.svelte')).default;
		render(Harness, { props: { Layout, Page } });

		await waitFor(
			() =>
				expect(screen.getByRole('heading', { level: 1, name: 'Home Network' })).toBeInTheDocument(),
			{ timeout: 15000 }
		);

		await waitFor(() => expect(screen.getByText('Speed test history')).toBeInTheDocument(), {
			timeout: 15000
		});
		expect(screen.queryAllByText(/speed ?test history/i)).toHaveLength(1);
	}, 20000);
});
