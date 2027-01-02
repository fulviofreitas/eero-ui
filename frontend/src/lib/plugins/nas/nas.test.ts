import { nasApi } from '#lib/plugins/nas/api.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import type { Writable } from 'svelte/store';
import { selectedNetwork } from '$stores';
import type { NASSnapshot } from '#lib/plugins/nas/types.js';
import StorageOverview from './StorageOverview.svelte';
import NASPage from './Page.svelte';
import { clearNASCache, NAS_REFRESH_MS } from '#lib/plugins/nas/cache.js';

vi.mock('$stores', async () => {
	const { writable } = await import('svelte/store');
	return { selectedNetwork: writable<{ id: string } | null>(null) };
});

const network = selectedNetwork as Writable<{ id: string } | null>;
const snapshot: NASSnapshot = {
	id: 'qnap',
	name: 'QNAP TVS-473e',
	host: '192.168.4.2',
	status: 'online',
	model: 'TVS-473e',
	observed_at: '2026-10-10T12:00:00Z',
	warnings: [],
	pools: [],
	raids: [],
	disks: [
		{
			id: '1',
			name: 'Disk 1',
			enclosure_id: 0,
			bay: 1,
			model: 'WD Red',
			status: 'Good',
			smart_status: 'Warning',
			health: 'warning',
			temperature_c: 37,
			capacity_bytes: 4_000_000_000_000,
			power_on_hours: 51448,
			power_on_days: 2143,
			ssd_life_remaining_percent: 98
		},
		{
			id: '2',
			name: 'Disk 2',
			enclosure_id: 0,
			bay: 2,
			model: null,
			status: 'Good',
			smart_status: null,
			health: 'unknown',
			temperature_c: null,
			capacity_bytes: null,
			power_on_days: null,
			power_on_hours: null,
			ssd_life_remaining_percent: null
		}
	],
	volumes: [
		{
			id: '1',
			name: 'Data',
			status: 'Ready',
			health: 'good',
			raid_level: null,
			capacity_bytes: 1000,
			used_bytes: 1000,
			free_bytes: 0,
			used_percent: 100
		}
	]
};

beforeEach(() => {
	clearNASCache();
	network.set({ id: 'network-123' });
});
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.useRealTimers();
	network.set(null);
});

describe('NAS status', () => {
	it('previews and remembers pool membership only for this NAS and network', async () => {
		const pool = { ...snapshot.volumes[0], name: 'Pool 7' };
		const nas = { ...snapshot, pools: [pool, { ...pool, id: '2', name: 'Pool 8' }] };
		const { rerender, unmount } = render(StorageOverview, { nas, networkId: 'home' });
		const group = (name: string) => within(screen.getByRole('region', { name }));
		expect(group('Unmapped').getByText('Data')).toBeInTheDocument();
		await fireEvent.click(screen.getByText('Edit layout'));
		for (const name of ['Disk 1', 'Data']) {
			await fireEvent.change(screen.getByRole('combobox', { name }), {
				target: { value: 'pool:Pool 7' }
			});
			expect(group('Pool 7').getByText(name)).toBeInTheDocument();
		}
		expect(group('Unmapped').getByText('Disk 2')).toBeInTheDocument();
		await fireEvent.click(screen.getByText('Save layout'));
		await rerender({ nas: snapshot, networkId: 'home' });
		expect(group('Unmapped').getByText('Data')).toBeInTheDocument();
		unmount();
		const other = render(StorageOverview, { nas, networkId: 'away' });
		expect(group('Unmapped').getByText('Data')).toBeInTheDocument();
		other.unmount();
		render(StorageOverview, { nas, networkId: 'home' });
		expect(group('Pool 7').getByText('Data')).toBeInTheDocument();
		expect(group('Pool 7').getByText('Disk 1')).toBeInTheDocument();
		localStorage.clear();
	});

	it('uses refreshed QTS pool IDs over saved choices and separates cache disks', async () => {
		const pool = { ...snapshot.volumes[0], name: 'Pool 7', pool_id: 7 };
		const nas = { ...snapshot, pools: [pool, { ...pool, id: '2', name: 'Pool 8', pool_id: 8 }] };
		const { rerender } = render(StorageOverview, { nas, networkId: 'home' });
		await fireEvent.click(screen.getByText('Edit layout'));
		await fireEvent.change(screen.getByRole('combobox', { name: 'Data' }), {
			target: { value: 'pool:Pool 8' }
		});
		await fireEvent.click(screen.getByText('Save layout'));
		const live = {
			...nas,
			volumes: [{ ...nas.volumes[0], pool_id: 7 }],
			disks: [
				{ ...nas.disks[0], storage_role: 'cache' as const },
				{ ...nas.disks[1], pool_id: 7 }
			]
		};
		await rerender({ nas: live, networkId: 'home' });
		const group = (name: string) => within(screen.getByRole('region', { name }));
		expect(group('Pool 7').getByText('Data')).toBeInTheDocument();
		expect(group('Pool 7').getByText('Disk 2')).toBeInTheDocument();
		expect(group('Cache').getByText('Disk 1')).toBeInTheDocument();
		expect(screen.queryByText('Edit layout')).not.toBeInTheDocument();
		await rerender({ nas: { ...live, volumes: nas.volumes }, networkId: 'home' });
		expect(group('Pool 8').getByText('Manual')).toBeInTheDocument();
		await fireEvent.click(screen.getByText('Edit layout'));
		expect(screen.getAllByRole('combobox')).toHaveLength(1);
		localStorage.clear();
	});

	it('shows warnings, unknown SMART and a completely full volume without inventing readings', async () => {
		const list = vi.spyOn(nasApi, 'list').mockResolvedValue([snapshot]);
		render(NASPage);
		await screen.findByRole('heading', { name: 'Disk 1' });
		expect(list).toHaveBeenCalledWith('network-123', false);
		expect(screen.getByText('1 Warning')).toBeInTheDocument();
		expect(screen.getByText('1 Unknown')).toBeInTheDocument();
		expect(screen.getByText('0 Healthy')).toBeInTheDocument();
		expect(screen.getByText('37 °C')).toBeInTheDocument();
		expect(screen.getByText('100.0% used')).toBeInTheDocument();
		expect(screen.getByLabelText('Data used capacity')).toHaveAttribute('value', '100');
		expect(screen.getByText('0 B')).toBeInTheDocument();
		expect(screen.getByText('5 years, 10 months, 18 days, 16 hours')).toBeInTheDocument();
		expect(screen.getByTitle('51,448 total hours')).toBeInTheDocument();
		expect(screen.getByText('98%')).toBeInTheDocument();
		expect(screen.getAllByText('Unavailable')).toHaveLength(2);
	});

	it('removes previous health when a refresh reports an unreachable NAS', async () => {
		vi.spyOn(nasApi, 'list')
			.mockResolvedValueOnce([snapshot])
			.mockResolvedValueOnce([
				{
					...snapshot,
					status: 'unreachable',
					observed_at: null,
					disks: [],
					volumes: [],
					warnings: ['Could not read NAS data.']
				}
			]);
		render(NASPage);
		await screen.findByRole('heading', { name: 'Disk 1' });
		await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		await screen.findByText('Unreachable');
		expect(screen.queryByRole('heading', { name: 'Disk 1' })).not.toBeInTheDocument();
		expect(screen.queryByText('100.0% used')).not.toBeInTheDocument();
		expect(screen.getByText('No current reading')).toBeInTheDocument();
	});

	it('keeps cached readings labelled stale and permits retry after an API error', async () => {
		vi.spyOn(nasApi, 'list')
			.mockResolvedValueOnce([snapshot])
			.mockRejectedValueOnce(new Error('NAS configuration unavailable.'))
			.mockResolvedValueOnce([snapshot]);
		render(NASPage);
		await screen.findByRole('heading', { name: 'Disk 1' });
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		await screen.findByRole('alert');
		expect(screen.getByRole('heading', { name: 'Disk 1' })).toBeInTheDocument();
		expect(screen.getByText('Cached reading — awaiting refresh')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		await screen.findByRole('heading', { name: 'Disk 1' });
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});

	it('discards a delayed response from the previously selected network', async () => {
		let resolveOld!: (value: NASSnapshot[]) => void;
		const oldRequest = new Promise<NASSnapshot[]>((resolve) => {
			resolveOld = resolve;
		});
		const list = vi.spyOn(nasApi, 'list').mockReturnValueOnce(oldRequest).mockResolvedValueOnce([]);
		render(NASPage);
		await waitFor(() => expect(list).toHaveBeenCalledWith('network-123', false));
		network.set({ id: 'network-456' });
		await screen.findByText('Connect your QNAP');
		resolveOld([snapshot]);
		await waitFor(() => expect(list).toHaveBeenCalledWith('network-456', false));
		expect(screen.queryByRole('heading', { name: 'Disk 1' })).not.toBeInTheDocument();
		expect(screen.getByText('network-456')).toBeInTheDocument();
	});

	it('shows cached data immediately when returning to the page during a delayed refresh', async () => {
		const list = vi.spyOn(nasApi, 'list').mockResolvedValueOnce([snapshot]);
		const view = render(NASPage);
		await screen.findByRole('heading', { name: 'Disk 1' });
		view.unmount();
		list.mockImplementation(() => new Promise(() => {}));
		render(NASPage);
		await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
		expect(screen.getByRole('heading', { name: 'Disk 1' })).toBeInTheDocument();
		expect(screen.getByText('Reading NAS status…')).toBeInTheDocument();
		network.set({ id: 'network-456' });
		await waitFor(() => expect(list).toHaveBeenCalledWith('network-456', false));
		expect(screen.queryByRole('heading', { name: 'Disk 1' })).not.toBeInTheDocument();
	});

	it('refreshes every five minutes and forces a new reading for manual refresh', async () => {
		vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
		const list = vi.spyOn(nasApi, 'list').mockResolvedValue([snapshot]);
		render(NASPage);
		await screen.findByRole('heading', { name: 'Disk 1' });
		await vi.advanceTimersByTimeAsync(NAS_REFRESH_MS - 1);
		expect(list).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
		await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
		expect(list).toHaveBeenLastCalledWith('network-123', true);
	});

	it('accepts zero days and zero remaining life as real readings', async () => {
		vi.spyOn(nasApi, 'list').mockResolvedValue([
			{
				...snapshot,
				disks: [
					{
						...snapshot.disks[0],
						power_on_days: 0,
						power_on_hours: 0,
						ssd_life_remaining_percent: 0
					}
				]
			}
		]);
		render(NASPage);
		await screen.findByText('0 hours');
		expect(screen.getByText('0%')).toBeInTheDocument();
	});

	it('keeps old day-only cached readings without inventing their remaining hours', async () => {
		vi.spyOn(nasApi, 'list').mockResolvedValue([
			{
				...snapshot,
				disks: [{ ...snapshot.disks[0], power_on_hours: undefined }]
			}
		]);
		render(NASPage);
		await screen.findByText('2,143 days (hours unavailable)');
	});

	it('saves a connection for the selected NAS and refreshes its readings', async () => {
		const list = vi.spyOn(nasApi, 'list').mockResolvedValue([snapshot]);
		const status = {
			enabled: true,
			username: 'monitor',
			password_set: true,
			port: 443,
			https: true,
			verify_tls: true
		};
		vi.spyOn(nasApi, 'getQTS').mockResolvedValue(status);
		const update = vi.spyOn(nasApi, 'updateQTS').mockResolvedValue(status);
		render(NASPage);
		await screen.findByRole('heading', { name: 'Disk 1' });
		await fireEvent.click(screen.getByRole('button', { name: 'QTS connection' }));
		await screen.findByDisplayValue('monitor');
		expect(list).toHaveBeenCalledTimes(1);
		await fireEvent.click(screen.getByRole('button', { name: 'Save connection' }));
		await waitFor(() => expect(list).toHaveBeenLastCalledWith('network-123', true));
		expect(update).toHaveBeenCalledWith(
			'qnap',
			'network-123',
			expect.objectContaining({ password: null })
		);
	});

	it('closes connection settings when the selected network changes', async () => {
		vi.spyOn(nasApi, 'list').mockResolvedValue([snapshot]);
		vi.spyOn(nasApi, 'getQTS').mockResolvedValue({
			enabled: false,
			username: '',
			password_set: false,
			port: 443,
			https: true,
			verify_tls: true
		});
		const update = vi.spyOn(nasApi, 'updateQTS');
		render(NASPage);
		await screen.findByRole('heading', { name: 'Disk 1' });
		await fireEvent.click(screen.getByRole('button', { name: 'QTS connection' }));
		await screen.findByLabelText('QTS password');
		network.set({ id: 'network-456' });
		await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
		expect(update).not.toHaveBeenCalled();
	});
});
