/**
 * Tests for DataUsageCard.
 *
 * Coverage:
 * - loads and renders totals on mount at the default range (7d)
 * - switching the range selector re-fetches totals/breakdown/devices
 * - a 402 renders the upsell notice, not an error
 * - a 5xx (after both GET retries) renders ErrorState with a working retry
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import DataUsageCard from './DataUsageCard.svelte';
import { dataUsageStore } from '$stores/dataUsage';
import { devicesStore } from '$stores';
import { server } from '../../../../tests/mocks/server';

function usageResponse(download: number, upload: number) {
	return {
		download_bytes: download,
		upload_bytes: upload,
		values: [{ time: '2026-01-01T00:00:00Z', download, upload }],
		raw: {}
	};
}

/** A total stat: the number and its separate unit element, read as one string ("1.0 GB"). */
function stat(text: string) {
	return screen.getByText(
		(_, el) =>
			!!el?.classList.contains('t-stat') && el.textContent?.replace(/\s+/g, ' ').trim() === text
	);
}

describe('DataUsageCard', () => {
	beforeEach(() => {
		dataUsageStore.clearAll();
		devicesStore.clear();
	});

	it('loads on mount at the default range (7d) and renders totals', async () => {
		let seenCadence: string | null = null;
		server.use(
			http.get('/api/networks/:networkId/data-usage', ({ request }) => {
				seenCadence = new URL(request.url).searchParams.get('cadence');
				return HttpResponse.json(usageResponse(1073741824, 104857600));
			})
		);

		render(DataUsageCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(seenCadence).toBe('daily'));
		await waitFor(() => expect(stat('1.0 GB')).toBeInTheDocument());
		expect(stat('100.0 MB')).toBeInTheDocument();
		// The unit is its own element in the dashboard stat style, not part of the number.
		expect(document.querySelector('.t-stat .t-stat-unit')).toHaveTextContent('GB');
	});

	it('re-fetches with the new range when the selector changes', async () => {
		const seenCadences: string[] = [];
		server.use(
			http.get('/api/networks/:networkId/data-usage', ({ request }) => {
				seenCadences.push(new URL(request.url).searchParams.get('cadence') ?? '');
				return HttpResponse.json(usageResponse(1000, 100));
			}),
			http.get('/api/networks/:networkId/data-usage/breakdown', () =>
				HttpResponse.json(usageResponse(0, 0))
			),
			http.get('/api/networks/:networkId/data-usage/devices', () =>
				HttpResponse.json(usageResponse(0, 0))
			)
		);

		render(DataUsageCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(seenCadences).toContain('daily'));

		await fireEvent.click(screen.getByRole('button', { name: '24h' }));

		await waitFor(() => expect(seenCadences).toContain('hourly'));
	});

	it('renders an upsell notice — not an error — on a 402', async () => {
		server.use(
			http.get('/api/networks/:networkId/data-usage', () =>
				HttpResponse.json({ detail: 'Premium required' }, { status: 402 })
			)
		);

		render(DataUsageCard, { props: { networkId: 'network-123' } });

		await waitFor(() =>
			expect(screen.getByText(/data usage requires eero plus or eero secure/i)).toBeInTheDocument()
		);
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});

	it('renders ErrorState with a working retry on a 5xx', async () => {
		server.use(
			http.get('/api/networks/:networkId/data-usage', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		render(DataUsageCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument(), { timeout: 5000 });

		server.use(
			http.get('/api/networks/:networkId/data-usage', () =>
				HttpResponse.json(usageResponse(500, 50))
			)
		);
		await fireEvent.click(screen.getByRole('button', { name: /retry/i }));

		await waitFor(() => expect(stat('500 B')).toBeInTheDocument());
	});

	it('names top devices like the device list, links them and drops the eyebrow', async () => {
		server.use(
			http.get('/api/devices', () =>
				HttpResponse.json([
					{
						id: 'dev-1',
						mac: 'aa:bb:cc:dd:ee:01',
						nickname: null,
						display_name: 'Apple',
						hostname: 'kitchen-ipad',
						manufacturer: 'Apple'
					}
				])
			),
			http.get('/api/networks/:networkId/data-usage/devices', () =>
				HttpResponse.json({
					download_bytes: null,
					upload_bytes: null,
					values: [
						{ mac: 'AA:BB:CC:DD:EE:01', display_name: 'Apple', download: 900, upload: 100 },
						{ mac: 'AA:BB:CC:DD:EE:09', manufacturer: 'Sonos', download: 10, upload: 1 }
					],
					raw: {}
				})
			)
		);
		await devicesStore.fetch();

		render(DataUsageCard, { props: { networkId: 'network-123' } });

		const link = await screen.findByRole('link', { name: 'kitchen-ipad' });
		expect(link).toHaveAttribute('href', '/devices/dev-1');
		expect(screen.getByRole('heading', { name: 'Top devices' })).toBeInTheDocument();
		// Unknown to the device list: the manufacturer is the name, with no link.
		expect(screen.getByText('Sonos')).toBeInTheDocument();
		expect(screen.queryByRole('link', { name: 'Sonos' })).not.toBeInTheDocument();
		expect(document.querySelector('.t-eyebrow')).toBeNull();
	});
});
