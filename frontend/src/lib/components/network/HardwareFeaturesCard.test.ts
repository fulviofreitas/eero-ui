/**
 * Tests for HardwareFeaturesCard.
 *
 * Coverage:
 * - feature and integration values are a dot plus a text label: "On" / "Linked" success,
 *   "Off" / "Not linked" neutral
 * - an unknown value renders one em dash, with no status
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import type { NetworkDetail } from '$api/types';
import HardwareFeaturesCard from './HardwareFeaturesCard.svelte';

const network = {
	id: 'network-123',
	device_count: 12,
	eero_count: 3,
	wpa3: true,
	band_steering: false,
	ipv6_upstream: true,
	sqm: false,
	upnp: true,
	thread: false,
	backup_internet_enabled: false,
	power_saving: true,
	amazon_account_linked: true,
	alexa_skill: false,
	homekit: { enabled: true }
} as unknown as NetworkDetail;

describe('HardwareFeaturesCard', () => {
	it('shows feature and integration states as a coloured dot plus a text label', () => {
		render(HardwareFeaturesCard, { props: { network } });

		const value = (term: string) =>
			screen
				.getByText(term, { selector: 'dt, dt a' })
				.closest('div')!
				.querySelector('dd')!
				.textContent!.trim();
		expect(value('WPA3')).toBe('On');
		expect(value('Band steering')).toBe('Off');
		expect(value('Amazon account')).toBe('Linked');
		expect(value('Alexa skill')).toBe('Not linked');
		expect(value('HomeKit')).toBe('On');

		const status = (term: string) =>
			screen.getByText(term, { selector: 'dt, dt a' }).closest('div')!.querySelector('.status');
		expect(status('WPA3')).toHaveClass('status-success');
		expect(status('Band steering')).toHaveClass('status-neutral');
		expect(status('Amazon account')).toHaveClass('status-success');
		expect(status('Alexa skill')).toHaveClass('status-neutral');
		expect(status('WPA3')!.querySelector('.dot')).not.toBeNull();
	});

	it('renders an unknown value as one em dash, with no status', () => {
		render(HardwareFeaturesCard, {
			props: { network: { ...network, sqm: null } as unknown as NetworkDetail }
		});
		const row = screen.getByText('SQM', { selector: 'dt, dt a' }).closest('div')!;
		expect(row.querySelector('dd')!.textContent!.trim()).toBe('—');
		expect(row.querySelector('.status')).toBeNull();
	});
});
