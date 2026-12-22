<!--
  MeshEdge

  Backhaul link from an eero to an eero more than one hop from the gateway. The child sits in a
  row (or column) below its parent's clients, so a straight line would run through the parent's
  client cards. The path leaves the parent, runs along the free gutter beside the parent's
  cluster (`data.gutter`, flow coordinates), then turns into the child. The client cards are
  children of the parent node, so when the parent is dragged the gutter moves with it.
-->
<script lang="ts">
	import { BaseEdge, useInternalNode, type EdgeProps } from '@xyflow/svelte';
	import type { TopologyEdgeData } from '#lib/stores/topology.js';
	let { id, source, sourceX, sourceY, targetX, targetY, data, style }: EdgeProps = $props();
	let mesh = $derived(data as TopologyEdgeData | undefined);
	const parent = useInternalNode(() => ({ id: source }));
	let gutter = $derived.by(() => {
		if (mesh?.gutter === undefined) return undefined;
		const position = parent.current?.internals.positionAbsolute;
		if (!position || mesh.gutterFrom === undefined) return mesh.gutter;
		return mesh.gutter + (mesh.horizontal ? position.y : position.x) - mesh.gutterFrom;
	});
	let path = $derived.by(() => {
		if (gutter === undefined) return `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
		return mesh?.horizontal
			? `M ${sourceX} ${sourceY} H ${sourceX + 12} V ${gutter} H ${targetX - 24} V ${targetY} H ${targetX}`
			: `M ${sourceX} ${sourceY} V ${sourceY + 12} H ${gutter} V ${targetY - 24} H ${targetX} V ${targetY}`;
	});
</script>

<BaseEdge {id} {path} {style} />
