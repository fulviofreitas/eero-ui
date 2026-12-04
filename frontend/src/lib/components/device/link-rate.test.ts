import { describe, it, expect } from 'vitest';
import { formatLinkRate, parseLinkRateMbps } from './link-rate';

describe('link rates', () => {
	it('reads the eero "MBit/s" text as Mbps', () => {
		expect(parseLinkRateMbps('72.2 MBit/s')).toBe(72.2);
		expect(formatLinkRate('72.2 MBit/s')).toBe('72.2 Mbps');
		expect(formatLinkRate('866.7 MBit/s VHT-MCS 9 80MHz short GI')).toBe('867 Mbps');
		expect(formatLinkRate('6.0 MBit/s')).toBe('6 Mbps');
	});

	it('converts other units to Mbps', () => {
		expect(formatLinkRate('1.2 Gbit/s')).toBe('1200 Mbps');
		expect(formatLinkRate('500 kbit/s')).toBe('0.5 Mbps');
		expect(formatLinkRate('144 Mbps')).toBe('144 Mbps');
	});

	it('shows an em dash when empty and keeps unreadable text as it is', () => {
		expect(formatLinkRate(null)).toBe('—');
		expect(formatLinkRate('')).toBe('—');
		expect(formatLinkRate('unknown')).toBe('unknown');
		expect(parseLinkRateMbps('unknown')).toBeNull();
	});
});
