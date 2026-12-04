/**
 * SpeedTestCard - bug-fix follow-up (6.0.0): the card used to read only
 * `network.speed_test`, which the backend passed through un-normalised, so a
 * completed run and a reload both showed "No speed test data available".
 * The page now hands in the best available normalised result via `speedTest`,
 * and `network.speed_test` stays the fallback.
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import SpeedTestCard from './SpeedTestCard.svelte';
import type { NetworkDetail, SpeedTestResult } from '$api/types';

const baseNetwork = {
	id: 'network-123',
	url: '/networks/network-123',
	name: 'Home',
	status: 'connected',
	speed_test: null
} as unknown as NetworkDetail;

const result: SpeedTestResult = {
	download_mbps: 512.4,
	upload_mbps: 48.9,
	latency_ms: 12,
	timestamp: '2026-09-25T10:00:00Z'
};

describe('SpeedTestCard', () => {
	it('shows the empty state when no result is available anywhere', () => {
		render(SpeedTestCard, {
			props: { network: baseNetwork, speedTest: null, loading: false, onRunTest: vi.fn() }
		});
		expect(screen.getByText('No speed test yet')).toBeInTheDocument();
	});

	it('renders the result handed in via the speedTest prop', () => {
		render(SpeedTestCard, {
			props: { network: baseNetwork, speedTest: result, loading: false, onRunTest: vi.fn() }
		});
		expect(screen.getByText('512')).toBeInTheDocument();
		expect(screen.getByText('48.9')).toBeInTheDocument();
		expect(screen.getByText(/Last tested .* latency 12 ms/)).toBeInTheDocument();
		expect(screen.queryByText('No speed test yet')).not.toBeInTheDocument();
	});

	it('falls back to network.speed_test when no speedTest prop is given', () => {
		render(SpeedTestCard, {
			props: {
				network: { ...baseNetwork, speed_test: result } as unknown as NetworkDetail,
				loading: false,
				onRunTest: vi.fn()
			}
		});
		expect(screen.getByText('512')).toBeInTheDocument();
	});

	it('links to the speed test history on the network Diagnostics section', () => {
		render(SpeedTestCard, {
			props: { network: baseNetwork, speedTest: result, loading: false, onRunTest: vi.fn() }
		});
		expect(screen.getByRole('link', { name: /Speed test history/ })).toHaveAttribute(
			'href',
			'/network/network-123/diagnostics'
		);
	});

	it('uses the same presentation as the Diagnostics card: small secondary Run test, Mbps unit', () => {
		render(SpeedTestCard, {
			props: {
				network: baseNetwork,
				speedTest: { ...result, download_mbps: 5482.04, upload_mbps: 5359 },
				loading: false,
				onRunTest: vi.fn()
			}
		});
		const button = screen.getByRole('button', { name: 'Run test' });
		expect(button).toHaveClass('btn-secondary', 'btn-sm');
		expect(screen.getByText('5482').textContent).toBe('5482 Mbps');
		expect(screen.getByText('5359')).toBeInTheDocument();
	});

	it('runs a test from the card header', async () => {
		const onRunTest = vi.fn();
		render(SpeedTestCard, {
			props: { network: baseNetwork, speedTest: result, loading: false, onRunTest }
		});
		screen.getByRole('button', { name: 'Run test' }).click();
		expect(onRunTest).toHaveBeenCalledOnce();
	});

	it('shows the progress bar while a run is in flight', () => {
		render(SpeedTestCard, {
			props: {
				network: baseNetwork,
				speedTest: null,
				loading: true,
				elapsedSeconds: 30,
				onRunTest: vi.fn()
			}
		});
		expect(screen.getByRole('progressbar')).toHaveAttribute('value', '30');
		expect(screen.getByText(/Running · 30 s of up to 90 s/)).toBeInTheDocument();
	});
});
