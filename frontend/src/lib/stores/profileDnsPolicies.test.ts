/**
 * Tests for the profile DNS policies (content categories) store.
 *
 * Coverage: fetch; setFilters success (read-back replaces filters);
 * `applied: false`; 409 `dns_policies_disabled` (flips the policy to
 * not-enabled and rejects); 403 `experimental_disabled` (rejects, policy kept).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import { profileDnsPoliciesStore } from './profileDnsPolicies';
import { ApiClientError } from '$api/client';
import { PROFILE_CONTENT_FILTER_FLAGS } from '$api/types';
import { server } from '../../../tests/mocks/server';

describe('profileDnsPoliciesStore', () => {
	beforeEach(() => {
		profileDnsPoliciesStore.clear();
	});

	it('fetch loads the policies', async () => {
		await profileDnsPoliciesStore.fetch('profile-1');

		const state = get(profileDnsPoliciesStore);
		expect(state.loading).toBe(false);
		expect(state.error).toBeNull();
		expect(state.policies?.profile_id).toBe('profile-1');
		expect(state.policies?.dns_policies_enabled).toBe(true);
		expect(Object.keys(state.policies!.filters)).toHaveLength(PROFILE_CONTENT_FILTER_FLAGS.length);
	});

	it('fetch records an error on failure', async () => {
		server.use(
			http.get('/api/profiles/:profileId/dns-policies', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		await profileDnsPoliciesStore.fetch('profile-1');

		const state = get(profileDnsPoliciesStore);
		expect(state.error).toBeTruthy();
		expect(state.policies).toBeNull();
		expect(state.loading).toBe(false);
	});

	it('a stale fetch for a previous profile does not overwrite a newer one', async () => {
		server.use(
			http.get('/api/profiles/:profileId/dns-policies', async ({ params }) => {
				if (params.profileId === 'slow') await new Promise((r) => setTimeout(r, 50));
				return HttpResponse.json({
					profile_id: params.profileId,
					filters: {},
					is_content_filters_set: null,
					dns_policies_enabled: true,
					capable: true,
					available_flags: []
				});
			})
		);

		const slow = profileDnsPoliciesStore.fetch('slow');
		await profileDnsPoliciesStore.fetch('fast');
		await slow;

		expect(get(profileDnsPoliciesStore).policies?.profile_id).toBe('fast');
	});

	describe('setFilters', () => {
		it('success stores the read-back filters and reports applied/changed', async () => {
			await profileDnsPoliciesStore.fetch('profile-1');

			const promise = profileDnsPoliciesStore.setFilters('profile-1', {
				block_gaming_content: true
			});
			expect(get(profileDnsPoliciesStore).applying).toBe(true);
			const outcome = await promise;

			expect(outcome).toEqual({ applied: true, changed: true });
			const state = get(profileDnsPoliciesStore);
			expect(state.applying).toBe(false);
			expect(state.policies?.filters.block_gaming_content).toBe(true);
			expect(state.lastResult).toEqual({ applied: true, changed: true });
		});

		it('sends the filters in the request body', async () => {
			let body: unknown;
			server.use(
				http.put('/api/profiles/:profileId/content-filters', async ({ request }) => {
					body = await request.json();
					return HttpResponse.json({ success: true, changed: false, applied: true, filters: {} });
				})
			);

			await profileDnsPoliciesStore.setFilters('profile-1', { safe_search_enabled: false });

			expect(body).toEqual({ filters: { safe_search_enabled: false } });
		});

		it('applied:false keeps the read-back (unchanged) filters and records the result', async () => {
			await profileDnsPoliciesStore.fetch('profile-1');
			const before = get(profileDnsPoliciesStore).policies!.filters;
			server.use(
				http.put('/api/profiles/:profileId/content-filters', () =>
					HttpResponse.json({ success: true, changed: true, applied: false, filters: before })
				)
			);

			const outcome = await profileDnsPoliciesStore.setFilters('profile-1', {
				block_gaming_content: true
			});

			expect(outcome).toEqual({ applied: false, changed: true });
			const state = get(profileDnsPoliciesStore);
			expect(state.lastResult).toEqual({ applied: false, changed: true });
			expect(state.policies?.filters.block_gaming_content).toBe(false);
			expect(state.applying).toBe(false);
		});

		it('409 dns_policies_disabled flips the policy to not-enabled and rejects', async () => {
			await profileDnsPoliciesStore.fetch('profile-1');
			server.use(
				http.put('/api/profiles/:profileId/content-filters', () =>
					HttpResponse.json(
						{ detail: 'DNS policies are not enabled.', type: 'dns_policies_disabled' },
						{ status: 409 }
					)
				)
			);

			const err = await profileDnsPoliciesStore
				.setFilters('profile-1', { block_gaming_content: true })
				.catch((e: unknown) => e);

			expect(err).toBeInstanceOf(ApiClientError);
			expect((err as ApiClientError).type).toBe('dns_policies_disabled');
			const state = get(profileDnsPoliciesStore);
			expect(state.policies?.dns_policies_enabled).toBe(false);
			expect(state.applying).toBe(false);
			expect(state.lastResult).toBeNull();
		});

		it('403 experimental_disabled rejects and leaves the policy untouched', async () => {
			await profileDnsPoliciesStore.fetch('profile-1');
			server.use(
				http.put('/api/profiles/:profileId/content-filters', () =>
					HttpResponse.json(
						{ detail: 'Experimental writes are disabled.', type: 'experimental_disabled' },
						{ status: 403 }
					)
				)
			);

			const err = await profileDnsPoliciesStore
				.setFilters('profile-1', { block_gaming_content: true })
				.catch((e: unknown) => e);

			expect(err).toBeInstanceOf(ApiClientError);
			expect((err as ApiClientError).status).toBe(403);
			const state = get(profileDnsPoliciesStore);
			expect(state.policies?.dns_policies_enabled).toBe(true);
			expect(state.policies?.filters.block_gaming_content).toBe(false);
			expect(state.applying).toBe(false);
		});
	});
});
