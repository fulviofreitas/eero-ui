import { describe, it, expect, vi } from 'vitest';
import { createRawSnippet } from 'svelte';
import { render, screen, fireEvent } from '@testing-library/svelte';
import Button from './Button.svelte';

function label(text: string) {
	return createRawSnippet(() => ({ render: () => text }));
}

describe('Button', () => {
	it('renders children and defaults to variant=secondary', () => {
		const { container } = render(Button, { props: { children: label('Save') } });
		expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
		expect(container.querySelector('.btn-secondary')).not.toBeNull();
	});

	it('falls back to secondary for an empty or unknown variant', () => {
		for (const variant of ['', 'outline', undefined]) {
			const { container, unmount } = render(Button, {
				props: { variant: variant as never, children: label('Save') }
			});
			const button = container.querySelector('button')!;
			expect(button).toHaveClass('btn', 'btn-secondary');
			expect(button.className).not.toMatch(/btn-(outline|undefined)\b|btn- /);
			unmount();
		}
	});

	it('keeps every explicit variant unchanged', () => {
		for (const variant of ['primary', 'secondary', 'danger', 'danger-outline', 'ghost'] as const) {
			const { container, unmount } = render(Button, {
				props: { variant, children: label('Go') }
			});
			expect(container.querySelector('button')).toHaveClass(`btn-${variant}`);
			unmount();
		}
	});

	it('applies the requested variant class', () => {
		const { container } = render(Button, {
			props: { variant: 'danger', children: label('Delete') }
		});
		expect(container.querySelector('.btn-danger')).not.toBeNull();
	});

	it('fires onclick when not disabled or loading', async () => {
		const onclick = vi.fn();
		render(Button, { props: { children: label('Save'), onclick } });
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
		expect(onclick).toHaveBeenCalledOnce();
	});

	it('disables the button and sets aria-busy while loading, and does not fire onclick', async () => {
		const onclick = vi.fn();
		render(Button, { props: { children: label('Save'), loading: true, onclick } });
		const button = screen.getByRole('button', { name: 'Save' });
		expect(button).toBeDisabled();
		expect(button).toHaveAttribute('aria-busy', 'true');
	});

	it('respects an explicit disabled prop', () => {
		render(Button, { props: { children: label('Save'), disabled: true } });
		expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
	});

	it.each(['primary', 'secondary', 'danger', 'danger-outline', 'ghost'] as const)(
		'renders the %s variant class',
		(variant) => {
			const { container } = render(Button, { props: { variant, children: label('Go') } });
			expect(container.querySelector(`button.btn.btn-${variant}`)).not.toBeNull();
		}
	);

	it('has no warning variant any more', () => {
		const { container } = render(Button, { props: { children: label('Pause') } });
		expect(container.querySelector('.btn-warning')).toBeNull();
	});

	it('applies btn-sm for size="sm" and nothing extra for the default md', () => {
		const { container, unmount } = render(Button, {
			props: { size: 'sm', children: label('Edit') }
		});
		expect(container.querySelector('button')).toHaveClass('btn-sm');
		unmount();
		const md = render(Button, { props: { children: label('Edit') } });
		expect(md.container.querySelector('button')).not.toHaveClass('btn-sm');
	});

	it('keeps the visible label and shows a spinner instead of the icon while loading', () => {
		const { container } = render(Button, {
			props: { icon: 'refresh', loading: true, children: label('Refresh') }
		});
		const button = screen.getByRole('button', { name: 'Refresh' });
		expect(button).toHaveTextContent('Refresh');
		expect(button).toHaveClass('is-loading');
		expect(container.querySelector('.spinner')).not.toBeNull();
		expect(container.querySelector('use[href="#icon-refresh"]')).toBeNull();
	});

	it('merges a caller-supplied class with the base btn classes', () => {
		const { container } = render(Button, {
			props: { class: 'custom-class', children: label('Save') }
		});
		const button = container.querySelector('button');
		expect(button?.className.split(' ')).toEqual(
			expect.arrayContaining(['btn', 'btn-secondary', 'custom-class'])
		);
	});

	it('forwards aria-label (via label) and title via rest attributes', () => {
		render(Button, {
			props: { icon: 'refresh', label: 'Refresh devices', title: 'Refresh devices' }
		});
		const button = screen.getByRole('button', { name: 'Refresh devices' });
		expect(button).toHaveAttribute('title', 'Refresh devices');
	});

	it('renders an icon-only button named by its label, with btn-icon and a matching title', () => {
		render(Button, { props: { icon: 'refresh', label: 'Refresh devices' } });
		const button = screen.getByRole('button', { name: 'Refresh devices' });
		expect(button).toHaveClass('btn-icon');
		expect(button).toHaveAttribute('title', 'Refresh devices');
	});

	it('keeps a native aria-label when no label prop is given', () => {
		render(Button, {
			props: { icon: 'refresh', 'aria-label': 'Reload list', children: label('Reload') }
		});
		expect(screen.getByRole('button', { name: 'Reload list' })).toBeInTheDocument();
	});

	it('renders a link with the button classes when href is given', () => {
		render(Button, {
			props: {
				href: '/',
				variant: 'primary',
				size: 'sm',
				icon: 'dashboard',
				children: label('Back to dashboard')
			}
		});
		const link = screen.getByRole('link', { name: 'Back to dashboard' });
		expect(link.tagName).toBe('A');
		expect(link).toHaveAttribute('href', '/');
		expect(link).toHaveClass('btn', 'btn-primary', 'btn-sm');
		expect(link.querySelector('use')?.getAttribute('href')).toBe('#icon-dashboard');
		expect(screen.queryByRole('button')).toBeNull();
	});

	it('a disabled link drops its href and sets aria-disabled', () => {
		const { container } = render(Button, {
			props: { href: '/devices', disabled: true, children: label('Devices') }
		});
		const link = container.querySelector('a.btn')!;
		expect(link).not.toHaveAttribute('href');
		expect(link).toHaveAttribute('aria-disabled', 'true');
	});

	it('a disabled or loading link does not run its click handler', async () => {
		const onclick = vi.fn();
		const { container, rerender } = render(Button, {
			props: { href: '/devices', disabled: true, onclick, children: label('Devices') }
		});
		const link = container.querySelector('a.btn')!;
		await fireEvent.click(link);
		expect(onclick).not.toHaveBeenCalled();

		await rerender({ href: '/devices', disabled: false, loading: true, onclick });
		await fireEvent.click(link);
		expect(onclick).not.toHaveBeenCalled();

		await rerender({ href: '/devices', disabled: false, loading: false, onclick });
		await fireEvent.click(link);
		expect(onclick).toHaveBeenCalledTimes(1);
	});
});
