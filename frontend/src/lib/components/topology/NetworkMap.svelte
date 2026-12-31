<!--
  NetworkMap Component

  Main topology visualization using @xyflow/svelte: the eero mesh and the devices connected to
  it. The page header owns Refresh (`topologyStore.loadTopology()`); the toolbar here holds the
  view options only. A large network (more than `LARGE_MAP_CLIENTS` clients) opens framed on
  the eeros so labels stay readable; the Fit view control frames every node.
-->
<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import {
		SvelteFlow,
		Controls,
		Background,
		MiniMap,
		BackgroundVariant,
		type NodeTypes,
		type EdgeTypes,
		type FitViewOptions,
		type Node
	} from '@xyflow/svelte';
	import '@xyflow/svelte/style.css';

	import { goto } from '$app/navigation';
	import {
		topologyStore,
		selectedNode,
		layoutOptionsStore,
		filteredTopology,
		type TopologyNodeData,
		type LayoutType,
		type NodeDetailLevel
	} from '#lib/stores/topology.js';

	import EeroNode from './nodes/EeroNode.svelte';
	import DeviceNode from './nodes/DeviceNode.svelte';
	import GatewayNode from './nodes/GatewayNode.svelte';
	import ClientGroupNode from './nodes/ClientGroupNode.svelte';
	import SwitchNode from './nodes/SwitchNode.svelte';
	import ClientEdge from './ClientEdge.svelte';
	import MeshEdge from './MeshEdge.svelte';
	import { backhaulBand } from '$components/eero/mesh-quality';
	import Button from '$components/common/Button.svelte';
	import Card from '$components/common/Card.svelte';
	import DataTable from '$components/common/DataTable.svelte';
	import type { SwitchPort } from '$api/types';
	import { formatMbps } from '#lib/utils/format-rate.js';
	import EmptyState from '$components/common/EmptyState.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import type { IconName } from '#lib/icons/paths.js';
	import { initialFitNodes, isLargeMap, clientNodeCount } from './fit-view';

	interface Props {
		// Props
		readonly?: boolean;
		onNodeClick?: ((nodeId: string) => void) | undefined;
	}

	let { readonly = false, onNodeClick = undefined }: Props = $props();
	let showOverview = $state(false);

	// Layout options for dropdown
	const layoutOptions: { value: LayoutType; label: string; icon: IconName }[] = [
		{ value: 'hierarchy', label: 'Hierarchy (top-down)', icon: 'bar-chart' },
		{ value: 'horizontal', label: 'Horizontal (left-right)', icon: 'ruler' },
		{ value: 'radial', label: 'Radial (circular)', icon: 'target' },
		{ value: 'force', label: 'Force-directed (organic)', icon: 'globe' }
	];

	const detailOptions: { value: NodeDetailLevel; label: string }[] = [
		{ value: 'minimal', label: 'Minimal (icon, name, IP)' },
		{ value: 'standard', label: 'Standard (+ model, metrics)' },
		{ value: 'detailed', label: 'Detailed (all info)' }
	];

	// xyflow 2.x reads numeric padding as pixels. 5.4% matches the framing of the pre-2.0
	// fractional `padding: 0.12` (legacy p maps to p / (2 + 2p) of the viewport per side).
	const FIT_VIEW_PADDING = '5.4%';

	// Custom node types registration
	const nodeTypes: NodeTypes = {
		gateway: GatewayNode,
		eero: EeroNode,
		device: DeviceNode,
		clientGroup: ClientGroupNode,
		switch: SwitchNode
	};
	const edgeTypes: EdgeTypes = { client: ClientEdge, mesh: MeshEdge };

	// Local reactive state bound to store
	let nodes = $derived($filteredTopology.nodes);
	let edges = $derived($filteredTopology.edges);
	let largeMap = $derived(isLargeMap(nodes));
	let clientCount = $derived(clientNodeCount(nodes));
	// First framing: the eeros on a large map (at most 100 %), every node otherwise.
	let fitViewOptions = $derived.by((): FitViewOptions<Node<TopologyNodeData>> => {
		const fitNodes = initialFitNodes(nodes);
		return fitNodes
			? { padding: FIT_VIEW_PADDING, nodes: fitNodes, maxZoom: 1 }
			: { padding: FIT_VIEW_PADDING };
	});

	// Load topology on mount
	onMount(() => {
		topologyStore.loadTopology();
	});

	onDestroy(() => {
		topologyStore.clear();
	});

	// Handle node click - xyflow uses { node, event } directly
	function handleNodeClick({ node }: { node: { id: string; data: TopologyNodeData } }) {
		if (node && node.data.type !== 'clientGroup') {
			topologyStore.selectNode(node.id);
			onNodeClick?.(node.id);
		}
	}

	// Handle pane click (deselect)
	function handlePaneClick() {
		topologyStore.selectNode(null);
	}

	// Keyboard shortcuts
	function handleKeyDown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			topologyStore.selectNode(null);
		}
	}

	// Refresh topology
	function refresh() {
		topologyStore.loadTopology();
	}

	function typeLabel(type: string | undefined): string {
		if (type === 'gateway') return 'Gateway eero';
		if (type === 'eero') return 'Eero';
		if (type === 'device') return 'Device';
		return type ? type.charAt(0).toUpperCase() + type.slice(1) : '—';
	}

	function backhaulText(data: TopologyNodeData): string {
		if (data.backhaulType === 'wired') return 'Wired';
		if (data.backhaulType !== 'wireless') return 'Unknown';
		const band = backhaulBand(data.backhaulBand);
		return band ? `Wireless · ${band}` : 'Wireless';
	}

	function capitalize(value: string): string {
		return value.charAt(0).toUpperCase() + value.slice(1);
	}

	function openSelected() {
		const data = $selectedNode?.data;
		if (!data || data.type === 'switch' || data.topologyOnly) return;
		if (data.type === 'gateway' || data.type === 'eero') {
			goto(`/eeros/${data.id}`);
		} else {
			goto(`/devices/${data.id}`);
		}
	}

	// Handle layout change
	function handleLayoutChange(event: Event) {
		const target = event.target as HTMLSelectElement;
		layoutOptionsStore.update((opts) => ({
			...opts,
			layoutType: target.value as LayoutType
		}));
	}

	// Handle detail level change
	function handleDetailChange(event: Event) {
		const target = event.target as HTMLSelectElement;
		layoutOptionsStore.update((opts) => ({
			...opts,
			detailLevel: target.value as NodeDetailLevel
		}));
	}
</script>

<svelte:window onkeydown={handleKeyDown} />

<div class="topology-layout" class:has-details={!!$selectedNode}>
	<section class="card map-card" aria-label="Network map">
		<div class="toolbar">
			<label class="row" for="topology-layout-select">
				<span class="field-label">Layout</span>
				<select
					id="topology-layout-select"
					class="select select-auto select-sm"
					value={$layoutOptionsStore.layoutType}
					onchange={handleLayoutChange}
				>
					{#each layoutOptions as opt (opt.value)}
						<option value={opt.value}>{opt.label}</option>
					{/each}
				</select>
			</label>
			<label class="row" for="topology-detail-select">
				<span class="field-label">Detail</span>
				<select
					id="topology-detail-select"
					class="select select-auto select-sm"
					value={$layoutOptionsStore.detailLevel}
					onchange={handleDetailChange}
				>
					{#each detailOptions as opt (opt.value)}
						<option value={opt.value}>{opt.label}</option>
					{/each}
				</select>
			</label>
			<label class="check">
				<input type="checkbox" bind:checked={$layoutOptionsStore.showDevices} />
				Devices
			</label>
			<label class="check">
				<input type="checkbox" bind:checked={$layoutOptionsStore.showOfflineDevices} />
				Offline
			</label>
			<label class="check">
				<input type="checkbox" bind:checked={showOverview} />
				Overview
			</label>
		</div>

		{#if $topologyStore.discovery?.last_scan}
			<p class="discovery-status">
				LAN scan: {new Date($topologyStore.discovery.last_scan).toLocaleString()}
			</p>
		{/if}
		{#if $topologyStore.discovery?.warning}
			<p class="switch-warning" role="status">{$topologyStore.discovery.warning}</p>
		{/if}
		{#if $topologyStore.switchWarning}
			<p class="switch-warning" role="status">{$topologyStore.switchWarning}</p>
		{/if}

		<div class="map-canvas">
			{#if $filteredTopology.loading && nodes.length === 0}
				<div class="map-state" aria-busy="true">
					<Skeleton variant="card" height="100%" />
					<span class="sr-only">Loading network topology</span>
				</div>
			{:else if $filteredTopology.error}
				<div class="map-state">
					<ErrorState
						title="Could not build the map"
						message={$filteredTopology.error}
						onRetry={refresh}
					/>
				</div>
			{:else if nodes.length === 0}
				<div class="map-state">
					<EmptyState
						icon="topology"
						title="No topology data yet"
						description="The map appears after the first eero and device scan completes."
					>
						{#snippet action()}
							<Button variant="secondary" icon="refresh" onclick={refresh}>Refresh</Button>
						{/snippet}
					</EmptyState>
				</div>
			{:else}
				{#key `${$layoutOptionsStore.layoutType}-${$layoutOptionsStore.detailLevel}-${$layoutOptionsStore.showDevices}-${$layoutOptionsStore.showOfflineDevices}`}
					<SvelteFlow
						{nodes}
						{edges}
						{nodeTypes}
						{edgeTypes}
						fitView
						{fitViewOptions}
						minZoom={0.05}
						maxZoom={2}
						nodesDraggable={!readonly}
						nodesConnectable={false}
						elementsSelectable={true}
						edgesFocusable={false}
						panOnScroll={true}
						zoomOnScroll={true}
						onnodeclick={handleNodeClick}
						onpaneclick={handlePaneClick}
					>
						<Background variant={BackgroundVariant.Dots} gap={20} size={1} />

						<Controls
							position="top-right"
							showZoom={true}
							showFitView={true}
							showLock={!readonly}
							fitViewOptions={{ padding: FIT_VIEW_PADDING }}
						/>

						{#if showOverview}
							<MiniMap
								nodeColor={(node) => {
									if (node.type === 'clientGroup') return 'transparent';
									if (node.type === 'gateway') return 'var(--color-accent)';
									if (node.type === 'eero') {
										return node.data.status === 'online'
											? 'var(--color-success)'
											: 'var(--color-danger)';
									}
									return node.data.connectionType === 'wired'
										? 'var(--color-success)'
										: 'var(--color-accent)';
								}}
								maskColor="var(--color-overlay)"
							/>
						{/if}
					</SvelteFlow>
				{/key}
				<div class="chart-legend map-legend" aria-label="Map legend">
					<span><span class="legend-box wired"></span>Wired clients</span>
					<span><span class="legend-box wireless"></span>Wireless clients</span>
					<span><span class="legend-line mesh"></span>Wired backhaul</span>
					<span><span class="legend-line mesh dashed"></span>Wireless backhaul</span>
					{#if nodes.some((node) => node.type === 'switch')}
						<div class="legend-item">
							<span class="legend-line switch-link"></span>
							<span>Switch links (LLDP)</span>
						</div>
						<div class="legend-item">
							<span class="legend-line inferred"></span>
							<span>Inferred wired path</span>
						</div>
					{/if}
					{#if nodes.some((node) => node.data.evidence === 'manual')}
						<div class="legend-item">
							<span class="legend-line manual"></span>
							<span>User-supplied wiring</span>
						</div>
					{/if}
					{#if nodes.some((node) => node.data.evidence === 'arp')}
						<div class="legend-item">
							<span class="legend-line arp"></span>
							<span>ARP discovered · connection unknown</span>
						</div>
					{/if}
				</div>
			{/if}
		</div>

		<div class="card-footer">
			<p class="text-muted">
				{#if largeMap}
					{clientCount} clients: the map opens on the eeros; zoom out or use Fit view to see every client.
				{/if}
				Each eero has wired and wireless client groups. Drag an eero to move its whole group, click a
				client to see its eero, scroll to zoom, or drag the canvas to pan.
			</p>
		</div>
	</section>

	{#if $selectedNode}
		{@const data = $selectedNode.data}
		<Card title={data.label} meta="Selected node" flush class="details-card">
			{#snippet actions()}
				<Button
					variant="ghost"
					size="sm"
					icon="close"
					label="Close details"
					onclick={() => topologyStore.selectNode(null)}
				/>
			{/snippet}
			<dl class="kv details-kv">
				<div>
					<dt>Type</dt>
					<dd>{data.unmanaged ? 'Unmanaged switch' : typeLabel(data.type)}</dd>
				</div>
				<div>
					<dt>Status</dt>
					<dd>
						<StatusBadge
							variant="status"
							status={data.status ?? ''}
							label={data.evidence === 'arp'
								? data.status === 'online'
									? 'Seen in last scan'
									: 'Unconfirmed'
								: undefined}
						/>
					</dd>
				</div>
				{#if data.model}
					<div>
						<dt>Model</dt>
						<dd>{data.model}</dd>
					</div>
				{/if}
				{#if data.ipAddress || data.ip}
					<div>
						<dt>IP address</dt>
						<dd class="mono">{data.ipAddress || data.ip}</dd>
					</div>
				{/if}
				{#if data.mac}
					<div>
						<dt>MAC</dt>
						<dd class="mono">{data.mac}</dd>
					</div>
				{/if}
				{#if data.connectionType}
					<div>
						<dt>Connection</dt>
						<dd>{capitalize(data.connectionType)}</dd>
					</div>
				{/if}
				{#if data.eeroLabel && data.evidence !== 'arp'}
					<div>
						<dt>
							{data.evidence === 'mac'
								? 'Path via'
								: data.status === 'offline'
									? 'Last connected to'
									: 'Connected to'}
						</dt>
						<dd>{data.eeroLabel}</dd>
					</div>
				{/if}
				{#if data.backhaulType}
					<div>
						<dt>{data.type === 'gateway' ? 'Uplink' : 'Backhaul'}</dt>
						<dd>{backhaulText(data)}</dd>
					</div>
				{/if}
				{#if data.type === 'eero'}
					<div>
						<dt>Upstream</dt>
						<dd>{data.upstreamLabel ?? 'Unknown'}</dd>
					</div>
				{/if}
				{#if data.meshQuality !== undefined}
					<div>
						<dt>Mesh quality</dt>
						<dd>{data.meshQuality}/5</dd>
					</div>
				{/if}
				{#if data.deviceCount !== undefined}
					<div>
						<dt>Connected devices</dt>
						<dd>{data.deviceCount}</dd>
					</div>
				{/if}
				{#if data.signal !== undefined}
					<div>
						<dt>Signal strength</dt>
						<dd>{data.signal}&nbsp;dBm</dd>
					</div>
				{/if}
				{#if data.manufacturer}
					<div>
						<dt>Manufacturer</dt>
						<dd>{data.manufacturer}</dd>
					</div>
				{/if}
				{#if data.profileName}
					<div>
						<dt>Profile</dt>
						<dd>{data.profileName}</dd>
					</div>
				{/if}
				{#if data.portName}
					<div>
						<dt>Switch port</dt>
						<dd>{data.portName}</dd>
					</div>
				{/if}
				{#if data.evidence}
					<div>
						<dt>Connection evidence</dt>
						<dd>
							{data.evidence === 'arp'
								? 'ARP response; physical connection unknown'
								: data.evidence === 'manual'
									? 'Wiring supplied by the user'
									: data.evidence === 'lldp'
										? 'Reported by LLDP neighbour discovery'
										: 'Inferred from learned MAC address; may be behind another device'}
						</dd>
					</div>
				{/if}
				{#if data.observedAt}
					<div>
						<dt>{data.evidence === 'arp' ? 'Last seen' : 'Last read'}</dt>
						<dd>{new Date(data.observedAt).toLocaleString()}</dd>
					</div>
				{/if}
			</dl>
			{#each data.warnings ?? [] as warning}
				<p role="status">{warning}</p>
			{/each}
			{#if data.ports}
				<p class="port-help">Learned addresses include devices behind other switches and eeros.</p>
				{#snippet portName(port: SwitchPort)}{port.name}{port.kind === 'lag'
						? ' (LAG)'
						: ''}{/snippet}
				{#snippet portLink(port: SwitchPort)}{port.status === 'up'
						? port.speed_mbps
							? formatMbps(port.speed_mbps)
							: 'Up'
						: port.status}{/snippet}
				{#snippet portNeighbors(port: SwitchPort)}
					{#each port.neighbors as neighbor}
						<div class="neighbor">
							LLDP: {neighbor.name || neighbor.chassis_mac || 'Neighbour'}{neighbor.port
								? ` · port ${neighbor.port}`
								: ''}
						</div>
					{/each}
				{/snippet}
				<DataTable
					id={`switch-${data.id}-ports`}
					label="Switch ports"
					columns={[
						{ key: 'name', header: 'Port', render: portName, primary: true },
						{ key: 'link', header: 'Link', render: portLink },
						{ key: 'macs', header: 'MACs', accessor: (port: SwitchPort) => port.macs.length },
						{ key: 'neighbors', header: 'Neighbours', render: portNeighbors }
					]}
					rows={data.ports}
					getRowId={(port) => String(port.id)}
					showColumnToggle={false}
				/>
			{/if}
			{#snippet footer()}
				{#if data.type !== 'switch' && !data.topologyOnly}
					<Button variant="primary" class="details-open" onclick={openSelected}>
						{data.type === 'gateway' || data.type === 'eero'
							? 'Open eero page'
							: 'Open device page'}
					</Button>
				{/if}
			{/snippet}
		</Card>
	{/if}
</div>

<style>
	.legend-line.switch-link {
		border-top-color: var(--color-success);
	}
	.legend-line.inferred {
		border-top: 2px dashed var(--color-success);
	}
	.legend-line.manual {
		border-top: 2px dashed var(--color-text-muted);
	}
	.legend-line.arp {
		border-top: 2px dotted var(--color-text-muted);
	}

	.discovery-status {
		margin: 0;
		padding: 6px 16px;
		color: var(--color-text-secondary);
		font-size: 12px;
	}
	.switch-warning {
		margin: 0;
		padding: 10px 16px;
		color: var(--color-warning);
		font-size: 12px;
	}
	.port-help {
		font-size: 12px;
		color: var(--color-text-secondary);
		margin: 16px 0 8px;
	}
	.neighbor {
		color: var(--color-text-secondary);
		overflow-wrap: anywhere;
	}

	.topology-layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-4);
		align-items: start;
	}

	.topology-layout.has-details {
		grid-template-columns: minmax(0, 1fr) 360px;
	}

	@media (max-width: 1023px) {
		.topology-layout.has-details {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	.map-card {
		overflow: hidden;
	}

	.map-canvas {
		position: relative;
		height: clamp(420px, calc(100vh - 320px), 900px);
		background: var(--color-bg-primary);
	}

	.map-state {
		height: 100%;
		display: grid;
		place-items: center;
		padding: var(--space-4);
	}

	.map-legend {
		position: absolute;
		left: var(--space-4);
		bottom: var(--space-4);
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		background: var(--color-bg-secondary);
		pointer-events: none;
	}

	.legend-box {
		width: 12px;
		height: 12px;
		border-radius: 3px;
		border: 1px solid var(--color-accent);
		background: var(--color-info-bg);
	}

	.legend-box.wired {
		border-color: var(--color-success);
		background: var(--color-success-bg);
	}

	.legend-line.mesh {
		border-top-color: var(--color-text-secondary);
	}

	.card-footer p {
		margin: 0;
		font-size: var(--text-sm);
	}

	.details-kv {
		padding: 0 var(--space-4);
	}

	:global(.details-open) {
		width: 100%;
	}

	:global(.svelte-flow__node-clientGroup) {
		pointer-events: none;
	}

	/* Svelte Flow default styles follow the active theme. */
	:global(.svelte-flow) {
		background: var(--color-bg-primary) !important;
	}

	/* xyflow 2.x ships its CSS in `@layer xyflow`, so the unlayered global reset in app.css
	   (`* { margin: 0; padding: 0 }`) beats xyflow's own panel margin and button padding.
	   Restore the values xyflow intends. */
	:global(.svelte-flow__panel) {
		margin: 15px;
	}

	:global(.svelte-flow__attribution) {
		display: none;
	}

	:global(.svelte-flow__controls) {
		background: var(--color-bg-secondary);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-md);
	}

	:global(.svelte-flow__controls-button) {
		padding: 4px;
		background: var(--color-bg-secondary);
		border-bottom: 1px solid var(--color-border);
		fill: var(--color-text-secondary);
		width: 28px;
		height: 28px;
	}

	:global(.svelte-flow__controls-button:hover) {
		background: var(--color-bg-tertiary);
	}

	:global(.svelte-flow__controls-button:last-child) {
		border-bottom: none;
	}

	:global(.svelte-flow__minimap) {
		background: var(--color-bg-secondary) !important;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
	}

	/* Token-derived so the dots stay faintly visible on both themes. */
	:global(.svelte-flow__background pattern circle) {
		fill: var(--chart-grid);
	}
</style>
