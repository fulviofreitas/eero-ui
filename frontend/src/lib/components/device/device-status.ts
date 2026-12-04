/** One humanised status per device: blocked, then paused, then connected or offline. */
export function deviceStatus(device: { blocked: boolean; paused: boolean; connected: boolean }): {
	status: 'blocked' | 'paused' | 'connected' | 'offline';
	label: string;
} {
	if (device.blocked) return { status: 'blocked', label: 'Blocked' };
	if (device.paused) return { status: 'paused', label: 'Paused' };
	if (device.connected) return { status: 'connected', label: 'Connected' };
	return { status: 'offline', label: 'Offline' };
}
