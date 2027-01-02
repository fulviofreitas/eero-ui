/**
 * Hierarchy layout must not stack nodes on top of each other.
 *
 * Regression: leaf eeros were spaced a fixed 280px apart while each one's device grid is up to
 * four 140px columns wide, and the gateway's own clients were drawn 180px below the gateway -
 * i.e. on the leaf-eero row - so eeros disappeared behind devices.
 */

import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { get } from 'svelte/store';
import { api } from '$api/client';
import type { DeviceSummary, EeroSummary } from '$api/types';
import {
	transformToTopology,
	topologyStore,
	layoutOptionsStore,
	filteredTopology,
	selectedNode,
	CLIENT_HEIGHT,
	type LayoutType,
	type NodeDetailLevel
} from './topology';

const NODE_W = 130;
const NODE_H = 60;

beforeEach(() => {
	vi.spyOn(api.discovery, 'get').mockResolvedValue({
		status: 'disabled',
		subnet: null,
		interval_seconds: 3600,
		last_scan: null,
		next_scan: null,
		warning: null,
		devices: []
	});
});

function eero(id: string, location: string, isGateway = false): EeroSummary {
	return {
		id,
		location,
		model: 'eero Pro 6',
		is_gateway: isGateway,
		status: 'green',
		mesh_quality_bars: 5,
		connected_clients_count: 0,
		wired: isGateway,
		ip_address: null,
		firmware_version: null
	} as unknown as EeroSummary;
}

let nextMac = 0;

function device(n: number, eeroLocation: string): DeviceSummary {
	const mac = (nextMac++).toString(16).padStart(4, '0');
	return {
		id: `dev-${eeroLocation}-${n}`,
		mac: `02:00:00:00:${mac.slice(0, 2)}:${mac.slice(2)}`,
		display_name: `Device ${n}`,
		connected: true,
		connected_to_eero: eeroLocation,
		wireless: true
	} as unknown as DeviceSummary;
}

describe('transformToTopology - hierarchy layout', () => {
	it('places every node without overlap, gateway clients below the eero row', () => {
		nextMac = 0;
		const eeros = [
			eero('1', 'Living Room', true),
			eero('2', 'Office'),
			eero('3', 'Upstairs Hall'),
			eero('4', 'Garage')
		];
		const devices = [
			...Array.from({ length: 6 }, (_, i) => device(i, 'Living Room')),
			...Array.from({ length: 7 }, (_, i) => device(i, 'Office')),
			...Array.from({ length: 4 }, (_, i) => device(i, 'Upstairs Hall')),
			device(0, 'Garage')
		];

		const { nodes } = transformToTopology(eeros, devices, 'hierarchy');
		const byId = new Map(nodes.map((n) => [n.id, n]));
		const absolute = nodes
			.filter((n) => n.type !== 'clientGroup')
			.map((n) => {
				const parent = n.parentId ? byId.get(n.parentId) : undefined;
				return {
					id: n.id,
					x: n.position.x + (parent?.position.x ?? 0),
					y: n.position.y + (parent?.position.y ?? 0)
				};
			});

		expect(nodes.filter((n) => n.type === 'device')).toHaveLength(devices.length);

		for (let i = 0; i < absolute.length; i++) {
			for (let j = i + 1; j < absolute.length; j++) {
				const a = absolute[i];
				const b = absolute[j];
				const overlap = Math.abs(a.x - b.x) < NODE_W && Math.abs(a.y - b.y) < NODE_H;
				expect(overlap, `${a.id} overlaps ${b.id}`).toBe(false);
			}
		}

		const eeroRowY = byId.get('eero-2')!.position.y;
		const gatewayNode = byId.get('eero-1')!;
		const gatewayDevices = nodes.filter(
			(n) => n.parentId === gatewayNode.id && n.type === 'device'
		);
		expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
		expect(gatewayDevices).toHaveLength(6);
		for (const d of gatewayDevices) {
			expect(d.position.y + gatewayNode.position.y).toBeGreaterThan(eeroRowY + NODE_H);
		}
	});

	it('keeps clients with an ambiguous eero model visible without guessing their parent', () => {
		nextMac = 0;
		// Leaf listed before the gateway, devices matched by the shared model name only.
		const eeros = [
			{ ...eero('2', 'Office'), model: 'eero 7' },
			{ ...eero('1', 'Living Room', true), model: 'eero 7' },
			eero('3', 'Garage'),
			eero('4', 'Attic')
		] as EeroSummary[];
		const devices = [
			...Array.from({ length: 3 }, (_, i) => device(i, 'eero 7')),
			...Array.from({ length: 3 }, (_, i) => device(i, 'Garage'))
		];

		const { nodes } = transformToTopology(eeros, devices, 'hierarchy');
		const byId = new Map(nodes.map((n) => [n.id, n]));
		expect(nodes.filter((n) => n.type === 'device' && !n.parentId)).toHaveLength(3);
		expect(nodes.filter((n) => n.type === 'device')).toHaveLength(devices.length);
		const absolute = nodes
			.filter((n) => n.type !== 'clientGroup')
			.map((n) => {
				const parent = n.parentId ? byId.get(n.parentId) : undefined;
				return {
					id: n.id,
					x: n.position.x + (parent?.position.x ?? 0),
					y: n.position.y + (parent?.position.y ?? 0)
				};
			});
		for (let i = 0; i < absolute.length; i++) {
			for (let j = i + 1; j < absolute.length; j++) {
				const [a, b] = [absolute[i], absolute[j]];
				const overlap = Math.abs(a.x - b.x) < NODE_W && Math.abs(a.y - b.y) < NODE_H;
				expect(overlap, `${a.id} overlaps ${b.id}`).toBe(false);
			}
		}
	});
});

describe('client groups', () => {
	const layouts: LayoutType[] = ['hierarchy', 'horizontal', 'radial', 'force'];
	const details: NodeDetailLevel[] = ['minimal', 'standard', 'detailed'];
	it.each([
		[2, 1, 2],
		[7, 2, 4],
		[36, 5, 8]
	])('wraps %i standard clients into %i columns and %i rows', (count, columns, rows) => {
		const devices = Array.from({ length: count }, (_, i) => device(i, 'Office'));
		const { nodes, edges } = transformToTopology(
			[eero('1', 'Office', true)],
			devices,
			'hierarchy',
			'standard'
		);
		const clients = nodes.filter((node) => node.type === 'device');
		expect(new Set(clients.map((n) => n.position.x)).size).toBe(columns);
		expect(new Set(clients.map((n) => n.position.y)).size).toBe(rows);
		expect(edges.filter((e) => e.data?.previousColumnOffset)).toHaveLength(columns - 1);
		expect(edges.filter((e) => e.data?.previousRowOffset)).toHaveLength(count - columns);
	});

	for (const layout of layouts) {
		for (const detail of details) {
			it(`keeps mixed clients inside separate, non-overlapping groups in ${layout}/${detail}`, () => {
				const eeros = [eero('1', 'Living Room', true), eero('2', 'Office'), eero('3', 'Hall')];
				const devices = eeros.flatMap((e, eeroIndex) =>
					Array.from({ length: eeroIndex * 4 + 7 }, (_, i) => ({
						...device(i, e.location!),
						wireless: i % 3 !== 0,
						connected: i % 4 !== 0
					}))
				);
				const graph = transformToTopology(eeros, devices, layout, detail);
				const byId = new Map(graph.nodes.map((n) => [n.id, n]));
				const groups = graph.nodes.filter((n) => n.type === 'clientGroup');
				expect(groups).toHaveLength(6);
				const boxes = graph.nodes
					.filter((n) => n.type !== 'device')
					.map((n) => {
						const parent = n.parentId ? byId.get(n.parentId) : undefined;
						return {
							id: n.id,
							x: n.position.x + (parent?.position.x ?? 0),
							y: n.position.y + (parent?.position.y ?? 0),
							w: n.width ?? 180,
							h: n.height ?? (detail === 'minimal' ? 80 : 150)
						};
					});
				for (let i = 0; i < boxes.length; i++) {
					for (const b of boxes.slice(i + 1)) {
						const a = boxes[i];
						expect(
							a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
							`${a.id} overlaps ${b.id}`
						).toBe(false);
					}
				}
				for (const group of groups) {
					const clients = graph.nodes.filter(
						(n) =>
							n.type === 'device' &&
							n.parentId === group.parentId &&
							n.data.connectionType === group.data.connectionType
					);
					expect(group.data.deviceCount).toBe(clients.length);
					for (const client of clients) {
						expect(client.position.x).toBeGreaterThan(group.position.x);
						expect(client.position.x + 160).toBeLessThanOrEqual(group.position.x + group.width!);
						expect(client.position.y + CLIENT_HEIGHT[detail]).toBeLessThanOrEqual(
							group.position.y + group.height!
						);
						const edge = graph.edges.find((edge) => edge.target === client.id)!;
						expect(edge.source).toBe(client.parentId);
					}
					for (const [i, client] of clients.entries()) {
						for (const other of clients.slice(i + 1)) {
							expect(
								Math.abs(client.position.x - other.position.x) >= 160 ||
									Math.abs(client.position.y - other.position.y) >= CLIENT_HEIGHT[detail]
							).toBe(true);
						}
					}
				}
				expect(
					transformToTopology([...eeros].reverse(), [...devices].reverse(), layout, detail)
				).toEqual(graph);
			});
		}
	}

	it('matches exact IDs and locations before a shared model, and keeps unknown clients visible', () => {
		const eeros = [eero('1', 'Living Room', true), eero('2', 'Office')];
		const clients = [device(0, '2'), device(1, ' OFFICE '), device(2, 'missing'), device(3, '')];
		const { nodes, edges } = transformToTopology(eeros, clients);
		const deviceNodes = nodes.filter((n) => n.type === 'device');
		expect(deviceNodes).toHaveLength(4);
		expect(deviceNodes.filter((n) => n.parentId === 'eero-2')).toHaveLength(2);
		expect(deviceNodes.filter((n) => !n.parentId)).toHaveLength(2);
		expect(edges.filter((e) => e.data?.type === 'client')).toHaveLength(2);
	});

	afterEach(() => {
		topologyStore.clear();
		layoutOptionsStore.set({
			showDevices: true,
			showOfflineDevices: false,
			layoutType: 'hierarchy',
			detailLevel: 'minimal'
		});
		vi.restoreAllMocks();
	});

	it('reflows and recounts after filtering without another API request, and hides filtered selection', async () => {
		const eeros = [eero('1', 'Living Room', true)];
		const clients = [
			device(0, 'Living Room'),
			{ ...device(1, 'Living Room'), connected: false, wireless: false }
		];
		const loadEeros = vi.spyOn(api.eeros, 'list').mockResolvedValue(eeros);
		const loadDevices = vi.spyOn(api.devices, 'list').mockResolvedValue(clients);
		vi.spyOn(api.switches, 'list').mockResolvedValue([]);
		await topologyStore.loadTopology();
		expect(get(filteredTopology).nodes.filter((n) => n.type === 'clientGroup')).toHaveLength(1);
		layoutOptionsStore.update((s) => ({ ...s, showOfflineDevices: true }));
		expect(get(filteredTopology).nodes.filter((n) => n.type === 'clientGroup')).toHaveLength(2);
		topologyStore.selectNode(`device-${clients[1].mac}`);
		expect(get(selectedNode)?.data.eeroLabel).toBe('Living Room');
		layoutOptionsStore.update((s) => ({ ...s, showOfflineDevices: false }));
		expect(get(selectedNode)).toBeNull();
		layoutOptionsStore.update((s) => ({ ...s, showDevices: false }));
		expect(get(filteredTopology).nodes).toHaveLength(1);
		expect(get(filteredTopology).edges).toHaveLength(0);
		expect(loadEeros).toHaveBeenCalledTimes(1);
		expect(loadDevices).toHaveBeenCalledTimes(1);
	});

	it('keeps the eero topology available when optional switch data fails', async () => {
		vi.spyOn(api.eeros, 'list').mockResolvedValue([eero('1', 'Living Room', true)]);
		vi.spyOn(api.devices, 'list').mockResolvedValue([device(0, 'Living Room')]);
		vi.spyOn(api.switches, 'list').mockRejectedValue(new Error('Switch unavailable'));
		const details = vi.spyOn(api.eeros, 'get');
		await topologyStore.loadTopology();
		expect(get(topologyStore).error).toBeNull();
		expect(get(topologyStore).switchWarning).toContain('Switch data is unavailable');
		expect(get(filteredTopology).nodes.filter((n) => n.type === 'device')).toHaveLength(1);
		expect(details).not.toHaveBeenCalled();
	});
});

describe('transformToTopology - mesh links', () => {
	const LAYOUTS: LayoutType[] = ['hierarchy', 'horizontal', 'radial', 'force'];

	function linked(
		id: string,
		location: string,
		upstream: string | null,
		backhaul: 'wired' | 'wireless' | 'unknown' = 'wired',
		isGateway = false
	): EeroSummary {
		return {
			...eero(id, location, isGateway),
			backhaul_type: backhaul,
			backhaul_band: backhaul === 'wireless' ? '6GHz' : null,
			upstream_eero_id: upstream,
			upstream_location: null,
			downstream_eeros: []
		} as EeroSummary;
	}

	// Gateway → Office (wired) → Attic (wireless, 6 GHz); Garage under the gateway; Shed unknown.
	const mesh = () => [
		linked('g', 'Living Room', null, 'wired', true),
		linked('o', 'Office', 'g'),
		linked('a', 'Attic', 'o', 'wireless'),
		linked('r', 'Garage', 'g'),
		linked('s', 'Shed', null, 'unknown')
	];

	function absolute(nodes: ReturnType<typeof transformToTopology>['nodes']) {
		const byId = new Map(nodes.map((n) => [n.id, n]));
		return nodes
			.filter((n) => n.type !== 'clientGroup')
			.map((n) => {
				const parent = n.parentId ? byId.get(n.parentId) : undefined;
				return {
					id: n.id,
					x: n.position.x + (parent?.position.x ?? 0),
					y: n.position.y + (parent?.position.y ?? 0)
				};
			});
	}

	it('links each eero to its real parent, not to the gateway', () => {
		const { edges } = transformToTopology(mesh(), [], 'hierarchy');
		const mesh_ = edges.filter((e) => e.data?.type === 'mesh').map((e) => e.id);
		expect(mesh_.sort()).toEqual(['mesh-g-o', 'mesh-g-r', 'mesh-o-a'].sort());
		expect(edges.find((e) => e.id === 'mesh-g-a')).toBeUndefined();
	});

	it('draws no link for an eero whose upstream is unknown, and marks it', () => {
		const { nodes, edges } = transformToTopology(mesh(), [], 'hierarchy');
		expect(edges.some((e) => e.target === 'eero-s')).toBe(false);
		const shed = nodes.find((n) => n.id === 'eero-s')!;
		expect(shed.data.upstreamUnknown).toBe(true);
		expect(nodes.find((n) => n.id === 'eero-a')!.data.upstreamLabel).toBe('Office');
		expect(nodes.find((n) => n.id === 'eero-g')!.data.upstreamUnknown).toBe(false);
	});

	it('dashes a wireless backhaul and keeps the bars colour on a wired one', () => {
		const { edges } = transformToTopology(mesh(), [], 'hierarchy');
		const wired = edges.find((e) => e.id === 'mesh-g-o')!;
		const wireless = edges.find((e) => e.id === 'mesh-o-a')!;
		expect(wired.style).not.toContain('dasharray');
		expect(wired.data?.quality).toBe('excellent');
		expect(wireless.style).toContain('stroke-dasharray');
		expect(wireless.data?.connectionType).toBe('wireless');
	});

	it('routes a second-hop link along a gutter in the row layouts', () => {
		for (const layout of ['hierarchy', 'horizontal'] as const) {
			const { edges } = transformToTopology(mesh(), [], layout);
			const deep = edges.find((e) => e.id === 'mesh-o-a')!;
			expect(deep.type).toBe('mesh');
			expect(typeof deep.data?.gutter).toBe('number');
			expect(edges.find((e) => e.id === 'mesh-g-o')!.type).toBe('smoothstep');
		}
	});

	it("puts a second-hop eero below (or right of) its parent's clients", () => {
		nextMac = 0;
		const devices = Array.from({ length: 5 }, (_, i) => device(i, 'Office'));
		for (const layout of ['hierarchy', 'horizontal'] as const) {
			const { nodes } = transformToTopology(mesh(), devices, layout);
			const pos = new Map(absolute(nodes).map((n) => [n.id, n]));
			const officeClients = absolute(nodes).filter(
				(n) => n.id.startsWith('device-') && nodes.find((m) => m.id === n.id)!.parentId === 'eero-o'
			);
			const attic = pos.get('eero-a')!;
			if (layout === 'hierarchy') {
				for (const c of officeClients) expect(attic.y).toBeGreaterThan(c.y + NODE_H);
			} else {
				for (const c of officeClients) expect(attic.x).toBeGreaterThan(c.x + NODE_W);
			}
		}
	});

	it('puts a second-hop eero on an outer ring in the radial layouts', () => {
		for (const layout of ['radial', 'force'] as const) {
			const { nodes } = transformToTopology(mesh(), [], layout);
			const pos = new Map(absolute(nodes).map((n) => [n.id, n]));
			const r = (id: string) => Math.hypot(pos.get(id)!.x, pos.get(id)!.y);
			expect(r('eero-a')).toBeGreaterThan(r('eero-o'));
		}
	});

	it('never overlaps eero cards, in every layout', () => {
		const eeros = [
			...mesh(),
			linked('b', 'Basement', 'o', 'wireless'),
			linked('t', 'Tower', 'a', 'wireless')
		];
		for (const layout of LAYOUTS) {
			const cards = absolute(transformToTopology(eeros, [], layout).nodes).filter((n) =>
				n.id.startsWith('eero-')
			);
			for (let i = 0; i < cards.length; i++) {
				for (let j = i + 1; j < cards.length; j++) {
					const a = cards[i];
					const b = cards[j];
					const overlap = Math.abs(a.x - b.x) < NODE_W && Math.abs(a.y - b.y) < NODE_H;
					expect(overlap, `${layout}: ${a.id} overlaps ${b.id}`).toBe(false);
				}
			}
		}
	});

	it("keeps different parents' children apart on an outer ring", () => {
		// g → P → A, B; A → A1, A2; B → B1, B2, B3: A2 and B1 used to land on the same spot.
		const eeros = [
			linked('g', 'Gateway', null, 'wired', true),
			linked('p', 'P', 'g'),
			linked('a', 'A', 'p'),
			linked('b', 'B', 'p'),
			linked('a1', 'A1', 'a'),
			linked('a2', 'A2', 'a'),
			linked('b1', 'B1', 'b'),
			linked('b2', 'B2', 'b'),
			linked('b3', 'B3', 'b')
		];
		for (const layout of ['radial', 'force'] as const) {
			const cards = absolute(transformToTopology(eeros, [], layout).nodes).filter((n) =>
				n.id.startsWith('eero-')
			);
			for (let i = 0; i < cards.length; i++) {
				for (let j = i + 1; j < cards.length; j++) {
					const a = cards[i];
					const b = cards[j];
					const overlap = Math.abs(a.x - b.x) < NODE_W && Math.abs(a.y - b.y) < NODE_H;
					expect(overlap, `${layout}: ${a.id} overlaps ${b.id}`).toBe(false);
				}
			}
		}
	});

	it('keeps spacing across the seam of an outer ring', () => {
		// g → A..E; A, D, E → three children each: the sweep used to push E3 onto A1.
		const eeros = [linked('g', 'Gateway', null, 'wired', true)];
		for (const p of ['A', 'B', 'C', 'D', 'E']) eeros.push(linked(p, p, 'g'));
		for (const p of ['A', 'D', 'E'])
			for (const n of [1, 2, 3]) eeros.push(linked(`${p}${n}`, `${p}${n}`, p));
		for (const layout of ['radial', 'force'] as const) {
			const cards = absolute(transformToTopology(eeros, [], layout).nodes).filter((n) =>
				n.id.startsWith('eero-')
			);
			for (let i = 0; i < cards.length; i++) {
				for (let j = i + 1; j < cards.length; j++) {
					const a = cards[i];
					const b = cards[j];
					const overlap = Math.abs(a.x - b.x) < NODE_W && Math.abs(a.y - b.y) < NODE_H;
					expect(overlap, `${layout}: ${a.id} overlaps ${b.id}`).toBe(false);
				}
			}
		}
	});

	it('records where the parent was when the gutter was computed', () => {
		for (const layout of ['hierarchy', 'horizontal'] as const) {
			const { nodes, edges } = transformToTopology(mesh(), [], layout);
			const office = nodes.find((n) => n.id === 'eero-o')!;
			const deep = edges.find((e) => e.id === 'mesh-o-a')!;
			expect(deep.data?.gutterFrom).toBe(
				layout === 'horizontal' ? office.position.y : office.position.x
			);
		}
	});

	it('lays out a flat mesh exactly as before', () => {
		const flat = [
			linked('g', 'Living Room', null, 'wired', true),
			linked('o', 'Office', 'g'),
			linked('r', 'Garage', 'g', 'wireless')
		];
		for (const layout of LAYOUTS) {
			const withLinks = transformToTopology(flat, [], layout).nodes.map((n) => n.position);
			const legacy = transformToTopology(
				flat.map((e) => ({ ...e, upstream_eero_id: null })),
				[],
				layout
			).nodes.map((n) => n.position);
			expect(withLinks).toEqual(legacy);
		}
	});

	it('survives a loop in the upstream data', () => {
		const loop = [
			linked('g', 'Living Room', null, 'wired', true),
			linked('x', 'X', 'y', 'wireless'),
			linked('y', 'Y', 'x', 'wireless')
		];
		for (const layout of LAYOUTS) {
			const { nodes } = transformToTopology(loop, [], layout);
			expect(nodes.filter((n) => n.id.startsWith('eero-'))).toHaveLength(3);
		}
	});
});
