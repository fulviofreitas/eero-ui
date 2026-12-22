<!--
  MeshEdge

  Backhaul link from an eero to an eero more than one hop from the gateway. The child sits in a
  row (or column) below its parent's clients, so a straight line would run through the parent's
  client cards. The path leaves the parent, runs along the free gutter beside the parent's
  cluster (`data.gutter`, flow coordinates), then turns into the child.
-->
<script lang="ts">
	import { BaseEdge, type EdgeProps } from '@xyflow/svelte';
	import type { TopologyEdgeData } from '#lib/stores/topology.js';
	let { id, sourceX, sourceY, targetX, targetY, data, style }: EdgeProps = $props();
	let mesh = $derived(data as TopologyEdgeData | undefined);
	let path = $derived.by(() => {
		const gutter = mesh?.gutter;
		if (gutter === undefined) return `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
		return mesh?.horizontal
			? `M ${sourceX} ${sourceY} H ${sourceX + 12} V ${gutter} H ${targetX - 24} V ${targetY} H ${targetX}`
			: `M ${sourceX} ${sourceY} V ${sourceY + 12} H ${gutter} V ${targetY - 24} H ${targetX} V ${targetY}`;
	});
</script>

<BaseEdge {id} {path} {style} />
