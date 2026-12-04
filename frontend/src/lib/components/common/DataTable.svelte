<!--
  DataTable

  The one data table (app.css sections 14 and 14b). It scrolls sideways inside its card, its
  header row is sticky only from 1280 px, and it offers three views through TableViewSwitch:
  Detailed, Compact and List (default List below 768 px, remembered per table under
  `datatable:<id>:view`; the switch shows only from four rows). Views change presentation only: columns, sort, selection and row
  activation work the same in all three. In List, the header row stays in the DOM for screen
  readers, every cell carries its column label (`data-l`), and sort moves to a "Sort by" select.
  The primary column (the column marked `primary`, else the first) leads each list item; a
  column marked `actions` (or keyed `actions`) sits at its end.

  Background:
  Generic, keyboard-accessible table extracted from DeviceList.svelte's hand-rolled
  `<th on:click>` sorting (11 sortable headers, mouse-only, no `tabindex`/`aria-sort`/keydown).
  Applied fresh to the eeros, profiles and
  profile-devices tables, which had no sort/column-visibility at all.

  Sort is a controlled/uncontrolled hybrid: pass `sortBy`/`sortDirection`/`onSort` to drive it
  from an external store (as DeviceList does, to stay in sync with its search/filter pipeline);
  omit them and DataTable manages its own sort state, using each sortable column's `accessor`.
  Either way, DataTable performs the actual sort — a caller-driven `sortBy` only changes *whose
  state* is authoritative, not who does the comparison.

  `body` is an escape hatch: if supplied, DataTable renders it instead of its own `<tbody>`,
  handing back the already-sorted rows and the resolved visible columns. DeviceList uses it to
  slot in a virtual-scrolling body (VirtualBody) without changing this component's public API
  or adding a virtual-list dependency.

  Two more caller hooks, added for DeviceList and kept generic:
  - `rowClass(row)`: DataTable owns the default `<tr>`, so this is the only way for a caller to
    apply row-state classes (blocked/offline/selected dimming, etc.) — only consulted when `body`
    is not supplied; style the returned classes with `:global(...)` in the caller.
  - `onVisibleColumnsChange(visible)`: fires whenever the resolved visible-column set changes
    (including on mount). Column visibility is otherwise private to DataTable; this lets a caller
    mirror it, e.g. to suppress a value shown as a fallback sub-label elsewhere once its own
    column is visible.
-->
<script module lang="ts">
	import type { Snippet } from 'svelte';
	import { VIEW_SWITCH_MIN_ROWS as MIN_ROWS_FOR_VIEW_SWITCH } from './TableViewSwitch.svelte';

	export type SortDirection = 'ascending' | 'descending' | 'none';

	export interface DataTableColumn<T> {
		key: string;
		header: string;
		sortable?: boolean;
		/** Cannot be hidden via the column-visibility toggle. */
		required?: boolean;
		/** Initial visibility (ignored for `required` columns, which are always visible). */
		visible?: boolean;
		width?: string;
		align?: 'left' | 'right' | 'center';
		/** Plain value used both for the default sort comparator and, absent `render`, display. */
		accessor?: (row: T) => string | number | null | undefined;
		render?: Snippet<[T]>;
		/** Leads the row in List view (default: the first visible column). */
		primary?: boolean;
		/** Row actions cell: right-aligned, unlabelled in List view. Implied by key `actions`. */
		actions?: boolean;
	}

	/** The view switch shows from this many rows; smaller tables look alike in every view. */
	export const VIEW_SWITCH_MIN_ROWS = MIN_ROWS_FOR_VIEW_SWITCH;

	/** Key of the column that leads each row in List view. */
	export function primaryColumnKey<T>(columns: DataTableColumn<T>[]): string | undefined {
		return (columns.find((c) => c.primary) ?? columns.find((c) => !isActionsColumn(c)))?.key;
	}

	export function isActionsColumn<T>(col: DataTableColumn<T>): boolean {
		return col.actions ?? col.key === 'actions';
	}
</script>

<script lang="ts" generics="T">
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import { SvelteSet } from 'svelte/reactivity';
	import EmptyState from './EmptyState.svelte';
	import Skeleton from './Skeleton.svelte';
	import Button from './Button.svelte';
	import TableViewSwitch, { loadTableView, type TableView } from './TableViewSwitch.svelte';
	import { flipDuration } from '#lib/motion.js';

	interface Props {
		/** Stable identifier for this table; keys its stored column visibility and view. */
		id: string;
		/** Accessible name of the table and its view switch, e.g. "Devices". */
		label?: string;
		/** Current view (bindable). Defaults to the stored choice, else the viewport default. */
		view?: TableView;
		/**
		 * Render the view switch in the table toolbar (default). Turn off to place it elsewhere.
		 * The switch only appears from `VIEW_SWITCH_MIN_ROWS` rows: on an empty or 1-3 row table
		 * the three views look alike, so the control is noise there.
		 */
		showViewSwitch?: boolean;
		columns: DataTableColumn<T>[];
		rows: T[];
		getRowId: (row: T) => string;
		loading?: boolean;
		emptyTitle?: string;
		emptyDescription?: string;
		sortBy?: string | null;
		sortDirection?: SortDirection;
		onSort?: (key: string | null, direction: SortDirection) => void;
		selectable?: boolean;
		selected?: Set<string>;
		onSelectionChange?: (selected: Set<string>) => void;
		/** Header row sticks under the top bar while the page scrolls (from 1280 px only). */
		stickyHeader?: boolean;
		stickyActionsColumn?: boolean;
		showColumnToggle?: boolean;
		skeletonRows?: number;
		body?: Snippet<[{ rows: T[]; columns: DataTableColumn<T>[] }]>;
		/**
		 * Per-row class string, e.g. for status-based dimming/highlighting (blocked, offline,
		 * selected). DataTable owns the `<tr>` in its default body, so callers have no other way
		 * to reach it. Only consulted when `body` is not supplied. Return value is applied as-is
		 * to `class` — compose your own classes and style them with `:global(...)` in the caller.
		 */
		rowClass?: (row: T) => string | undefined;
		/**
		 * Whole-row activation (e.g. navigate to a detail page), replacing the mouse-only
		 * `<tr on:click>` pattern in the pre-DataTable eeros/profiles tables. Unlike that pattern,
		 * this is keyboard-accessible: the row gets `role="button"`, `tabindex="0"` and an
		 * Enter/Space handler for free. Only consulted when `body` is not supplied.
		 */
		onRowClick?: (row: T) => void;
		/**
		 * Fired whenever the resolved visible-column set changes (including on mount). Column
		 * visibility is otherwise private to DataTable; this lets a caller mirror it — e.g. to
		 * avoid showing a value both in its own column and as a fallback sub-label elsewhere when
		 * that column is already visible (see DeviceList's name column).
		 */
		onVisibleColumnsChange?: (visible: Set<string>) => void;
		/**
		 * When true, DataTable's own body renders without `animate:flip` on re-sort/re-filter.
		 * Defaults to false (flip enabled). This is the seam for a future virtualized body:
		 * a virtual-scrolling list recycles DOM nodes across unrelated rows, so animating a
		 * "move" on those nodes would visually flip the wrong rows. Only consulted when `body` is
		 * not supplied - a caller-supplied `body` owns its own animation strategy.
		 */
		virtualized?: boolean;
	}

	let {
		id,
		label,
		view = $bindable(loadTableView(id)),
		showViewSwitch = true,
		columns,
		rows,
		getRowId,
		loading = false,
		emptyTitle = 'No data',
		emptyDescription,
		sortBy = undefined,
		sortDirection = undefined,
		onSort,
		selectable = false,
		selected = undefined,
		onSelectionChange,
		stickyHeader = true,
		stickyActionsColumn = false,
		showColumnToggle = true,
		skeletonRows = 5,
		body,
		rowClass,
		onRowClick,
		onVisibleColumnsChange,
		virtualized = false
	}: Props = $props();

	// Empty and 1-3 row tables look the same in every view: no switch there. The remembered
	// view still applies, so a table that grows past the threshold keeps the user's choice.
	const viewSwitchVisible = $derived(showViewSwitch && rows.length >= VIEW_SWITCH_MIN_ROWS);

	function handleRowKeydown(event: KeyboardEvent, row: T) {
		if (!onRowClick) return;
		if (event.key !== 'Enter' && event.key !== ' ') return;
		event.preventDefault();
		onRowClick(row);
	}

	const storageKey = $derived(`datatable:${id}:columns`);

	function loadVisibility(): Record<string, boolean> {
		const defaults: Record<string, boolean> = {};
		for (const col of columns) defaults[col.key] = col.required ? true : (col.visible ?? true);

		if (typeof localStorage === 'undefined') return defaults;
		try {
			const stored = localStorage.getItem(storageKey);
			if (!stored) return defaults;
			const parsed = JSON.parse(stored) as Record<string, boolean>;
			return { ...defaults, ...parsed };
		} catch {
			return defaults;
		}
	}

	let columnVisibility: Record<string, boolean> = $state(loadVisibility());
	let columnMenuOpen = $state(false);

	function persistVisibility() {
		if (typeof localStorage === 'undefined') return;
		try {
			localStorage.setItem(storageKey, JSON.stringify(columnVisibility));
		} catch {
			// Storage can be unavailable (private mode quota, etc.) — visibility just won't persist.
		}
	}

	function toggleColumnVisibility(col: DataTableColumn<T>) {
		if (col.required) return;
		columnVisibility = { ...columnVisibility, [col.key]: !columnVisibility[col.key] };
		persistVisibility();
	}

	const visibleColumns = $derived(columns.filter((c) => columnVisibility[c.key] !== false));
	const optionalColumns = $derived(columns.filter((c) => !c.required));

	$effect(() => {
		onVisibleColumnsChange?.(new Set(visibleColumns.map((c) => c.key)));
	});

	// --- Sort ---------------------------------------------------------------

	let internalSortBy: string | null = $state(null);
	let internalSortDirection: SortDirection = $state('none');

	const activeSortBy = $derived(sortBy !== undefined ? sortBy : internalSortBy);
	const activeSortDirection = $derived(
		sortDirection !== undefined ? sortDirection : internalSortDirection
	);

	function ariaSortFor(col: DataTableColumn<T>): SortDirection | undefined {
		if (!col.sortable) return undefined;
		return activeSortBy === col.key ? activeSortDirection : 'none';
	}

	function handleSort(col: DataTableColumn<T>) {
		if (!col.sortable) return;

		let nextDirection: SortDirection;
		if (activeSortBy !== col.key) {
			nextDirection = 'ascending';
		} else if (activeSortDirection === 'ascending') {
			nextDirection = 'descending';
		} else if (activeSortDirection === 'descending') {
			nextDirection = 'none';
		} else {
			nextDirection = 'ascending';
		}
		const nextKey = nextDirection === 'none' ? null : col.key;

		if (sortBy === undefined) {
			internalSortBy = nextKey;
			internalSortDirection = nextDirection;
		}
		onSort?.(nextKey, nextDirection);
		announceSort(nextKey, nextDirection);
	}

	// Polite status text for sort changes the user makes (never for the initial order).
	let sortAnnouncement = $state('');

	function announceSort(key: string | null, direction: SortDirection) {
		const col = key ? columns.find((c) => c.key === key) : undefined;
		sortAnnouncement =
			col && direction !== 'none' ? `Sorted by ${col.header}, ${direction}` : 'Default order';
	}

	// List view hides the header row visually, so sort moves to a select. Its value is
	// "<key>:<direction>", or "" for the unsorted order.
	const sortableColumns = $derived(visibleColumns.filter((c) => c.sortable));
	const sortSelectValue = $derived(
		activeSortBy && activeSortDirection !== 'none' ? `${activeSortBy}:${activeSortDirection}` : ''
	);

	function handleSortSelect(value: string) {
		const [key, direction] = value.split(':') as [string, SortDirection | undefined];
		const nextKey = value === '' ? null : key;
		const nextDirection: SortDirection = value === '' ? 'none' : (direction ?? 'ascending');
		if (sortBy === undefined) {
			internalSortBy = nextKey;
			internalSortDirection = nextDirection;
		}
		onSort?.(nextKey, nextDirection);
		announceSort(nextKey, nextDirection);
	}

	const primaryKey = $derived(primaryColumnKey(visibleColumns));

	const sortedRows = $derived.by(() => {
		if (!activeSortBy || activeSortDirection === 'none') return rows;
		const col = columns.find((c) => c.key === activeSortBy);
		if (!col?.accessor) return rows;
		const dir = activeSortDirection === 'ascending' ? 1 : -1;
		return [...rows].sort((a, b) => {
			const av = col.accessor!(a);
			const bv = col.accessor!(b);
			if (av == null && bv == null) return 0;
			if (av == null) return 1;
			if (bv == null) return -1;
			if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
			return String(av).localeCompare(String(bv)) * dir;
		});
	});

	// --- Selection -----------------------------------------------------------

	let internalSelected: Set<string> = $state(new Set());
	// Row ID, not positional index: sortedRows is re-derived on every filter/sort change, so a
	// remembered index would silently point at a different row (or nothing) after that. Resolving
	// both endpoints from the *current* sortedRows at click time keeps the range correct even when
	// the set of visible rows has changed between the two shift-clicks.
	let lastClickedId: string | null = null;

	const activeSelected = $derived(selected !== undefined ? selected : internalSelected);
	const allSelected = $derived(
		sortedRows.length > 0 && sortedRows.every((r) => activeSelected.has(getRowId(r)))
	);

	function commitSelection(next: Set<string>) {
		if (selected === undefined) internalSelected = next;
		onSelectionChange?.(next);
	}

	function toggleRow(row: T, index: number, shiftKey: boolean) {
		const rid = getRowId(row);
		const next = new SvelteSet(activeSelected);

		const lastIndex =
			lastClickedId !== null ? sortedRows.findIndex((r) => getRowId(r) === lastClickedId) : -1;

		if (shiftKey && lastIndex !== -1) {
			const shouldSelect = !next.has(rid);
			const [start, end] = [Math.min(lastIndex, index), Math.max(lastIndex, index)];
			for (let i = start; i <= end; i++) {
				const id = getRowId(sortedRows[i]);
				if (shouldSelect) next.add(id);
				else next.delete(id);
			}
		} else if (next.has(rid)) {
			next.delete(rid);
		} else {
			next.add(rid);
		}

		lastClickedId = rid;
		commitSelection(next);
	}

	function toggleSelectAll() {
		if (allSelected) {
			commitSelection(new Set());
		} else {
			commitSelection(new Set(sortedRows.map((r) => getRowId(r))));
		}
	}

	function cellValue(col: DataTableColumn<T>, row: T): string {
		const value = col.accessor?.(row);
		return value === null || value === undefined ? '' : String(value);
	}

	// --- Column menu: outside click + Escape close (never mouseleave-only) -------------------

	let columnMenuEl: HTMLDivElement | undefined = $state();
	let columnToggleEl: HTMLDivElement | undefined = $state();

	// Bug-fix follow-up (6.0.0): Svelte 5 flushes DOM updates synchronously at the end of the
	// button's click handler, so by the time this listener ran for the SAME click the menu
	// already existed and the click target (the toggle button) was outside it - the menu closed
	// in the very event that opened it. jsdom did not reproduce this, real browsers did. Treat
	// the whole `.column-toggle` wrapper (button + menu) as "inside", and listen on pointerdown
	// so a click that starts outside closes the menu before any inner button fires.
	function handleWindowClick(event: Event) {
		if (!columnMenuOpen) return;
		const target = event.target as Node | null;
		if (target && columnToggleEl?.contains(target)) return;
		columnMenuOpen = false;
	}

	function columnTrigger(): HTMLButtonElement | null | undefined {
		return columnToggleEl?.querySelector<HTMLButtonElement>(':scope > button');
	}

	function handleWindowKeydown(event: KeyboardEvent) {
		if (!columnMenuOpen || event.key !== 'Escape') return;
		columnMenuOpen = false;
		// Escape returns focus to the trigger, so keyboard users are not dropped on <body>.
		columnTrigger()?.focus();
	}

	// Opening the menu moves focus to its first checkbox that can change.
	$effect(() => {
		if (!columnMenuOpen || !columnMenuEl) return;
		columnMenuEl.querySelector<HTMLInputElement>('input:not(:disabled)')?.focus();
	});

	// --- Sticky header: only when the table fits its card ---------------------------------
	// From 1280 px the header row sticks under the top bar, which needs the wrapper to clip
	// rather than scroll sideways. A table wider than its card keeps its sideways scroll and a
	// static header instead, so no column is ever cut off.
	let wrapEl: HTMLDivElement | undefined = $state();
	let overflowing = $state(false);

	$effect(() => {
		const wrap = wrapEl;
		// Re-observe when the table element itself may have been replaced.
		void [sortedRows.length === 0, loading, view, visibleColumns.length];
		if (!wrap || typeof ResizeObserver === 'undefined') return;
		const measure = () => {
			const table = wrap.querySelector('table');
			overflowing = !!table && table.offsetWidth > wrap.clientWidth + 1;
		};
		const observer = new ResizeObserver(measure);
		observer.observe(wrap);
		const table = wrap.querySelector('table');
		if (table) observer.observe(table);
		measure();
		return () => observer.disconnect();
	});

	onMount(() => {
		document.addEventListener('pointerdown', handleWindowClick);
		document.addEventListener('keydown', handleWindowKeydown);
		return () => {
			document.removeEventListener('pointerdown', handleWindowClick);
			document.removeEventListener('keydown', handleWindowKeydown);
		};
	});
</script>

{#snippet sortSelect()}
	<label class="list-sort">
		<span class="sr-only">Sort by</span>
		<select
			class="select select-sm select-auto"
			value={sortSelectValue}
			onchange={(e) => handleSortSelect(e.currentTarget.value)}
		>
			<option value="">Default order</option>
			{#each sortableColumns as col (col.key)}
				<option value="{col.key}:ascending">{col.header}, ascending</option>
				<option value="{col.key}:descending">{col.header}, descending</option>
			{/each}
		</select>
	</label>
{/snippet}

{#if (showColumnToggle && optionalColumns.length > 0) || viewSwitchVisible || (view === 'list' && (sortableColumns.length > 0 || selectable))}
	<div class="data-table-toolbar">
		{#if view === 'list' && selectable && sortedRows.length > 0}
			<!-- The header row is visually hidden in List view, so select-all lives here. -->
			<label class="check list-select-all">
				<input type="checkbox" checked={allSelected} onchange={toggleSelectAll} />
				<span>Select all</span>
			</label>
		{/if}
		{#if view === 'list' && sortableColumns.length > 0}
			{@render sortSelect()}
		{/if}
		{#if showColumnToggle && optionalColumns.length > 0}
			<div class="column-toggle" bind:this={columnToggleEl}>
				<Button
					variant="secondary"
					size="sm"
					icon="columns"
					aria-expanded={columnMenuOpen}
					aria-controls={`${id}-columns-menu`}
					onclick={() => (columnMenuOpen = !columnMenuOpen)}
				>
					Columns
				</Button>
				{#if columnMenuOpen}
					<div
						class="menu column-menu"
						id={`${id}-columns-menu`}
						role="group"
						aria-label="Visible columns"
						bind:this={columnMenuEl}
					>
						{#each columns as col (col.key)}
							<label class="menu-item check">
								<input
									type="checkbox"
									checked={columnVisibility[col.key] !== false}
									disabled={col.required}
									onchange={() => toggleColumnVisibility(col)}
								/>
								<span>{col.header}</span>
							</label>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
		{#if viewSwitchVisible}
			<TableViewSwitch bind:view tableId={id} label={label ? `View for ${label}` : 'Table view'} />
		{/if}
	</div>
{/if}

<div
	bind:this={wrapEl}
	class="table-wrap table-wrapper"
	class:sticky-page={stickyHeader && !virtualized && !overflowing}
	class:virtualized-scroll={virtualized && !!body}
	data-view={view}
>
	{#if loading && rows.length === 0}
		<div class="table-skeleton">
			<Skeleton variant="table-rows" rows={skeletonRows} columns={visibleColumns.length} />
		</div>
	{:else if sortedRows.length === 0}
		<EmptyState title={emptyTitle} description={emptyDescription} />
	{:else}
		<table class="table data-table" aria-label={label}>
			<thead>
				<tr>
					{#if selectable}
						<th class="select-col">
							<!-- In List view the header row is visually hidden: keep focusable controls
							     out of it (select-all and sort move to the toolbar). -->
							{#if view !== 'list'}
								<input
									type="checkbox"
									checked={allSelected}
									onchange={toggleSelectAll}
									aria-label="Select all rows"
								/>
							{:else}
								<span class="sr-only">Select</span>
							{/if}
						</th>
					{/if}
					{#each visibleColumns as col, colIndex (col.key)}
						<th
							role="columnheader"
							aria-sort={ariaSortFor(col)}
							style:width={col.width}
							class:align-right={col.align === 'right'}
							class:align-center={col.align === 'center'}
							class:sticky-actions={stickyActionsColumn && colIndex === visibleColumns.length - 1}
						>
							{#if col.sortable && view !== 'list'}
								<button type="button" onclick={() => handleSort(col)}>
									{col.header}
									{#if activeSortBy === col.key && activeSortDirection !== 'none'}
										<span class="sort-indicator" aria-hidden="true">
											{activeSortDirection === 'ascending' ? '↑' : '↓'}
										</span>
									{/if}
								</button>
							{:else}
								{col.header}
							{/if}
						</th>
					{/each}
				</tr>
			</thead>
			{#if body}
				{@render body({ rows: sortedRows, columns: visibleColumns })}
			{:else}
				<tbody>
					{#each sortedRows as row, index (getRowId(row))}
						<tr
							class={rowClass?.(row)}
							role={onRowClick ? 'button' : undefined}
							tabindex={onRowClick ? 0 : undefined}
							onclick={onRowClick ? () => onRowClick(row) : undefined}
							onkeydown={onRowClick ? (e) => handleRowKeydown(e, row) : undefined}
							animate:flip={{ duration: virtualized ? 0 : flipDuration(200) }}
						>
							{#if selectable}
								<td class="select-col is-check">
									<input
										type="checkbox"
										checked={activeSelected.has(getRowId(row))}
										onclick={(e) => toggleRow(row, index, (e as MouseEvent).shiftKey)}
										aria-label={`Select row ${getRowId(row)}`}
									/>
								</td>
							{/if}
							{#each visibleColumns as col, colIndex (col.key)}
								<td
									data-col={col.key}
									data-l={col.header}
									class:is-primary={col.key === primaryKey}
									class:actions={isActionsColumn(col)}
									class:align-right={col.align === 'right'}
									class:align-center={col.align === 'center'}
									class:sticky-actions={stickyActionsColumn &&
										colIndex === visibleColumns.length - 1}
								>
									{#if col.render}
										{@render col.render(row)}
									{:else}
										{cellValue(col, row)}
									{/if}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			{/if}
		</table>
	{/if}
</div>
<div class="sr-only" role="status" aria-live="polite">{sortAnnouncement}</div>

<style>
	.data-table-toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: var(--space-2);
		margin-bottom: var(--space-2);
	}

	.column-toggle {
		position: relative;
	}

	.list-select-all {
		margin-right: auto;
	}

	.column-menu {
		position: absolute;
		top: calc(100% + var(--space-1));
		right: 0;
		z-index: var(--z-dropdown);
	}

	/* Only set when both `virtualized` and a caller-supplied `body` are present: VirtualBody
	   finds this element via `closest('.table-wrapper')` and uses it as its scroll container, so
	   it gets a bounded height and its own vertical scroll (the header sticks inside it). */
	.table-wrapper.virtualized-scroll {
		max-height: 70vh;
		overflow-y: auto;
	}

	.table-skeleton {
		padding: var(--space-4);
	}

	.data-table {
		min-width: max-content;
	}

	[data-view='list'] .data-table {
		min-width: 0;
	}

	.data-table tbody tr[role='button'] {
		cursor: pointer;
	}

	.sort-indicator {
		font-size: var(--text-xs);
	}

	.select-col {
		width: 40px;
		text-align: center;
	}

	.select-col input {
		width: 16px;
		height: 16px;
		cursor: pointer;
	}

	.align-right {
		text-align: right;
	}

	.align-center {
		text-align: center;
	}

	.sticky-actions {
		position: sticky;
		right: 0;
		background-color: var(--color-bg-surface);
		z-index: var(--z-base);
	}

	/* On a narrow viewport a pinned actions column eats too much width; let it scroll. */
	@media (max-width: 480px) {
		.sticky-actions {
			position: static;
		}
	}
</style>
