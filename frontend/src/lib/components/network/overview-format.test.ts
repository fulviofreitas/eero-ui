import { describe, it, expect } from 'vitest';
import { notificationSetting } from './overview-format';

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
