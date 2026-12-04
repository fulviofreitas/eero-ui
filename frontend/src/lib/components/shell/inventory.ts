/**
 * Eero and profile lists for the shell: sidebar counts, breadcrumb names and the command
 * palette's Eeros/Profiles groups. Eeros and profiles have no app-wide store, so the shell keeps
 * one small read-only cache here, loaded once per selected network and cleared on sign-out.
 * Pages that change an eero or profile name, or add or remove a profile, call `refresh()` after
 * the write succeeds so the sidebar counts, breadcrumbs and palette stay current.
 * Devices come from `devicesStore`.
 */

import { writable, get } from 'svelte/store';
import { api } from '$api/client';
import type { EeroSummary, ProfileSummary } from '$api/types';

export interface ShellInventory {
	networkId: string | null;
	eeros: EeroSummary[] | null;
	profiles: ProfileSummary[] | null;
}

const initial: ShellInventory = { networkId: null, eeros: null, profiles: null };

function createShellInventory() {
	const store = writable<ShellInventory>(initial);
	let pending: { networkId: string; promise: Promise<void> } | null = null;

	return {
		subscribe: store.subscribe,

		/**
		 * Load both lists for `networkId`. A repeat call for the network already loaded (or
		 * loading) is a no-op unless `force` is set; a forced load also asks the backend to skip
		 * its cache. Failures leave the list `null` (unknown).
		 */
		load(networkId: string, force = false): Promise<void> {
			const current = get(store);
			if (!force && current.networkId === networkId && current.eeros && current.profiles) {
				return Promise.resolve();
			}
			if (!force && pending?.networkId === networkId) return pending.promise;

			if (current.networkId !== networkId) store.set({ ...initial, networkId });

			const promise = Promise.allSettled([api.eeros.list(force), api.profiles.list(force)]).then(
				([eeros, profiles]) => {
					if (pending?.promise !== promise) return;
					pending = null;
					store.update((s) =>
						s.networkId !== networkId
							? s
							: {
									networkId,
									eeros: eeros.status === 'fulfilled' ? eeros.value : s.eeros,
									profiles: profiles.status === 'fulfilled' ? profiles.value : s.profiles
								}
					);
				}
			);
			pending = { networkId, promise };
			return promise;
		},

		/**
		 * Reload both lists for the network already cached, after a write changed a name or a
		 * count. A no-op when nothing is cached yet.
		 */
		refresh(): Promise<void> {
			const { networkId } = get(store);
			return networkId ? this.load(networkId, true) : Promise.resolve();
		},

		clear(): void {
			pending = null;
			store.set(initial);
		}
	};
}

export const shellInventory = createShellInventory();
