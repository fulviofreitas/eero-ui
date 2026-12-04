import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import ShortcutsHelp from './ShortcutsHelp.svelte';
import { shortcuts } from '#lib/shortcuts.js';

describe('ShortcutsHelp', () => {
	it('renders nothing when closed', () => {
		render(ShortcutsHelp, { props: { open: false } });
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('lists every shortcut from the shared shortcuts table when open', () => {
		render(ShortcutsHelp, { props: { open: true } });
		expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
		for (const shortcut of shortcuts) {
			expect(screen.getByText(shortcut.description)).toBeInTheDocument();
		}
	});

	it('shows a go-to sequence as one key then the other', () => {
		render(ShortcutsHelp, { props: { open: true } });
		const row = screen.getByText('Go to Devices').closest('li')!;
		expect(Array.from(row.querySelectorAll('kbd')).map((k) => k.textContent)).toEqual(['g', 'v']);
		expect(row).toHaveTextContent('then');
	});
});
