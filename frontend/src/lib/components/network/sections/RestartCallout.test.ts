import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import RestartCallout from './RestartCallout.svelte';

describe('RestartCallout', () => {
	it('says only some settings restart, and points at the tag that marks them', () => {
		render(RestartCallout, { props: { eeroCount: 3 } });
		const note = screen.getByRole('note');
		expect(note).toHaveTextContent('Some settings in this section restart every eero');
		expect(note).toHaveTextContent('marked “Restarts network” and ask before applying');
		expect(note).toHaveTextContent('All 3 eeros restart');
		expect(note).toHaveTextContent('for a short time');
		expect(note).not.toHaveTextContent('Changes in this section restart every eero');
	});

	it('falls back to "Every eero restarts" without a count', () => {
		render(RestartCallout);
		expect(screen.getByRole('note')).toHaveTextContent('Every eero restarts');
	});
});
