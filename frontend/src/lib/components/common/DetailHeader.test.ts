import { describe, it, expect } from 'vitest';
import { createRawSnippet } from 'svelte';
import { render, screen } from '@testing-library/svelte';
import DetailHeader from './DetailHeader.svelte';

function textSnippet(markup: string) {
	return createRawSnippet(() => ({ render: () => markup }));
}

describe('DetailHeader', () => {
	it('no longer renders a back link (breadcrumbs replace it), though backHref is accepted', () => {
		render(DetailHeader, {
			props: { backHref: '/devices', backLabel: 'Back to devices', title: 'MacBook Pro' }
		});
		expect(screen.queryByRole('link')).toBeNull();
		expect(screen.queryByText(/back to/i)).toBeNull();
	});

	it('renders through the shared page header', () => {
		const { container } = render(DetailHeader, {
			props: { backHref: '/devices', title: 'MacBook Pro', subtitle: 'Laptop' }
		});
		expect(container.querySelector('header.page-header h1.t-page-title')).not.toBeNull();
		expect(container.querySelector('.page-header .t-meta')).toHaveTextContent('Laptop');
	});

	it('renders the title as an h1 and optional subtitle', () => {
		render(DetailHeader, {
			props: { backHref: '/devices', title: 'MacBook Pro', subtitle: 'AA:BB:CC:DD:EE:FF' }
		});
		expect(screen.getByRole('heading', { level: 1, name: 'MacBook Pro' })).toBeInTheDocument();
		expect(screen.getByText('AA:BB:CC:DD:EE:FF')).toBeInTheDocument();
	});

	it('renders the status and actions snippets', () => {
		render(DetailHeader, {
			props: {
				backHref: '/devices',
				title: 'MacBook Pro',
				status: textSnippet('<span>Online</span>'),
				actions: textSnippet('<button>Rename</button>')
			}
		});
		expect(screen.getByText('Online')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Rename' })).toBeInTheDocument();
	});
});
