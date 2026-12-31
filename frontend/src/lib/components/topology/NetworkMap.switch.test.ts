import { expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import { server } from '../../../../tests/mocks/server';
import { topologyStore } from '#lib/stores/topology.js';
import NetworkMap from './NetworkMap.svelte';

it('keeps managed switch ports and LLDP evidence in the redesigned details card', async () => {
	server.use(
		http.get('/api/switches', () =>
			HttpResponse.json([
				{
					id: 'office',
					name: 'Office switch',
					host: '192.168.4.102',
					status: 'online',
					kind: 'managed',
					model: 'Netgear',
					mac: null,
					observed_at: null,
					warnings: [],
					eero_ids: [],
					known_devices: [],
					ports: [
						{
							id: 1,
							name: 'g1',
							kind: 'physical',
							status: 'up',
							speed_mbps: 1000,
							macs: [],
							neighbors: [{ name: 'Uplink switch', port: 'g2', chassis_mac: null }]
						}
					]
				}
			])
		)
	);
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
	);
	render(NetworkMap);
	await waitFor(() => expect(get(topologyStore).switches).toHaveLength(1));
	topologyStore.selectNode('switch-office');
	expect(await screen.findByRole('table', { name: 'Switch ports' })).toBeVisible();
	expect(screen.getByRole('cell', { name: '1000 Mbps' })).toBeVisible();
	expect(screen.getByRole('cell', { name: 'LLDP: Uplink switch · port g2' })).toBeVisible();
	expect(screen.queryByRole('button', { name: 'Open device page' })).toBeNull();
	vi.unstubAllGlobals();
});
