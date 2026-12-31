/**
 * Tests for OverviewCard.
 *
 * Coverage:
 * - network facts and the internet connection read as one key/value list, with no eyebrow
 *   sub-headings
 */

import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/svelte';
import type { NetworkDetail } from '$api/types';
import OverviewCard from './OverviewCard.svelte';

const network = {
	id: 'network-123',
	name: 'Home',
	status: 'online',
	owner: 'Alex',
	public_ip: '203.0.113.5',
	gateway_ip: '192.168.4.1',
	wan_type: 'dhcp',
	gateway: 'eero-1',
	isp_name: 'Example ISP',
	ip_settings: { double_nat: false }
} as unknown as NetworkDetail;

describe('OverviewCard', () => {
	it('renders one key/value list without eyebrow sub-headings', () => {
		const { container } = render(OverviewCard, { props: { network } });

		expect(container.querySelectorAll('dl.kv')).toHaveLength(1);
		expect(container.querySelector('.t-eyebrow')).toBeNull();
		expect(container.querySelectorAll('h3')).toHaveLength(0);
		const terms = Array.from(container.querySelectorAll('dt')).map((dt) => dt.textContent?.trim());
		expect(terms).toEqual(
			expect.arrayContaining(['Name', 'Status', 'Owner', 'Public IP', 'Double NAT', 'ISP'])
		);
	});
});
