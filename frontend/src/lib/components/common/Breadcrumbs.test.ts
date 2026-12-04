import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import Breadcrumbs from './Breadcrumbs.svelte';

describe('Breadcrumbs', () => {
	const items = [
		{ label: 'Inventory' },
		{ label: 'Devices', href: '/devices' },
		{ label: 'MacBook Pro' }
	];

	it('renders a nav landmark named "Breadcrumb" with an ordered list', () => {
		render(Breadcrumbs, { props: { items } });
		const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
		expect(within(nav).getAllByRole('listitem')).toHaveLength(3);
	});

	it('links parents with an href and renders the others as text', () => {
		render(Breadcrumbs, { props: { items } });
		expect(screen.getByRole('link', { name: 'Devices' })).toHaveAttribute('href', '/devices');
		expect(screen.queryByRole('link', { name: 'Inventory' })).toBeNull();
	});

	it('marks the last item as the current page and does not link it', () => {
		render(Breadcrumbs, { props: { items } });
		const current = screen.getByText('MacBook Pro');
		expect(current).toHaveAttribute('aria-current', 'page');
		expect(screen.queryByRole('link', { name: 'MacBook Pro' })).toBeNull();
	});

	it('keeps separators out of the accessibility tree', () => {
		const { container } = render(Breadcrumbs, { props: { items } });
		const seps = container.querySelectorAll('.crumb-sep');
		expect(seps).toHaveLength(2);
		seps.forEach((sep) => expect(sep).toHaveAttribute('aria-hidden', 'true'));
	});

	it('renders nothing for an empty list', () => {
		const { container } = render(Breadcrumbs, { props: { items: [] } });
		expect(container.querySelector('nav')).toBeNull();
	});
});
