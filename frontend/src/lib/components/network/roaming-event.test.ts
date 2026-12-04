/**
 * Tests for roamingEventStyle: each roaming event type has its own label and badge tone
 * (Move info, Disconnect warning, Reconnect success); unknown types are humanised and neutral.
 */

import { describe, it, expect } from 'vitest';
import { roamingEventStyle } from './roaming-event.js';

describe('roamingEventStyle', () => {
	it('maps each known event type to its label and tone', () => {
		expect(roamingEventStyle('move')).toEqual({ label: 'Move', tone: 'info' });
		expect(roamingEventStyle('disconnect')).toEqual({ label: 'Disconnect', tone: 'warning' });
		expect(roamingEventStyle('reconnect')).toEqual({ label: 'Reconnect', tone: 'success' });
	});

	it('ignores case and surrounding space', () => {
		expect(roamingEventStyle(' MOVE ')).toEqual({ label: 'Move', tone: 'info' });
	});

	it('never uses danger for a roaming event', () => {
		for (const type of ['move', 'disconnect', 'reconnect', 'other']) {
			expect(roamingEventStyle(type).tone).not.toBe('danger');
		}
	});

	it('humanises an unknown type and keeps it neutral', () => {
		expect(roamingEventStyle('band_change')).toEqual({ label: 'Band change', tone: 'neutral' });
		expect(roamingEventStyle('')).toEqual({ label: '—', tone: 'neutral' });
		expect(roamingEventStyle(null)).toEqual({ label: '—', tone: 'neutral' });
		expect(roamingEventStyle('constructor')).toEqual({ label: 'Constructor', tone: 'neutral' });
	});
});
