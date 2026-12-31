/**
 * Tests for PremiumDnsCard ("Security & filtering").
 *
 * Coverage:
 * - read-only values read like every other read-only row: plain "On" / "Off" text (no status
 *   dot) and one em dash for a missing provider
 * - nothing renders without premium DNS data
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import type { NetworkDetail } from '$api/types';
import PremiumDnsCard from './PremiumDnsCard.svelte';

function network(premiumDns: NetworkDetail['premium_dns']): NetworkDetail {
	return { id: 'network-123', premium_dns: premiumDns } as unknown as NetworkDetail;
}

describe('PremiumDnsCard', () => {
	it('shows plain On / Off values and an em dash for a missing provider', () => {
		const { container } = render(PremiumDnsCard, {
			props: {
				network: network({
					dns_policies_enabled: false,
					dns_provider: '',
					dns_policies: { block_malware: true, ad_block: false }
				})
			}
		});

		const value = (term: string) =>
			screen.getByText(term, { selector: 'dt' }).nextElementSibling!.textContent!.trim();
		expect(value('DNS provider')).toBe('—');
		expect(value('Policies')).toBe('Off');
		expect(value('Block malware')).toBe('On');
		expect(value('Ad blocking')).toBe('Off');
		expect(container.querySelector('.status, .dot')).toBeNull();
	});

	it('renders nothing without premium DNS data', () => {
		const { container } = render(PremiumDnsCard, { props: { network: network(null) } });
		expect(container.querySelector('.card')).toBeNull();
	});
});
