import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/svelte';
import StatusBadge, { statusLabel, statusTone } from './StatusBadge.svelte';

describe('StatusBadge', () => {
	it('renders a badge with a dot and a Sentence case label', () => {
		const { container } = render(StatusBadge, { props: { status: 'connected' } });
		const badge = container.querySelector('.badge');
		expect(badge).toHaveClass('badge-success');
		expect(badge).toHaveTextContent('Connected');
		expect(badge?.querySelector('.dot')).toHaveAttribute('aria-hidden', 'true');
	});

	it('humanises raw enums', () => {
		expect(statusLabel('update_available')).toBe('Update available');
		expect(statusLabel('GREEN')).toBe('Online');
		expect(statusLabel('')).toBe('—');
	});

	it('maps statuses to tones', () => {
		expect(statusTone('online')).toBe('success');
		expect(statusTone('paused')).toBe('warning');
		expect(statusTone('blocked')).toBe('danger');
		expect(statusTone('offline')).toBe('neutral');
		expect(statusTone('something-else')).toBe('neutral');
	});

	it('renders an unknown, "None" or missing status neutral, never info blue', () => {
		for (const status of ['None', 'unknown', 'mystery_mode', '', null, undefined]) {
			expect(statusTone(status)).toBe('neutral');
			const { container, unmount } = render(StatusBadge, { props: { status } });
			const badge = container.querySelector('.badge');
			expect(badge).toHaveClass('badge-neutral');
			expect(badge).not.toHaveClass('badge-info');
			unmount();
		}
		expect(statusLabel(null)).toBe('—');
	});

	it('renders the plain status variant as dot plus text', () => {
		const { container } = render(StatusBadge, { props: { status: 'blocked', variant: 'status' } });
		const status = container.querySelector('.status');
		expect(status).toHaveClass('status-danger');
		expect(status).toHaveTextContent('Blocked');
		expect(container.querySelector('.badge')).toBeNull();
	});

	it('accepts a label and tone override', () => {
		const { container } = render(StatusBadge, {
			props: { status: 'x', label: 'Restarting…', tone: 'info' }
		});
		expect(container.querySelector('.badge-info')).toHaveTextContent('Restarting…');
	});
});
