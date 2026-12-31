<!--
  TimeRangeSelector

  Time-range toggle for charts, rendered by SegmentedControl. Generic over the option value type
  so each caller keeps its own literal union (`'24h' | '7d' | '30d'`, etc.).

  Time ranges always come from one set, in one order: 1h, 6h, 24h, 7d, 30d. Options are shown in
  that order whatever order the caller passes them in; `timeRangeOptions(['24h', '7d'])` builds
  an options list from that set.
-->
<script module lang="ts">
	export const TIME_RANGES = ['1h', '6h', '24h', '7d', '30d'] as const;
	export type TimeRange = (typeof TIME_RANGES)[number];

	/** Options for the given ranges, in canonical order, labelled as the range itself. */
	export function timeRangeOptions<V extends TimeRange>(
		values: readonly V[]
	): { value: V; label: string }[] {
		return TIME_RANGES.filter((r): r is V => (values as readonly string[]).includes(r)).map(
			(value) => ({ value, label: value })
		);
	}

	function rangeOrder(value: string): number {
		const index = (TIME_RANGES as readonly string[]).indexOf(value);
		return index === -1 ? TIME_RANGES.length : index;
	}
</script>

<script lang="ts" generics="T extends string">
	import SegmentedControl from './SegmentedControl.svelte';

	interface RangeOption<V> {
		value: V;
		label: string;
	}

	interface Props {
		options: RangeOption<T>[];
		value: T;
		onChange: (value: T) => void;
		/** Accessible name for the group; defaults to "Time range". */
		label?: string;
	}

	let { options, value, onChange, label = 'Time range' }: Props = $props();

	const items = $derived(
		[...options]
			.sort((a, b) => rangeOrder(a.value) - rangeOrder(b.value))
			.map((o) => ({ id: o.value, label: o.label }))
	);
</script>

<SegmentedControl {items} {value} {onChange} {label} />
