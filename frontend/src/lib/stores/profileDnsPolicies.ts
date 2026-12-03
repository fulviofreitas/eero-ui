/**
 * Profile DNS Policies Store
 *
 * A profile's content-category flags (eero-api 8.5.x
 * PROFILE_CONTENT_FILTER_FLAGS): `GET /profiles/{id}/dns-policies` (ungated
 * read) and `PUT /profiles/{id}/content-filters`.
 *
 * The write is unverified AND uncharacterised (eero-api logs a warning; whether
 * it restarts nodes is unknown; with the DNS-policies subsystem off a 200 may
 * change nothing). It is pessimistic, gated server-side on
 * `EERO_DASHBOARD_EXPERIMENTAL_WRITES`, never retried, and the response's
 * read-back `filters` replace the stored ones. `lastResult.applied` records
 * whether the read-back actually shows the requested change.
 *
 * A 409 `dns_policies_disabled` marks the stored policy as not enabled, so the
 * card falls back to its informational state with no controls.
 */

import { writable } from 'svelte/store';
import { api, ApiClientError } from '$api/client';
import type { ProfileContentFilterFlag, ProfileDnsPolicies } from '$api/types';

interface ProfileDnsPoliciesState {
	policies: ProfileDnsPolicies | null;
	loading: boolean;
	/** True while the write is in flight - pessimistic. */
	applying: boolean;
	error: string | null;
	/** Outcome of the most recent successful write response, or null. */
	lastResult: { applied: boolean; changed: boolean } | null;
}

const initialState: ProfileDnsPoliciesState = {
	policies: null,
	loading: false,
	applying: false,
	error: null,
	lastResult: null
};

function createProfileDnsPoliciesStore() {
	const { subscribe, set, update } = writable<ProfileDnsPoliciesState>(initialState);
	// Guards against a slow fetch for a previous profile overwriting a newer one.
	let requestSeq = 0;

	return {
		subscribe,

		async fetch(profileId: string): Promise<void> {
			const seq = ++requestSeq;
			update((s) => ({ ...s, loading: true, error: null }));
			try {
				const policies = await api.profiles.getProfileDnsPolicies(profileId);
				if (seq !== requestSeq) return;
				update((s) => ({ ...s, policies, loading: false }));
			} catch (error) {
				if (seq !== requestSeq) return;
				update((s) => ({
					...s,
					loading: false,
					error: error instanceof Error ? error.message : 'Failed to load content categories'
				}));
			}
		},

		/**
		 * Set content-category flags. Pessimistic - stores the response's
		 * read-back filters. Rejects on 403/409/5xx; a 409
		 * `dns_policies_disabled` also flips the stored policy to not-enabled.
		 */
		async setFilters(
			profileId: string,
			filters: Partial<Record<ProfileContentFilterFlag, boolean>>
		): Promise<{ applied: boolean; changed: boolean }> {
			update((s) => ({ ...s, applying: true, lastResult: null }));
			try {
				const result = await api.profiles.setProfileContentFilters(profileId, filters);
				const outcome = { applied: result.applied, changed: result.changed };
				update((s) => ({
					...s,
					policies: s.policies ? { ...s.policies, filters: result.filters } : s.policies,
					lastResult: outcome
				}));
				return outcome;
			} catch (error) {
				if (error instanceof ApiClientError && error.type === 'dns_policies_disabled') {
					update((s) => ({
						...s,
						policies: s.policies ? { ...s.policies, dns_policies_enabled: false } : s.policies
					}));
				}
				throw error;
			} finally {
				update((s) => ({ ...s, applying: false }));
			}
		},

		/** Clear store (e.g. on profile switch / logout). */
		clear(): void {
			requestSeq++;
			set(initialState);
		}
	};
}

export const profileDnsPoliciesStore = createProfileDnsPoliciesStore();
