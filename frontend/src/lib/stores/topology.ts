/** Network topology data, client grouping, and deterministic layout. */
import { writable, derived } from 'svelte/store';
import type { Node, Edge } from '@xyflow/svelte';
import { api } from '$api/client';
import type { BackhaulType, EeroSummary, DeviceSummary } from '$api/types';

export type NodeType = 'gateway' | 'eero' | 'device' | 'clientGroup';
export type EdgeQuality = 'excellent' | 'good' | 'fair' | 'poor';
export type LayoutType = 'hierarchy' | 'radial' | 'horizontal' | 'force';
export type NodeDetailLevel = 'minimal' | 'standard' | 'detailed';

export interface TopologyNodeData extends Record<string, unknown> {
	type: NodeType;
	id: string;
	label: string;
	status: 'online' | 'offline';
	meshQuality?: number;
	deviceCount?: number;
	model?: string;
	isGateway?: boolean;
	wired?: boolean;
	/** How the eero reaches the mesh (gateway: its link to the modem). */
	backhaulType?: BackhaulType;
	/** Band of a wireless backhaul, as eero reports it (`6GHz`). */
	backhaulBand?: string;
	/** Name of the upstream eero, when it is known. */
	upstreamLabel?: string;
	/** A non-gateway eero whose upstream could not be identified: drawn without a link. */
	upstreamUnknown?: boolean;
	ipAddress?: string;
	firmwareVersion?: string;
	signal?: number;
	connectionType?: 'wired' | 'wireless';
	ip?: string;
	mac?: string;
	manufacturer?: string;
	isBlocked?: boolean;
	isPaused?: boolean;
	profileName?: string;
	eeroLabel?: string;
	detailLevel?: NodeDetailLevel;
	layoutType?: LayoutType;
}

export interface TopologyEdgeData extends Record<string, unknown> {
	quality: EdgeQuality;
	type: 'mesh' | 'client';
	connectionType?: 'wired' | 'wireless';
	/** Distance from the client's left handle to the shared branch above its group. */
	branchOffset?: number;
	previousRowOffset?: number;
	horizontal?: boolean;
	/** Mesh links past the first hop: the free gutter beside the parent's cluster (flow units). */
	gutter?: number;
	/**
	 * The parent eero's position (x, or y when horizontal) the gutter was computed for, so the edge
	 * can move the gutter with the parent when it is dragged.
	 */
	gutterFrom?: number;
}

export interface TopologyState {
	eeros: EeroSummary[];
	devices: DeviceSummary[];
	loading: boolean;
	error: string | null;
}

export interface LayoutOptions {
	showDevices: boolean;
	showOfflineDevices: boolean;
	layoutType: LayoutType;
	detailLevel: NodeDetailLevel;
}

const initialState: TopologyState = {
	eeros: [],
	devices: [],
	loading: false,
	error: null
};

const selectedNodeId = writable<string | null>(null);

export const layoutOptionsStore = writable<LayoutOptions>({
	showDevices: true,
	showOfflineDevices: false,
	layoutType: 'hierarchy',
	detailLevel: 'minimal'
});

function createTopologyStore() {
	const { subscribe, set, update } = writable<TopologyState>(initialState);
	let request = 0;
	return {
		subscribe,
		async loadTopology(): Promise<void> {
			const currentRequest = ++request;
			update((s) => ({ ...s, loading: true, error: null }));
			try {
				const [eeros, devices] = await Promise.all([
					api.eeros.list(true),
					api.devices.list({ refresh: true })
				]);
				if (currentRequest !== request) return;
				update((s) => ({ ...s, eeros, devices, loading: false }));
			} catch (error) {
				if (currentRequest !== request) return;
				update((s) => ({
					...s,
					loading: false,
					error: error instanceof Error ? error.message : 'Failed to load topology'
				}));
			}
		},
		selectNode(nodeId: string | null): void {
			selectedNodeId.set(nodeId);
		},
		clear(): void {
			request++;
			selectedNodeId.set(null);
			set(initialState);
		}
	};
}

export const topologyStore = createTopologyStore();

// Filter before laying out: hidden clients must not leave empty groups or large gaps.
export const filteredTopology = derived(
	[topologyStore, layoutOptionsStore],
	([$topology, $options]) => ({
		...transformToTopology(
			$topology.eeros,
			$options.showDevices
				? $topology.devices.filter((d) => $options.showOfflineDevices || d.connected)
				: [],
			$options.layoutType,
			$options.detailLevel
		),
		loading: $topology.loading,
		error: $topology.error
	})
);

export const selectedNode = derived(
	[selectedNodeId, filteredTopology],
	([$id, $graph]) => $graph.nodes.find((n) => n.id === $id) ?? null
);
export const isTopologyLoading = derived(topologyStore, ($store) => $store.loading);

// These dimensions match the node components. Each group has a dedicated left-hand
// connection gutter, so branches never pass through another client's card.
const ROUTER_WIDTH = 180;
const GROUP_WIDTH = 208;
const GROUP_GAP = 24;
const GROUP_HEADER = 64;
const ROW_GAP = 18;
const CLUSTER_GAP = 80;
/** Room between a row of clusters and the next, for links turning into the deeper eeros. */
const TRUNK_GAP = 48;
/** Height of a cluster's eero card row when it has no client groups. */
const EERO_ROW = 120;
export const CLIENT_HEIGHT: Record<NodeDetailLevel, number> = {
	minimal: 74,
	standard: 104,
	detailed: 132
};

interface ClientGroup {
	connectionType: 'wired' | 'wireless';
	devices: DeviceSummary[];
}
interface Cluster {
	eero?: EeroSummary;
	/** Hops from the gateway: 0 for the gateway, 1 for its children and unresolved eeros. */
	depth: number;
	parent?: Cluster;
	angle?: number;
	groups: ClientGroup[];
	width: number;
	height: number;
	x: number;
	y: number;
	groupY: number;
}

function deviceLabel(device: DeviceSummary): string {
	return (
		device.display_name || device.nickname || device.hostname || device.mac || 'Unknown Device'
	);
}

/** Prefer identity/location; a shared model name cannot identify a particular eero. */
function connectedEero(device: DeviceSummary, eeros: EeroSummary[]): EeroSummary | undefined {
	const name = device.connected_to_eero?.trim().toLowerCase();
	if (!name) return;
	const byId = eeros.find((e) => e.id.toLowerCase() === name);
	if (byId) return byId;
	const byLocation = eeros.filter((e) => e.location?.trim().toLowerCase() === name);
	if (byLocation.length === 1) return byLocation[0];
	const byModel = eeros.filter((e) => e.model.toLowerCase() === name);
	if (byLocation.length === 0 && byModel.length === 1) return byModel[0];
}

function getMeshQuality(bars: number | null | undefined): EdgeQuality {
	if (bars === null || bars === undefined) return 'fair';
	if (bars >= 4) return 'excellent';
	if (bars >= 3) return 'good';
	if (bars >= 2) return 'fair';
	return 'poor';
}

const QUALITY_COLOR: Record<EdgeQuality, string> = {
	excellent: 'success',
	good: 'accent',
	fair: 'warning',
	poor: 'danger'
};

function getQualityColor(quality: EdgeQuality): string {
	return `var(--color-${QUALITY_COLOR[quality]})`;
}

export function transformToTopology(
	eeros: EeroSummary[],
	devices: DeviceSummary[],
	layoutType: LayoutType = 'hierarchy',
	detailLevel: NodeDetailLevel = 'minimal'
): { nodes: Node<TopologyNodeData>[]; edges: Edge<TopologyEdgeData>[] } {
	const nodes: Node<TopologyNodeData>[] = [];
	const edges: Edge<TopologyEdgeData>[] = [];
	const gateway = eeros.find((e) => e.is_gateway);
	const orderedEeros = [...eeros].sort(
		(a, b) =>
			Number(b.is_gateway) - Number(a.is_gateway) ||
			(a.location || a.model).localeCompare(b.location || b.model) ||
			a.id.localeCompare(b.id)
	);
	// The backend resolves each eero's upstream; an unknown or missing parent draws no link.
	const eeroById = new Map(eeros.map((e) => [e.id, e]));
	const parentOf = (eero: EeroSummary): EeroSummary | undefined => {
		if (eero.is_gateway || !eero.upstream_eero_id) return undefined;
		const parent = eeroById.get(eero.upstream_eero_id);
		return parent && parent !== eero ? parent : undefined;
	};
	const depths = new Map<string, number>();
	const depthOf = (eero: EeroSummary, seen = new Set<string>()): number => {
		if (eero.is_gateway) return 0;
		const cached = depths.get(eero.id);
		if (cached !== undefined) return cached;
		const parent = parentOf(eero);
		let depth = 1;
		if (parent && !parent.is_gateway && !seen.has(eero.id)) {
			seen.add(eero.id);
			depth = depthOf(parent, seen) + 1;
		}
		depths.set(eero.id, depth);
		return depth;
	};
	const byEero = new Map<string | undefined, DeviceSummary[]>();
	for (const device of devices) {
		const id = connectedEero(device, orderedEeros)?.id;
		byEero.set(id, [...(byEero.get(id) ?? []), device]);
	}
	const clientHeight = CLIENT_HEIGHT[detailLevel];
	const groupHeight = (count: number) =>
		GROUP_HEADER + count * (clientHeight + ROW_GAP) - ROW_GAP + 16;
	const clusters: Cluster[] = [...orderedEeros, ...(byEero.has(undefined) ? [undefined] : [])].map(
		(eero) => {
			const clients = byEero.get(eero?.id) ?? [];
			const groups: ClientGroup[] = (['wired', 'wireless'] as const).flatMap((connectionType) => {
				const groupDevices = clients
					.filter((d) => (d.wireless ? 'wireless' : 'wired') === connectionType)
					.sort(
						(a, b) =>
							Number(b.connected) - Number(a.connected) ||
							deviceLabel(a).localeCompare(deviceLabel(b))
					);
				return groupDevices.length ? [{ connectionType, devices: groupDevices }] : [];
			});
			return {
				eero,
				depth: eero ? depthOf(eero) : 1,
				groups,
				width: Math.max(ROUTER_WIDTH, groups.length * (GROUP_WIDTH + GROUP_GAP) - GROUP_GAP),
				height: 200 + Math.max(0, ...groups.map((g) => groupHeight(g.devices.length))),
				x: 0,
				y: 0,
				groupY: 200
			};
		}
	);
	const gatewayCluster = clusters.find((c) => c.eero === gateway && gateway !== undefined);
	const clusterById = new Map(clusters.filter((c) => c.eero).map((c) => [c.eero!.id, c]));
	for (const cluster of clusters) {
		const parent = cluster.eero ? parentOf(cluster.eero) : undefined;
		cluster.parent = parent ? clusterById.get(parent.id) : undefined;
	}
	// The first row (or ring) is laid out as before; deeper eeros get rows of their own.
	const leaves = clusters.filter((c) => c !== gatewayCluster && c.depth <= 1);
	const maxDepth = Math.max(1, ...clusters.map((c) => c.depth));
	const deeper = (depth: number) =>
		clusters.filter((c) => c.depth === depth && c.parent !== undefined);
	const label = (c: Cluster) => c.eero?.location || c.eero?.model || '';
	const groupsHeight = (c: Cluster) =>
		Math.max(0, ...c.groups.map((g) => groupHeight(g.devices.length)));
	const leftOf = (c: Cluster) => c.x - (c.width - ROUTER_WIDTH) / 2;
	// Horizontal layout: the gateway's groups start further right (see groupX below).
	const groupStart = (c: Cluster) => (c === gatewayCluster ? 560 : 260);
	const rightOf = (c: Cluster, horizontal: boolean) => {
		if (!horizontal) return leftOf(c) + c.width;
		if (!c.groups.length) return c.x + ROUTER_WIDTH;
		return c.x + groupStart(c) + c.groups.length * (GROUP_WIDTH + GROUP_GAP) - GROUP_GAP;
	};
	const bottomOf = (c: Cluster, horizontal: boolean) =>
		horizontal
			? c.y + Math.max(160, groupsHeight(c))
			: c.y + (c.groups.length ? c.groupY + groupsHeight(c) : EERO_ROW);

	if (layoutType === 'hierarchy' || layoutType === 'horizontal') {
		const eeroY = detailLevel === 'minimal' ? 160 : 220;
		const clientsY = detailLevel === 'minimal' ? 280 : 420;
		// Reserve a dedicated gateway-client column/row between leaf branches.
		const columns = [...leaves];
		if (gatewayCluster?.groups.length)
			columns.splice(Math.ceil(leaves.length / 2), 0, gatewayCluster);
		let cursor = 0;
		for (const cluster of columns) {
			if (layoutType === 'horizontal') {
				cluster.x = cluster === gatewayCluster ? 0 : 300;
				cluster.y = cursor;
				cluster.groupY = 0;
				cursor += Math.max(160, cluster.height - 200) + CLUSTER_GAP;
			} else {
				cluster.x = cursor + (cluster.width - ROUTER_WIDTH) / 2;
				cluster.y = cluster === gatewayCluster ? 0 : eeroY;
				cluster.groupY = clientsY - cluster.y;
				cursor += cluster.width + CLUSTER_GAP;
			}
		}
		if (gatewayCluster && !gatewayCluster.groups.length) {
			gatewayCluster.x =
				layoutType === 'horizontal' ? 0 : Math.max(0, (cursor - CLUSTER_GAP - ROUTER_WIDTH) / 2);
			gatewayCluster.y =
				layoutType === 'horizontal' ? Math.max(0, (cursor - CLUSTER_GAP) / 2 - 40) : 0;
		}
		const horizontal = layoutType === 'horizontal';
		let placed = clusters.filter((c) => c.depth <= 1);
		for (let depth = 2; depth <= maxDepth; depth++) {
			const row = deeper(depth).sort(
				horizontal
					? (a, b) => a.parent!.y - b.parent!.y || label(a).localeCompare(label(b))
					: (a, b) => a.parent!.x - b.parent!.x || label(a).localeCompare(label(b))
			);
			if (!row.length) break;
			if (horizontal) {
				// Each deeper column sits right of the previous one, children level with their parent.
				const x = Math.max(...placed.map((c) => rightOf(c, true))) + CLUSTER_GAP + TRUNK_GAP;
				let nextY = -Infinity;
				for (const cluster of row) {
					cluster.x = x;
					cluster.y = Math.max(nextY, cluster.parent!.y);
					cluster.groupY = 0;
					nextY = cluster.y + Math.max(160, cluster.height - 200) + CLUSTER_GAP;
				}
			} else {
				// Each deeper row sits below the previous one, children centred under their parent.
				const y = Math.max(...placed.map((c) => bottomOf(c, false))) + CLUSTER_GAP + TRUNK_GAP;
				let nextLeft = -Infinity;
				for (const cluster of row) {
					const centre = cluster.parent!.x + ROUTER_WIDTH / 2;
					const left = Math.max(nextLeft, centre - cluster.width / 2);
					cluster.x = left + (cluster.width - ROUTER_WIDTH) / 2;
					cluster.y = y;
					cluster.groupY = clientsY - eeroY;
					nextLeft = left + cluster.width + CLUSTER_GAP;
				}
			}
			placed = [...placed, ...row];
		}
	} else {
		// Size the ring from whole client clusters, rather than just router cards.
		const diameter =
			Math.max(200, ...clusters.map((c) => Math.hypot(c.width, c.height))) + CLUSTER_GAP;
		const radius = Math.max(
			diameter,
			diameter / (2 * Math.sin(Math.PI / Math.max(leaves.length, 2)))
		);
		leaves.forEach((cluster, index) => {
			const angle =
				(index * 2 * Math.PI) / leaves.length - Math.PI / 2 + (layoutType === 'force' ? 0.2 : 0);
			const distance = radius + (layoutType === 'force' ? (index % 2) * 60 : 0);
			cluster.x = Math.cos(angle) * distance;
			cluster.y = Math.sin(angle) * distance;
			cluster.angle = angle;
		});
		// Deeper eeros go on outer rings, fanned out around their parent's angle.
		let previousRing = radius;
		for (let depth = 2; depth <= maxDepth; depth++) {
			const byParent = new Map<Cluster, Cluster[]>();
			for (const cluster of deeper(depth))
				byParent.set(cluster.parent!, [...(byParent.get(cluster.parent!) ?? []), cluster]);
			const count = [...byParent.values()].reduce((n, children) => n + children.length, 0);
			if (!count) break;
			// Outside the previous ring, and big enough to hold every card at least one step apart.
			const ring = Math.max(previousRing + diameter, (count * diameter) / (2 * Math.PI));
			previousRing = ring;
			const step = diameter / ring;
			for (const [parent, children] of byParent) {
				children
					.sort((a, b) => label(a).localeCompare(label(b)))
					.forEach((cluster, index) => {
						cluster.angle = (parent.angle ?? 0) + (index - (children.length - 1) / 2) * step;
					});
			}
			// Fans of different parents can overlap: keep the ring's order and push each cluster
			// at least one step past the one before it.
			const onRing = [...byParent.values()]
				.flat()
				.sort((a, b) => a.angle! - b.angle! || label(a).localeCompare(label(b)));
			onRing.forEach((cluster, index) => {
				if (index > 0) cluster.angle = Math.max(cluster.angle!, onRing[index - 1].angle! + step);
			});
			// Across the seam the last card must also stay a step short of the first: if the sweep
			// ran too far round, spread the ring evenly from the first card instead.
			const first = onRing[0].angle!;
			if (onRing[onRing.length - 1].angle! - first > 2 * Math.PI - step) {
				onRing.forEach((cluster, index) => {
					cluster.angle = first + (index * 2 * Math.PI) / onRing.length;
				});
			}
			for (const cluster of onRing) {
				cluster.x = Math.cos(cluster.angle!) * ring;
				cluster.y = Math.sin(cluster.angle!) * ring;
			}
		}
	}

	for (const cluster of clusters) {
		const { eero, groups } = cluster;
		const eeroId = eero ? `eero-${eero.id}` : undefined;
		const eeroLabel = eero ? eero.location || eero.model || 'Eero' : 'Unassigned clients';
		if (eero && eeroId) {
			nodes.push({
				id: eeroId,
				type: eero.is_gateway ? 'gateway' : 'eero',
				position: { x: cluster.x, y: cluster.y },
				zIndex: 0,
				data: {
					type: eero.is_gateway ? 'gateway' : 'eero',
					id: eero.id,
					label: eeroLabel,
					status: eero.status === 'green' ? 'online' : 'offline',
					meshQuality: eero.is_gateway ? 5 : (eero.mesh_quality_bars ?? 0),
					deviceCount: eero.connected_clients_count,
					model: eero.model,
					isGateway: eero.is_gateway,
					wired: eero.wired,
					backhaulType: eero.backhaul_type,
					backhaulBand: eero.backhaul_band || undefined,
					upstreamLabel: cluster.parent
						? cluster.parent.eero!.location || cluster.parent.eero!.model
						: undefined,
					upstreamUnknown: !eero.is_gateway && !cluster.parent,
					ipAddress: eero.ip_address || undefined,
					firmwareVersion: eero.firmware_version || undefined,
					detailLevel,
					layoutType
				}
			});
			const parent = cluster.parent?.eero;
			if (parent) {
				// Colour by the bars eero reports (5 on a cabled backhaul too); dashed when wireless.
				const quality = getMeshQuality(eero.mesh_quality_bars);
				const wireless = eero.backhaul_type === 'wireless';
				const horizontal = layoutType === 'horizontal';
				const routed = cluster.depth >= 2 && (layoutType === 'hierarchy' || horizontal);
				edges.push({
					id: `mesh-${parent.id}-${eero.id}`,
					source: `eero-${parent.id}`,
					target: eeroId,
					type: routed ? 'mesh' : 'smoothstep',
					zIndex: 0,
					style: `stroke: ${getQualityColor(quality)}; stroke-width: 2px;${wireless ? ' stroke-dasharray: 6 4;' : ''}`,
					data: {
						quality,
						type: 'mesh',
						connectionType: eero.backhaul_type === 'unknown' ? undefined : eero.backhaul_type,
						...(routed
							? {
									horizontal,
									gutter: horizontal
										? bottomOf(cluster.parent!, true) + CLUSTER_GAP / 2
										: rightOf(cluster.parent!, false) + CLUSTER_GAP / 2,
									gutterFrom: horizontal ? cluster.parent!.y : cluster.parent!.x
								}
							: {})
					}
				});
			}
		}
		groups.forEach((group, groupIndex) => {
			const groupX =
				layoutType === 'horizontal'
					? (cluster === gatewayCluster ? 560 : 260) + groupIndex * (GROUP_WIDTH + GROUP_GAP)
					: (ROUTER_WIDTH - cluster.width) / 2 + groupIndex * (GROUP_WIDTH + GROUP_GAP);
			const origin = eero ? { x: 0, y: 0 } : { x: cluster.x, y: cluster.y };
			const groupId = `clients-${eero?.id ?? 'unassigned'}-${group.connectionType}`;
			nodes.push({
				id: groupId,
				type: 'clientGroup',
				parentId: eeroId,
				position: { x: origin.x + groupX, y: origin.y + cluster.groupY },
				width: GROUP_WIDTH,
				height: groupHeight(group.devices.length),
				zIndex: -1,
				selectable: false,
				draggable: false,
				focusable: false,
				data: {
					type: 'clientGroup',
					id: groupId,
					label: group.connectionType === 'wired' ? 'Wired clients' : 'Wireless clients',
					status: 'online',
					connectionType: group.connectionType,
					eeroLabel,
					deviceCount: group.devices.length
				}
			});
			group.devices.forEach((device, index) => {
				const deviceId = device.mac || device.id || `${groupId}-${index}`;
				nodes.push({
					id: `device-${deviceId}`,
					type: 'device',
					parentId: eeroId,
					position: {
						x: origin.x + groupX + 32,
						y: origin.y + cluster.groupY + GROUP_HEADER + index * (clientHeight + ROW_GAP)
					},
					draggable: false,
					zIndex: 2,
					data: {
						type: 'device',
						id: deviceId,
						label: deviceLabel(device),
						status: device.connected ? 'online' : 'offline',
						signal: device.signal_strength ?? undefined,
						connectionType: group.connectionType,
						eeroLabel: eero ? eeroLabel : 'Unknown eero',
						ip: device.ip || undefined,
						mac: device.mac || undefined,
						manufacturer: device.manufacturer || undefined,
						isBlocked: device.blocked,
						isPaused: device.paused,
						profileName: device.profile_name || undefined,
						detailLevel,
						layoutType
					}
				});
				if (!eeroId) return;
				const color = group.connectionType === 'wired' ? 'success' : 'accent';
				edges.push({
					id: `client-${eero!.id}-${deviceId}`,
					source: eeroId,
					target: `device-${deviceId}`,
					type: 'client',
					zIndex: 1,
					style: `stroke: var(--color-${device.connected ? color : 'text-muted'}); stroke-width: 1.5px;${group.connectionType === 'wireless' || !device.connected ? ' stroke-dasharray: 5 4;' : ''}`,
					data: {
						quality: 'good',
						type: 'client',
						connectionType: group.connectionType,
						branchOffset: GROUP_HEADER + index * (clientHeight + ROW_GAP) + clientHeight / 2 + 24,
						previousRowOffset: index > 0 ? clientHeight + ROW_GAP : undefined,
						horizontal: layoutType === 'horizontal'
					}
				});
			});
		});
	}
	return { nodes, edges };
}
