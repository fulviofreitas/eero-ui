/**
 * Profile Schedules Store
 *
 * A profile's scheduled pauses (phase-6.0-revamp.md § 7 WP7, family 1):
 * `GET/POST/DELETE /profiles/{id}/schedules`, `PUT/DELETE
 * /profiles/{id}/schedules/{schedule_id}`, `POST /profiles/{id}/bedtime`.
 *
 * The list itself is a verified read. Create/delete/clear/bedtime are
 * verified upstream (eero-api 8.4.4) and no longer gated server-side;
 * `update` stays unverified and behind `EERO_DASHBOARD_EXPERIMENTAL_WRITES`.
 * All writes are pessimistic (no optimistic flip - the UI shows a
 * per-row/per-action `applying` state and waits for the read-back) and never
 * retried (`client.ts` passes `retries: 0`). Days are capitalised
 * (`Monday`..`Sunday`) end to end; incoming days are normalised
 * case-insensitively. This store only performs the write and refreshes the
 * list; the caller refreshes the profile itself (its `schedule` array is the
 * source of truth).
 */

import { writable } from 'svelte/store';
import { api } from '$api/client';
import { normalizeScheduleDays } from '#lib/utils/schedule-days.js';
import type {
	BedtimeCreateRequest,
	ProfileSchedule,
	ScheduleCreateRequest,
	ScheduleUpdateRequest
} from '$api/types';

interface ProfileSchedulesState {
	schedules: ProfileSchedule[];
	loading: boolean;
	/** True while any write is in flight - pessimistic, shared per profile. */
	applying: boolean;
	error: string | null;
}

const initialState: ProfileSchedulesState = {
	schedules: [],
	loading: false,
	applying: false,
	error: null
};

function createProfileSchedulesStore() {
	const { subscribe, set, update } = writable<ProfileSchedulesState>(initialState);

	return {
		subscribe,

		async fetch(profileId: string): Promise<void> {
			update((s) => ({ ...s, loading: true, error: null }));
			try {
				const fetched = await api.profiles.getSchedules(profileId);
				// Old cached/lowercase data must still tick the right day boxes.
				const schedules = fetched.map((sch) => ({ ...sch, days: normalizeScheduleDays(sch.days) }));
				update((s) => ({ ...s, schedules, loading: false }));
			} catch (error) {
				update((s) => ({
					...s,
					loading: false,
					error: error instanceof Error ? error.message : 'Failed to load schedules'
				}));
			}
		},

		/** Create a scheduled pause. Pessimistic - re-fetches the list on success. */
		async create(profileId: string, body: ScheduleCreateRequest): Promise<void> {
			update((s) => ({ ...s, applying: true, error: null }));
			try {
				await api.profiles.createSchedule(profileId, body);
				await this.fetch(profileId);
			} finally {
				update((s) => ({ ...s, applying: false }));
			}
		},

		/** Update a scheduled pause. Pessimistic - re-fetches the list on success. */
		async update(
			profileId: string,
			scheduleId: string,
			body: ScheduleUpdateRequest
		): Promise<void> {
			update((s) => ({ ...s, applying: true, error: null }));
			try {
				await api.profiles.updateSchedule(profileId, scheduleId, body);
				await this.fetch(profileId);
			} finally {
				update((s) => ({ ...s, applying: false }));
			}
		},

		/** Delete a single scheduled pause. Pessimistic - re-fetches the list on success. */
		async remove(profileId: string, scheduleId: string): Promise<void> {
			update((s) => ({ ...s, applying: true, error: null }));
			try {
				await api.profiles.deleteSchedule(profileId, scheduleId);
				await this.fetch(profileId);
			} finally {
				update((s) => ({ ...s, applying: false }));
			}
		},

		/** Delete every scheduled pause. Pessimistic - re-fetches the list on success. */
		async clearAll(profileId: string): Promise<void> {
			update((s) => ({ ...s, applying: true, error: null }));
			try {
				await api.profiles.clearSchedules(profileId);
				await this.fetch(profileId);
			} finally {
				update((s) => ({ ...s, applying: false }));
			}
		},

		/** Bedtime quick-add. Pessimistic - re-fetches the list on success. */
		async createBedtime(profileId: string, body: BedtimeCreateRequest): Promise<void> {
			update((s) => ({ ...s, applying: true, error: null }));
			try {
				await api.profiles.createBedtime(profileId, body);
				await this.fetch(profileId);
			} finally {
				update((s) => ({ ...s, applying: false }));
			}
		},

		/** Clear store (e.g. on profile switch). */
		clear(): void {
			set(initialState);
		}
	};
}

export const profileSchedulesStore = createProfileSchedulesStore();
