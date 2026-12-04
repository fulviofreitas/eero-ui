/**
 * Initial framing of the topology map.
 *
 * Fitting every node of a large network (119 clients on 4 eeros) shrinks the map until no label
 * is readable. Past `LARGE_MAP_CLIENTS` client nodes the map opens framed on the gateway and
 * eeros instead, at no more than 100 % zoom; the clients sit in their groups under each eero,
 * and the Fit view control still frames everything.
 */

export const LARGE_MAP_CLIENTS = 40;

interface MapNode {
	id: string;
	type?: string;
}

export function clientNodeCount(nodes: MapNode[]): number {
	return nodes.filter((n) => n.type === 'device').length;
}

export function isLargeMap(nodes: MapNode[]): boolean {
	return clientNodeCount(nodes) > LARGE_MAP_CLIENTS;
}

/** Nodes the first fit frames: the eeros on a large map, every node (undefined) otherwise. */
export function initialFitNodes(nodes: MapNode[]): { id: string }[] | undefined {
	if (!isLargeMap(nodes)) return undefined;
	const eeros = nodes.filter((n) => n.type === 'gateway' || n.type === 'eero');
	return eeros.length > 0 ? eeros.map((n) => ({ id: n.id })) : undefined;
}
