import { describe, it, expect } from 'vitest';
import { createRawSnippet } from 'svelte';
import { render, screen } from '@testing-library/svelte';
import Card from './Card.svelte';

function snippet(markup: string) {
	return createRawSnippet(() => ({ render: () => markup }));
}

describe('Card', () => {
	it('renders children', () => {
		render(Card, { props: { children: snippet('<p>Body content</p>') } });
		expect(screen.getByText('Body content')).toBeInTheDocument();
	});

	it('renders an optional title', () => {
		render(Card, { props: { title: 'Network', children: snippet('<p>x</p>') } });
		expect(screen.getByRole('heading', { name: 'Network' })).toBeInTheDocument();
	});

	it('omits the header entirely when no title or actions are given', () => {
		const { container } = render(Card, { props: { children: snippet('<p>x</p>') } });
		expect(container.querySelector('.card-header')).toBeNull();
	});

	it('renders the title as an h2 by default, labelling the card section', () => {
		render(Card, { props: { title: 'Network', children: snippet('<p>x</p>') } });
		const heading = screen.getByRole('heading', { level: 2, name: 'Network' });
		expect(heading).toHaveClass('t-card-title');
		expect(screen.getByRole('region', { name: 'Network' })).toBeInTheDocument();
	});

	it('renders the title as an h3 when level=3', () => {
		render(Card, { props: { title: 'Radios', level: 3, children: snippet('<p>x</p>') } });
		expect(screen.getByRole('heading', { level: 3, name: 'Radios' })).toBeInTheDocument();
		expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
	});

	it('renders meta, actions and footer in the card anatomy', () => {
		const { container } = render(Card, {
			props: {
				title: 'Devices',
				meta: '42 connected',
				actions: snippet('<button>Refresh</button>'),
				footer: snippet('<button>View all</button>'),
				children: snippet('<p>x</p>')
			}
		});
		expect(container.querySelector('.card-header .t-meta')).toHaveTextContent('42 connected');
		expect(container.querySelector('.card-header .card-actions')).toHaveTextContent('Refresh');
		expect(container.querySelector('.card-footer')).toHaveTextContent('View all');
	});

	it('renders a flush body for flush (and for the older padding="none")', () => {
		const flush = render(Card, { props: { flush: true, children: snippet('<p>x</p>') } });
		expect(flush.container.querySelector('.card-body.flush')).not.toBeNull();
		flush.unmount();
		const legacy = render(Card, { props: { padding: 'none', children: snippet('<p>x</p>') } });
		expect(legacy.container.querySelector('.card-body.flush')).not.toBeNull();
	});

	it('applies the danger variant', () => {
		const { container } = render(Card, {
			props: { title: 'Danger zone', danger: true, children: snippet('<p>x</p>') }
		});
		expect(container.querySelector('.card.card-danger')).not.toBeNull();
	});
});
