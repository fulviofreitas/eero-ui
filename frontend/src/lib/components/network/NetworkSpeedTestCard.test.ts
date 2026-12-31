/**
 * NetworkSpeedTestCard: the one speed-test card shared by the Dashboard and Diagnostics.
 * Rates go through formatMbpsValue (no ".0", whole numbers from 100 up) with a separate unit,
 * Run test is a small secondary button in the card header, and the history link only shows
 * when the caller passes `historyHref` (Diagnostics renders the history card itself).
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import NetworkSpeedTestCard from './NetworkSpeedTestCard.svelte';
import type { SpeedTestResult } from '$api/types';

const result: SpeedTestResult = {
	download_mbps: 5482,
	upload_mbps: 72.2,
	latency_ms: null,
	timestamp: '2026-09-25T10:00:00Z'
};

describe('NetworkSpeedTestCard', () => {
	it('prints rates with the shared formatter and a spaced unit', () => {
		render(NetworkSpeedTestCard, {
			props: { speedTest: result, loading: false, elapsedSeconds: 0, onRunTest: vi.fn() }
		});
		expect(screen.getByText('5482').textContent).toBe('5482 Mbps');
		expect(screen.getByText('72.2').textContent).toBe('72.2 Mbps');
		expect(screen.queryByText(/\.0\b/)).not.toBeInTheDocument();
	});

	it('says when it was last tested and leaves out an unknown latency', () => {
		render(NetworkSpeedTestCard, {
			props: { speedTest: result, loading: false, elapsedSeconds: 0, onRunTest: vi.fn() }
		});
		const line = screen.getByText(/^Last tested /);
		expect(line.textContent).not.toMatch(/latency/);
	});

	it('renders Run test as a small secondary button that keeps its label while running', () => {
		render(NetworkSpeedTestCard, {
			props: { speedTest: result, loading: true, elapsedSeconds: 12, onRunTest: vi.fn() }
		});
		const button = screen.getByRole('button', { name: /Run test/ });
		expect(button).toHaveClass('btn-secondary', 'btn-sm');
		expect(screen.getByRole('progressbar')).toHaveAttribute('value', '12');
		// The last result stays visible while a new run is in flight.
		expect(screen.getByText('5482')).toBeInTheDocument();
	});

	it('links to the history only when given a historyHref', () => {
		const { unmount } = render(NetworkSpeedTestCard, {
			props: { speedTest: result, loading: false, elapsedSeconds: 0, onRunTest: vi.fn() }
		});
		expect(screen.queryByRole('link', { name: /Speed test history/ })).not.toBeInTheDocument();
		unmount();

		render(NetworkSpeedTestCard, {
			props: {
				speedTest: result,
				loading: false,
				elapsedSeconds: 0,
				onRunTest: vi.fn(),
				historyHref: '/network/n1/diagnostics'
			}
		});
		expect(screen.getByRole('link', { name: /Speed test history/ })).toHaveAttribute(
			'href',
			'/network/n1/diagnostics'
		);
	});

	it('shows the empty state when there is no result', () => {
		render(NetworkSpeedTestCard, {
			props: { speedTest: null, loading: false, elapsedSeconds: 0, onRunTest: vi.fn() }
		});
		expect(screen.getByText('No speed test yet')).toBeInTheDocument();
	});
});
