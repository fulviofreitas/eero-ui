/**
 * Tests for EeroPerformanceHistoryCard: History and System are two standard cards (no eyebrow
 * sub-headings), and CPU / Memory / Temperature appear only when the eero reports them.
 */
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import type { EeroDetail } from '$api/types';
import EeroPerformanceHistoryCard from './EeroPerformanceHistoryCard.svelte';

function makeEero(overrides: Partial<EeroDetail> = {}): EeroDetail {
	return {
		uptime: 3600,
		last_heartbeat: null,
		last_reboot: null,
		joined: null,
		cpu_usage: null,
		memory_usage: null,
		temperature: null,
		state: 'ONLINE',
		organization_name: 'Example ISP',
		auto_provisioned: true,
		retrograde_capable: false,
		...overrides
	} as EeroDetail;
}

describe('EeroPerformanceHistoryCard', () => {
	it('renders History and System as separate cards without eyebrow sub-headings', () => {
		const { container } = render(EeroPerformanceHistoryCard, { props: { eero: makeEero() } });
		expect(screen.getByRole('region', { name: 'History' })).toBeInTheDocument();
		expect(screen.getByRole('region', { name: 'System' })).toBeInTheDocument();
		expect(container.querySelector('.t-eyebrow')).toBeNull();
	});

	it('hides CPU, Memory and Temperature when the eero reports none of them', () => {
		render(EeroPerformanceHistoryCard, { props: { eero: makeEero() } });
		const system = screen.getByRole('region', { name: 'System' });
		expect(within(system).queryByText('CPU')).toBeNull();
		expect(within(system).queryByText('Memory')).toBeNull();
		expect(within(system).queryByText('Temperature')).toBeNull();
	});

	it('shows only the metrics that have values', () => {
		render(EeroPerformanceHistoryCard, {
			props: { eero: makeEero({ cpu_usage: 12.5, temperature: 50 }) }
		});
		const system = screen.getByRole('region', { name: 'System' });
		expect(within(system).getByText('CPU')).toBeInTheDocument();
		expect(within(system).getByText('12.5%')).toBeInTheDocument();
		expect(within(system).getByText('Temperature')).toBeInTheDocument();
		expect(within(system).queryByText('Memory')).toBeNull();
	});
});
