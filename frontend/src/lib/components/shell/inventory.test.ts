import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import { server } from '../../../../tests/mocks/server';
import { shellInventory } from './inventory';

describe('shellInventory', () => {
	beforeEach(() => shellInventory.clear());

	it('loads eeros and profiles once per network', async () => {
		let calls = 0;
		server.use(
			http.get('/api/eeros', () => {
				calls++;
				return HttpResponse.json([{ id: 'e1', location: 'Office' }]);
			})
		);

		await Promise.all([shellInventory.load('n1'), shellInventory.load('n1')]);
		await shellInventory.load('n1');

		const state = get(shellInventory);
		expect(state.networkId).toBe('n1');
		expect(state.eeros).toHaveLength(1);
		expect(state.profiles).not.toBeNull();
		expect(calls).toBe(1);

		await shellInventory.load('n2');
		expect(calls).toBe(2);
		expect(get(shellInventory).networkId).toBe('n2');
	});

	it('leaves a list unknown (null) when its request fails', async () => {
		server.use(http.get('/api/profiles', () => HttpResponse.json({}, { status: 500 })));

		await shellInventory.load('n1');

		expect(get(shellInventory).eeros).not.toBeNull();
		expect(get(shellInventory).profiles).toBeNull();
	});

	it('clear() drops everything', async () => {
		await shellInventory.load('n1');
		shellInventory.clear();
		expect(get(shellInventory)).toEqual({ networkId: null, eeros: null, profiles: null });
	});

	it('refresh() reloads the cached network so a new profile shows up', async () => {
		let profiles = [{ id: 'p1', name: 'Kids' }];
		const refreshParams: (string | null)[] = [];
		server.use(
			http.get('/api/profiles', ({ request }) => {
				refreshParams.push(new URL(request.url).searchParams.get('refresh'));
				return HttpResponse.json(profiles);
			})
		);

		await shellInventory.load('n1');
		expect(get(shellInventory).profiles).toHaveLength(1);

		profiles = [...profiles, { id: 'p2', name: 'Guests' }];
		await shellInventory.load('n1');
		expect(get(shellInventory).profiles).toHaveLength(1);

		await shellInventory.refresh();
		// The forced reload asks the backend to skip its cache.
		expect(refreshParams.at(-1)).toBe('true');
		expect(get(shellInventory).networkId).toBe('n1');
		expect(get(shellInventory).profiles).toHaveLength(2);
	});

	it('refresh() does nothing before anything is cached', async () => {
		let calls = 0;
		server.use(
			http.get('/api/eeros', () => {
				calls++;
				return HttpResponse.json([]);
			})
		);
		await shellInventory.refresh();
		expect(calls).toBe(0);
		expect(get(shellInventory).networkId).toBeNull();
	});
});
