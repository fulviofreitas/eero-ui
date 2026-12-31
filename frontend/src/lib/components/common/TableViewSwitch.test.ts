import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import TableViewSwitch, {
	defaultTableView,
	loadTableView,
	tableViewStorageKey
} from './TableViewSwitch.svelte';

function setWidth(width: number) {
	Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

describe('TableViewSwitch', () => {
	const originalWidth = window.innerWidth;

	beforeEach(() => {
		localStorage.clear();
		setWidth(1280);
	});

	afterEach(() => {
		setWidth(originalWidth);
		vi.restoreAllMocks();
	});

	it('renders three icon buttons named Detailed, Compact and List view in a labelled group', () => {
		render(TableViewSwitch, { props: { label: 'View for Devices' } });
		expect(screen.getByRole('group', { name: 'View for Devices' })).toHaveClass(
			'segmented',
			'segmented-icon',
			'table-views'
		);
		for (const name of ['Detailed view', 'Compact view', 'List view']) {
			expect(screen.getByRole('button', { name })).toBeInTheDocument();
		}
	});

	it('defaults to Detailed from 768 px and List below it', () => {
		setWidth(1024);
		expect(defaultTableView()).toBe('detailed');
		setWidth(768);
		expect(defaultTableView()).toBe('detailed');
		setWidth(767);
		expect(defaultTableView()).toBe('list');
	});

	it('marks the default view pressed on a narrow viewport', () => {
		setWidth(390);
		render(TableViewSwitch, { props: { tableId: 'narrow' } });
		expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		expect(screen.getByRole('button', { name: 'Detailed view' })).toHaveAttribute(
			'aria-pressed',
			'false'
		);
	});

	it('switches view on click and reports the change', async () => {
		const onChange = vi.fn();
		render(TableViewSwitch, { props: { tableId: 'devices', onChange } });
		expect(screen.getByRole('button', { name: 'Detailed view' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await fireEvent.click(screen.getByRole('button', { name: 'Compact view' }));
		expect(onChange).toHaveBeenCalledWith('compact');
		expect(screen.getByRole('button', { name: 'Compact view' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		expect(screen.getByRole('button', { name: 'Detailed view' })).toHaveAttribute(
			'aria-pressed',
			'false'
		);
	});

	it('persists the choice per table and restores it on the next mount', async () => {
		const first = render(TableViewSwitch, { props: { tableId: 'eeros' } });
		await fireEvent.click(screen.getByRole('button', { name: 'List view' }));
		expect(localStorage.getItem(tableViewStorageKey('eeros'))).toBe('list');
		first.unmount();

		render(TableViewSwitch, { props: { tableId: 'eeros' } });
		expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		// Another table keeps its own default.
		expect(loadTableView('profiles')).toBe('detailed');
	});

	it('ignores an invalid stored value and survives unavailable storage', () => {
		localStorage.setItem(tableViewStorageKey('broken'), 'grid');
		expect(loadTableView('broken')).toBe('detailed');

		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('denied');
		});
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('denied');
		});
		expect(loadTableView('any')).toBe('detailed');
		render(TableViewSwitch, { props: { tableId: 'any' } });
		expect(() =>
			fireEvent.click(screen.getByRole('button', { name: 'Compact view' }))
		).not.toThrow();
	});
});
