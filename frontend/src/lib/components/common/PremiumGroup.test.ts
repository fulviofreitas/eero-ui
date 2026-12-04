import { describe, it, expect, beforeEach } from 'vitest';
import { createRawSnippet } from 'svelte';
import { render, screen } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import PremiumGroup from './PremiumGroup.svelte';
import { entitlementsStore } from '#lib/stores/entitlements.js';
import { server } from '../../../../tests/mocks/server';

const children = createRawSnippet(() => ({ render: () => '<p>Gated features</p>' }));

async function mockPremium(isPremium: boolean | null) {
	server.use(
		http.get('/api/networks/:networkId/entitlements', () =>
			HttpResponse.json({
				features: [],
				upsell_features: [],
				is_premium: isPremium,
				premium_status: null,
				capabilities: [],
				experimental_writes: false
			})
		)
	);
	await entitlementsStore.fetch('network-123');
}

describe('PremiumGroup', () => {
	beforeEach(() => entitlementsStore.clear());

	it('lays the features out in the grid with eero Plus', async () => {
		await mockPremium(true);
		const { container } = render(PremiumGroup, { props: { children } });

		expect(screen.getByText('Gated features')).toBeInTheDocument();
		expect(container.querySelector('.grid')).not.toBeNull();
		expect(container.querySelector('.locked-stack')).toBeNull();
	});

	it('stacks the locked rows in one card without eero Plus', async () => {
		await mockPremium(false);
		const { container } = render(PremiumGroup, { props: { children } });

		expect(container.querySelector('.card.locked-stack')).not.toBeNull();
		expect(container.querySelector('.grid')).toBeNull();
	});

	it('keeps the grid while the subscription status is unknown', async () => {
		await mockPremium(null);
		const { container } = render(PremiumGroup, { props: { children } });

		expect(container.querySelector('.grid')).not.toBeNull();
	});
});
