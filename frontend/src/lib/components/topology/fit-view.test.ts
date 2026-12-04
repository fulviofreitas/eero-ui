import { describe, it, expect } from 'vitest';
import { LARGE_MAP_CLIENTS, initialFitNodes, isLargeMap, clientNodeCount } from './fit-view';

function map(clients: number) {
	return [
		{ id: 'eero-gw', type: 'gateway' },
		{ id: 'eero-2', type: 'eero' },
		{ id: 'clients-gw-wireless', type: 'clientGroup' },
		...Array.from({ length: clients }, (_, i) => ({ id: `device-${i}`, type: 'device' }))
	];
}

describe('topology initial fit', () => {
	it('fits every node on a small network', () => {
		expect(isLargeMap(map(10))).toBe(false);
		expect(initialFitNodes(map(LARGE_MAP_CLIENTS))).toBeUndefined();
	});

	it('frames the gateway and eeros only on a large network', () => {
		const nodes = map(119);
		expect(clientNodeCount(nodes)).toBe(119);
		expect(isLargeMap(nodes)).toBe(true);
		expect(initialFitNodes(nodes)).toEqual([{ id: 'eero-gw' }, { id: 'eero-2' }]);
	});

	it('falls back to every node when a large map has no eero nodes', () => {
		const nodes = map(60).filter((n) => n.type === 'device');
		expect(initialFitNodes(nodes)).toBeUndefined();
	});
});
