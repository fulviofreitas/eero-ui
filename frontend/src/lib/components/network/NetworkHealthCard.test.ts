/**
 * Tests for NetworkHealthCard.
 *
 * Coverage:
 * - nested health groups read as plain rows ("Internet", "ISP up", "eero network"), no eyebrow
 *   sub-headings
 * - nothing renders for an empty health object
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import NetworkHealthCard from './NetworkHealthCard.svelte';

describe('NetworkHealthCard', () => {
	it('renders nested groups as plain rows without eyebrow sub-headings', () => {
		const { container } = render(NetworkHealthCard, {
			props: {
				health: {
					internet: { status: 'connected', isp_up: true },
					eero_network: { status: 'connected' }
				}
			}
		});

		const terms = Array.from(container.querySelectorAll('dt')).map((dt) => dt.textContent?.trim());
		expect(terms).toEqual(['Internet', 'ISP up', 'eero network']);
		expect(container.querySelector('.t-eyebrow')).toBeNull();
		expect(container.querySelectorAll('h3')).toHaveLength(0);

		const value = (term: string) =>
			screen.getByText(term, { selector: 'dt' }).nextElementSibling!.textContent!.trim();
		expect(value('Internet')).toBe('Connected');
		expect(value('ISP up')).toBe('Yes');
	});

	it('renders nothing for an empty health object', () => {
		const { container } = render(NetworkHealthCard, { props: { health: {} } });
		expect(container.querySelector('.card')).toBeNull();
	});
});
