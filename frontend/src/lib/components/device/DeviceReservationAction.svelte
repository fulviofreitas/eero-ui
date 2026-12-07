<!--
  DeviceReservationAction

  "Reserve IP" for the device detail page's Network card: pins the device's current IP to its
  MAC with a DHCP reservation (`POST /networks/{id}/reservations`, the same endpoint as the LAN &
  DHCP section's "Add reservation").

  - Reads the network's reservations itself (direct `api.networks.*`, local state), so it neither
    shares nor disturbs the per-network `forwardsReservationsStore` the LAN section owns.
  - Already reserved (MAC match, case-insensitive): shows a "Reserved" badge with the reserved
    IP and a link to the LAN & DHCP section instead of the button. A reservation whose IP differs
    from the device's current IP is called out. Never creates a duplicate.
  - Unverified, non-settings write (no mesh restart): gated on the experimental-writes flag
    (disabled with "Disabled by operator"), confirmed, pessimistic, never retried; the state
    flips to "Reserved" only from the re-read server data.
  - A failed reservation read does not block the page or the action: a muted note says the
    existing reservations could not be checked and offers a retry; the confirm dialog repeats
    the caveat, and the server remains the guard against a duplicate.
-->
<script lang="ts">
	import { api } from '$api/client';
	import type { DeviceDetail, ReservationSummary } from '$api/types';
	import { uiStore } from '$stores';
	import { experimentalWrites } from '#lib/stores/entitlements.js';
	import Button from '$components/common/Button.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';

	interface Props {
		device: DeviceDetail;
	}

	let { device }: Props = $props();

	/** The backend's `_validate_short_description` limit: 64 UTF-8 bytes, no control characters. */
	const DESCRIPTION_MAX_BYTES = 64;
	const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;

	const uid = $props.id();

	let reservations = $state<ReservationSummary[]>([]);
	/** True until the first reservations read for this network settles. */
	let checking = $state(true);
	let loadFailed = $state(false);
	/** A create failed or timed out: it may still have been applied, so warn about duplicates. */
	let createUnconfirmed = $state(false);
	let creating = $state(false);
	/** Only the latest read may set state; an older read finishing later is discarded. */
	let loadSeq = 0;

	let networkId = $derived(device.network_id ?? null);
	let mac = $derived(device.mac ? device.mac.trim().toLowerCase() : null);
	/** The device's IPv4 address: `ipv4` first, then `ip`, so dual-stack devices still qualify. */
	let ip = $derived(
		[device.ipv4, device.ip].map((v) => (v ?? '').trim()).find((v) => IPV4.test(v)) ?? null
	);
	let hasAnyIp = $derived(!!(device.ip || device.ipv4));
	let existing = $derived(findExisting(reservations));
	let ipDiffers = $derived(!!existing?.ip && !!ip && existing.ip !== ip);

	let disabledReason = $derived.by(() => {
		if (!networkId) return 'This device has no network.';
		if (!mac) return 'This device has no MAC address.';
		if (!device.connected) return 'The device is offline, so its current IP is unknown.';
		if (!hasAnyIp) return 'This device has no IP address.';
		if (!ip) return 'Only IPv4 addresses can be reserved.';
		if (!$experimentalWrites) return 'Disabled by operator';
		if (checking) return 'Checking existing reservations…';
		return null;
	});

	function findExisting(list: ReservationSummary[]): ReservationSummary | null {
		return mac ? (list.find((r) => r.mac?.trim().toLowerCase() === mac) ?? null) : null;
	}

	function describe(): string | undefined {
		const raw = (device.nickname || device.display_name || device.hostname || '')
			// eslint-disable-next-line no-control-regex
			.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
			.trim();
		if (!raw) return undefined;
		const encoder = new TextEncoder();
		let out = '';
		let bytes = 0;
		for (const ch of raw) {
			const size = encoder.encode(ch).length;
			if (bytes + size > DESCRIPTION_MAX_BYTES) break;
			out += ch;
			bytes += size;
		}
		return out.trim() || undefined;
	}

	/** Read the network's reservations; resolves `true` when this read set the state. */
	async function load(id: string): Promise<boolean> {
		const seq = ++loadSeq;
		loadFailed = false;
		try {
			const res = await api.networks.getReservations(id);
			if (seq !== loadSeq || id !== networkId) return false;
			reservations = Array.isArray(res?.reservations) ? res.reservations : [];
			return true;
		} catch {
			if (seq !== loadSeq || id !== networkId) return false;
			loadFailed = true;
			return false;
		} finally {
			if (seq === loadSeq) checking = false;
		}
	}

	$effect(() => {
		const id = networkId;
		reservations = [];
		loadFailed = false;
		createUnconfirmed = false;
		checking = !!id;
		if (id) void load(id);
	});

	function requestReserve() {
		if (!$experimentalWrites || disabledReason || !networkId || !mac || !ip || existing) return;
		const id = networkId;
		const body = { ip, mac, description: describe() };
		uiStore.confirm({
			title: 'Reserve IP address',
			message: `Always give this device ${ip}?`,
			details: [
				'This action is not verified end-to-end against the eero cloud.',
				'The reservation is tied to the device’s MAC address, so it gets this address every time it renews its DHCP lease.',
				...(loadFailed || createUnconfirmed
					? ['Existing reservations could not be confirmed, so this may duplicate one.']
					: [])
			],
			confirmText: 'Reserve IP',
			onConfirm: async () => {
				// The list may have changed while the dialog was open: never post a duplicate.
				if (findExisting(reservations)) return;
				creating = true;
				try {
					await api.networks.createReservation(id, body);
					createUnconfirmed = false;
					await load(id);
					uiStore.success(`Reserved ${body.ip} for this device`);
				} catch (error) {
					// A failed or timed-out write may still have been applied: re-read before
					// offering the button again, and keep the duplicate warning if it is not there.
					const read = await load(id);
					if (read && findExisting(reservations)) {
						uiStore.warning(
							`The request reported an error, but ${body.ip} is now reserved for this device.`
						);
					} else {
						createUnconfirmed = true;
						uiStore.error(error instanceof Error ? error.message : 'Failed to reserve IP address');
					}
				} finally {
					creating = false;
				}
			}
		});
	}
</script>

<div class="reservation">
	{#if existing}
		<div class="row">
			<StatusBadge status="active" label="Reserved" />
			<span class="mono">{existing.ip ?? '—'}</span>
			<Button href="/network/{networkId}/lan#reservations" variant="ghost" size="sm">
				Manage in LAN &amp; DHCP
			</Button>
		</div>
		{#if ipDiffers}
			<p class="note text-muted">
				The reserved address differs from the current address ({ip}). The device picks up the
				reserved one when it renews its lease.
			</p>
		{/if}
	{:else}
		<Button
			variant="secondary"
			size="sm"
			onclick={requestReserve}
			loading={creating}
			disabled={!!disabledReason}
			aria-describedby={disabledReason ? `reserve-ip-reason-${uid}` : undefined}
		>
			Reserve IP
		</Button>
		{#if disabledReason}
			<p id="reserve-ip-reason-{uid}" class="note text-muted">{disabledReason}</p>
		{/if}
		{#if loadFailed}
			<p class="note text-muted">
				Could not check existing reservations.
				<Button variant="ghost" size="sm" onclick={() => networkId && load(networkId)}>
					Retry
				</Button>
			</p>
		{/if}
	{/if}
</div>

<style>
	.reservation {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		margin-top: var(--space-3);
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}

	.note {
		margin: 0;
		font-size: var(--text-sm);
	}
</style>
