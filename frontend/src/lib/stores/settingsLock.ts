/**
 * Shared per-network "applying" lock for settings-class writes.
 *
 * Settings-class writes (a PUT to the network `settings` link - DNS,
 * network rename, and friends) are writes that are proven or assumed to
 * reboot every eero on the network. Each of these follows the same
 * pessimistic pattern: the restart is stated before the write (a blocking
 * danger dialog, or inline notes in the rename dialog), a per-network
 * "applying" flag while the request is in flight, a static "applying" state
 * afterwards (no polling - the mesh is rebooting and the browser itself may
 * be offline), and never two settings writes in flight for the same network
 * at once.
 *
 * `dns.ts` and `networks.ts` (network rename) both need this same lock
 * keyed by network id, so it lives here rather than being duplicated or
 * living inside just one of the two stores.
 */

import { readonly, writable, type Readable } from 'svelte/store';

/** Network ids currently applying a settings-class write. */
const applyingNetworkIds = writable<Set<string>>(new Set());

/**
 * Read-only view of the network ids currently applying a settings-class
 * write, for status surfaces (the top bar's "Applying…" badge). The lock
 * itself is only ever taken and released by `withSettingsLock`.
 */
export const applyingNetworks: Readable<ReadonlySet<string>> = readonly(applyingNetworkIds);

/**
 * Run `fn` under the per-network settings lock, throwing if a settings-class
 * write is already in flight for this network rather than queuing or
 * clobbering it - "never two settings writes in one Save".
 */
export async function withSettingsLock<T>(networkId: string, fn: () => Promise<T>): Promise<T> {
	let alreadyApplying = false;
	applyingNetworkIds.update((ids) => {
		if (ids.has(networkId)) {
			alreadyApplying = true;
			return ids;
		}
		const next = new Set(ids);
		next.add(networkId);
		return next;
	});

	if (alreadyApplying) {
		throw new Error('A settings change is already being applied to this network.');
	}

	try {
		return await fn();
	} finally {
		applyingNetworkIds.update((ids) => {
			const next = new Set(ids);
			next.delete(networkId);
			return next;
		});
	}
}

/**
 * Test-only: clears every held lock. `withSettingsLock` has no public
 * "release" - a lock is only ever released by the `finally` inside the
 * function that acquired it - so a test that asserts on lock contention
 * needs a way to reset state between cases without waiting out a real
 * in-flight write.
 */
export function resetSettingsLock(): void {
	applyingNetworkIds.set(new Set());
}
