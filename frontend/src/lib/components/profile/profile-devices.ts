/**
 * Unique devices of a profile.
 *
 * A profile's device list from the eero API can hold the same device more than once (and
 * offline or historical entries), so its raw length can exceed the network's device total
 * ("Household 198" on a 136-device network). Every count and list of a profile's devices goes
 * through here: one entry per device, keyed by MAC, else URL, else id. When a device appears
 * twice, the connected entry wins, so the row shows its current state.
 */
import type { ProfileDevice, ProfileSummary } from '$api/types';

function deviceKey(device: ProfileDevice): string | null {
	if (device.mac) return `mac:${device.mac.toLowerCase()}`;
	if (device.url) return `url:${device.url}`;
	if (device.id) return `id:${device.id}`;
	return null;
}

export function uniqueProfileDevices(devices: ProfileDevice[] | null | undefined): ProfileDevice[] {
	const byKey = new Map<string, ProfileDevice>();
	const unkeyed: ProfileDevice[] = [];
	for (const device of devices ?? []) {
		const key = deviceKey(device);
		if (key === null) {
			unkeyed.push(device);
			continue;
		}
		const seen = byKey.get(key);
		if (!seen || (!seen.connected && device.connected)) byKey.set(key, device);
	}
	return [...byKey.values(), ...unkeyed];
}

/** Number of unique devices in a profile, from its device list, else its device ids. */
export function profileDeviceCount(
	profile: Pick<ProfileSummary, 'devices' | 'device_ids' | 'device_count'>
): number {
	if (profile.devices && profile.devices.length > 0) {
		return uniqueProfileDevices(profile.devices).length;
	}
	if (profile.device_ids && profile.device_ids.length > 0) {
		return new Set(profile.device_ids).size;
	}
	return profile.device_count ?? 0;
}

/** Unique devices of a profile that are connected and not paused. */
export function profileOnlineCount(profile: Pick<ProfileSummary, 'devices'>): number {
	return uniqueProfileDevices(profile.devices).filter((d) => d.connected && !d.paused).length;
}
