/**
 * Shared state of the network settings area. The `/network/[id]` layout owns one instance and
 * fetches the network once; every section reads it from context, so moving between sections
 * never refetches the network.
 *
 * Plain JavaScript with JSDoc types: the lint setup parses `.svelte.*` modules without a
 * TypeScript parser.
 */
import { getContext, setContext } from 'svelte';
import { api } from '$api/client';
import { speedTestHistoryStore } from '$stores';

/** @typedef {import('$api/types').NetworkDetail} NetworkDetail */

const KEY = Symbol('network-page');

export class NetworkPageState {
	networkId = $state('');
	/** @type {NetworkDetail | null} */
	network = $state(null);
	loading = $state(true);
	/** @type {string | null} */
	error = $state(null);
	/** Incremented on every load, so a slow response for an older id never wins. */
	#generation = 0;

	/**
	 * @param {string} networkId
	 * @param {boolean} [refresh]
	 * @returns {Promise<void>}
	 */
	async load(networkId, refresh = false) {
		const generation = ++this.#generation;
		if (networkId !== this.networkId) {
			this.network = null;
			this.networkId = networkId;
		}
		if (!networkId) {
			this.error = 'Invalid network ID';
			this.loading = false;
			return;
		}
		// Stale-while-revalidate: the previous network stays on screen during a refresh.
		this.loading = true;
		this.error = null;
		try {
			const result = await api.networks.get(networkId, refresh);
			if (generation !== this.#generation) return;
			this.network = result;
			void speedTestHistoryStore.fetch(networkId, 10);
		} catch (err) {
			if (generation !== this.#generation) return;
			console.error('Failed to load network:', err);
			this.error = err instanceof Error ? err.message : 'Failed to load network details';
		} finally {
			if (generation === this.#generation) this.loading = false;
		}
	}

	/** @returns {Promise<void>} */
	refresh() {
		return this.load(this.networkId, true);
	}

	/**
	 * Local patch after a write (rename, guest toggle, speed test).
	 * @param {Partial<NetworkDetail>} changes
	 */
	patch(changes) {
		if (this.network) this.network = { ...this.network, ...changes };
	}
}

/**
 * @param {NetworkPageState} state
 * @returns {NetworkPageState}
 */
export function setNetworkPage(state) {
	return setContext(KEY, state);
}

/** @returns {NetworkPageState} */
export function getNetworkPage() {
	/** @type {NetworkPageState | undefined} */
	const state = getContext(KEY);
	if (!state) throw new Error('getNetworkPage() needs the /network/[id] layout');
	return state;
}
