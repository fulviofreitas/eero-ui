import { describe, it, expect } from 'vitest';
import { notificationSetting, onOffState } from './overview-format';

describe('notificationSetting', () => {
	it('maps known eero keys to a human label with a short description', () => {
		expect(notificationSetting('device.new')).toEqual({
			label: 'New device joins',
			help: 'A device joins this network for the first time.'
		});
		expect(notificationSetting('network.scheduledupdate.earlynotification').label).toBe(
			'Scheduled update: early notice'
		);
		expect(notificationSetting('network.scheduledupdate.latenotification').label).toBe(
			'Scheduled update: final notice'
		);
		expect(notificationSetting('premium.activity.weeklyReport').label).toBe(
			'Weekly activity report'
		);
	});

	it('matches known keys whatever their case or separator', () => {
		expect(notificationSetting('Device.new').label).toBe('New device joins');
		expect(notificationSetting('device_connected').label).toBe('Device connects');
		expect(notificationSetting('DEVICE-DISCONNECTED').label).toBe('Device disconnects');
	});

	it('humanises unknown keys: split on separators and camelCase, sentence case', () => {
		expect(notificationSetting('premium.activity.monthlyReport')).toEqual({
			label: 'Premium activity monthly report'
		});
		expect(notificationSetting('network.wifi_password.changed')).toEqual({
			label: 'Network Wi-Fi password changed'
		});
		expect(notificationSetting('EERO.firmware')).toEqual({ label: 'eero firmware' });
	});

	it('never returns an empty label', () => {
		expect(notificationSetting('...')).toEqual({ label: '—' });
	});
});

describe('onOffState', () => {
	it('is a success "On" and a neutral "Off"', () => {
		expect(onOffState(true)).toEqual({ label: 'On', tone: 'success' });
		expect(onOffState(false)).toEqual({ label: 'Off', tone: 'neutral' });
	});

	it('takes custom labels', () => {
		expect(onOffState(true, 'Linked', 'Not linked')).toEqual({ label: 'Linked', tone: 'success' });
		expect(onOffState(false, 'Linked', 'Not linked')).toEqual({
			label: 'Not linked',
			tone: 'neutral'
		});
	});

	it('gives null for an unknown value', () => {
		expect(onOffState(null)).toBeNull();
		expect(onOffState(undefined)).toBeNull();
	});
});
