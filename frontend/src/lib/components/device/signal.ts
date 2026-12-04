/** Wi-Fi signal (RSSI in dBm) as a four-bar `.signal` level plus a word. */

export interface SignalQuality {
	level: 1 | 2 | 3 | 4;
	label: 'Excellent' | 'Good' | 'Fair' | 'Weak';
}

export function signalQuality(dbm: number): SignalQuality {
	if (dbm >= -50) return { level: 4, label: 'Excellent' };
	if (dbm >= -60) return { level: 3, label: 'Good' };
	if (dbm >= -70) return { level: 2, label: 'Fair' };
	return { level: 1, label: 'Weak' };
}

/** "5GHz" → "5 GHz". */
export function bandLabel(frequency: string | null | undefined): string | null {
	return frequency ? frequency.replace(/\s*GHz$/i, ' GHz') : null;
}
