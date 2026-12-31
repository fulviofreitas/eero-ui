<!--
  TableViewSwitch

  The three-way table view switch (app.css `.segmented-icon`): Detailed, Compact and List, as
  icon buttons named "Detailed view", "Compact view" and "List view", with `aria-pressed`.

  - Detailed: 44 px rows, every visible column, secondary lines under the name.
  - Compact: 36 px rows, one line per cell, secondary lines hidden.
  - List: each row is a stacked item; the other columns become labelled facts.

  The choice is remembered per table in local storage (`datatable:<tableId>:view`). With no
  stored choice the default is List below 768 px and Detailed otherwise. DataTable renders this
  switch itself; render it on its own (with `bind:view`) only to place it somewhere else, such as
  a card header, with DataTable's `showViewSwitch={false}` and `bind:view`.
-->
<script module lang="ts">
	import type { IconName } from '#lib/icons/paths.js';

	export type TableView = 'detailed' | 'compact' | 'list';

	export const TABLE_VIEWS: { id: TableView; label: string; icon: IconName }[] = [
		{ id: 'detailed', label: 'Detailed view', icon: 'view-detailed' },
		{ id: 'compact', label: 'Compact view', icon: 'view-compact' },
		{ id: 'list', label: 'List view', icon: 'view-list' }
	];

	/**
	 * A view switch shows from this many rows; smaller tables look alike in every view. Lives here
	 * (re-exported by DataTable) so a page that places the switch itself can apply the same rule
	 * without loading DataTable.
	 */
	export const VIEW_SWITCH_MIN_ROWS = 4;

	/** Viewports narrower than this default to List. */
	export const LIST_VIEW_BELOW = 768;

	export function tableViewStorageKey(tableId: string): string {
		return `datatable:${tableId}:view`;
	}

	function isTableView(value: unknown): value is TableView {
		return value === 'detailed' || value === 'compact' || value === 'list';
	}

	/** List below 768 px, Detailed otherwise (Detailed when there is no window). */
	export function defaultTableView(): TableView {
		if (typeof window === 'undefined') return 'detailed';
		return window.innerWidth < LIST_VIEW_BELOW ? 'list' : 'detailed';
	}

	/** The stored view for this table, or the default for the current viewport. */
	export function loadTableView(tableId: string): TableView {
		try {
			const stored = localStorage.getItem(tableViewStorageKey(tableId));
			if (isTableView(stored)) return stored;
		} catch {
			// Storage unavailable (private mode, disabled): fall back to the default.
		}
		return defaultTableView();
	}

	export function saveTableView(tableId: string, view: TableView): void {
		try {
			localStorage.setItem(tableViewStorageKey(tableId), view);
		} catch {
			// Storage unavailable: the choice lasts for this page only.
		}
	}
</script>

<script lang="ts">
	import SegmentedControl from './SegmentedControl.svelte';

	interface Props {
		/** The current view. Bindable; defaults to the stored or viewport default. */
		view?: TableView;
		/** Table id: when given, every change is saved for that table. */
		tableId?: string;
		/** Accessible name of the group, e.g. "View for Devices". */
		label?: string;
		onChange?: (view: TableView) => void;
		class?: string;
	}

	let {
		tableId,
		view = $bindable(tableId ? loadTableView(tableId) : defaultTableView()),
		label = 'Table view',
		onChange,
		class: className
	}: Props = $props();

	function select(next: TableView) {
		view = next;
		if (tableId) saveTableView(tableId, next);
		onChange?.(next);
	}
</script>

<SegmentedControl
	items={TABLE_VIEWS}
	value={view}
	onChange={select}
	{label}
	iconOnly
	class={['table-views', className].filter(Boolean).join(' ')}
/>
