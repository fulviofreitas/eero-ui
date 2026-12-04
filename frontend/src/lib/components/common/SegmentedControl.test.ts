import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import SegmentedControl from './SegmentedControl.svelte';

const items = [
	{ id: 'all', label: 'All', count: 12 },
	{ id: 'online', label: 'Online', count: 9 },
	{ id: 'offline', label: 'Offline', count: 3 }
];

describe('SegmentedControl', () => {
	it('renders a labelled group of toggle buttons', () => {
		render(SegmentedControl, {
			props: { items, value: 'all', onChange: vi.fn(), label: 'Filter by status' }
		});
		const group = screen.getByRole('group', { name: 'Filter by status' });
		expect(group).toHaveClass('segmented');
		expect(screen.getAllByRole('button')).toHaveLength(3);
	});

	it('marks only the selected item with aria-pressed="true"', () => {
		render(SegmentedControl, {
			props: { items, value: 'online', onChange: vi.fn(), label: 'Status' }
		});
		expect(screen.getByRole('button', { name: /Online/ })).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByRole('button', { name: /All/ })).toHaveAttribute('aria-pressed', 'false');
		expect(screen.getByRole('button', { name: /Offline/ })).toHaveAttribute(
			'aria-pressed',
			'false'
		);
	});

	it('shows optional counts', () => {
		const { container } = render(SegmentedControl, {
			props: { items, value: 'all', onChange: vi.fn(), label: 'Status' }
		});
		const counts = [...container.querySelectorAll('.count')].map((c) => c.textContent);
		expect(counts).toEqual(['12', '9', '3']);
	});

	it('calls onChange with the clicked id, and not for the already-selected item', async () => {
		const onChange = vi.fn();
		render(SegmentedControl, { props: { items, value: 'all', onChange, label: 'Status' } });
		await fireEvent.click(screen.getByRole('button', { name: /All/ }));
		expect(onChange).not.toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('button', { name: /Offline/ }));
		expect(onChange).toHaveBeenCalledWith('offline');
	});

	it('names icon-only buttons by their label', () => {
		const { container } = render(SegmentedControl, {
			props: {
				items: [
					{ id: 'grid', label: 'Grid view', icon: 'grid' },
					{ id: 'list', label: 'List view', icon: 'list' }
				],
				value: 'grid',
				onChange: vi.fn(),
				label: 'View',
				iconOnly: true
			}
		});
		expect(container.querySelector('.segmented-icon')).not.toBeNull();
		expect(screen.getByRole('button', { name: 'Grid view' })).toHaveAttribute('title', 'Grid view');
		expect(screen.getByRole('button', { name: 'List view' })).not.toHaveTextContent('List view');
	});
});
