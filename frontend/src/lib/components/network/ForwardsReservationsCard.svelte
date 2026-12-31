<!--
  ForwardsReservationsCard

  Network settings section card: the
  network's configured port forwards and DHCP reservations (`GET/POST/PUT/
  DELETE /networks/{id}/forwards[/{id}]` and `/reservations[/{id}]`).

  The list reads are verified reads, always shown. Every write
  (create/update/delete, either resource) is an unverified, non-settings
  write - wrapped in `ExperimentalGate` so the controls are simply
  absent when `EERO_DASHBOARD_EXPERIMENTAL_WRITES` is off, and every write
  goes through a `ConfirmDialog` stating it is not verified end-to-end.
  Pessimistic - no optimistic row insert/update/removal; the tables only
  reflect the server's read-back.

  Each row's Edit and Delete sit in a row menu (the kebab pattern of the device list). Deleting a
  reservation can optionally also delete its forwards (`delete_forwards` query param): the
  delete dialog carries that checkbox, read when Delete is pressed.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { ForwardSummary, ReservationSummary } from '$api/types';
	import { forwardsReservationsStore, uiStore } from '$stores';
	import Card from '$components/common/Card.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import Button from '$components/common/Button.svelte';
	import SafetyTag from '$components/common/SafetyTag.svelte';
	import DataTable, { type DataTableColumn } from '$components/common/DataTable.svelte';
	import Dropdown, { type DropdownItem } from '$components/common/Dropdown.svelte';
	import Icon from '$components/common/Icon.svelte';
	import Modal from '$components/common/Modal.svelte';
	import ForwardModal from './ForwardModal.svelte';
	import ReservationModal from './ReservationModal.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	let cardState = $derived($forwardsReservationsStore);

	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';

	let showForwardModal = $state(false);
	let editingForward = $state<ForwardSummary | null>(null);
	let showReservationModal = $state(false);
	let editingReservation = $state<ReservationSummary | null>(null);
	/** The reservation whose delete dialog is open, and that dialog's "also delete forwards". */
	let deletingReservation = $state<ReservationSummary | null>(null);
	let alsoDeleteForwards = $state(false);

	function forwardLabel(forward: ForwardSummary): string {
		return forward.description || `${forward.client_port ?? '?'} → ${forward.gateway_port ?? '?'}`;
	}

	function reservationLabel(reservation: ReservationSummary): string {
		return reservation.description || reservation.ip || reservation.mac || 'Reservation';
	}

	function getForwardRowId(row: ForwardSummary, index: number): string {
		return row.id ?? `${forwardLabel(row)}:${index}`;
	}

	function getReservationRowId(row: ReservationSummary, index: number): string {
		return row.id ?? `${reservationLabel(row)}:${index}`;
	}

	const forwardColumns: DataTableColumn<ForwardSummary>[] = [
		{
			key: 'description',
			header: 'Description',
			required: true,
			primary: true,
			sortable: true,
			accessor: (r) => r.description ?? '—'
		},
		{
			key: 'client_port',
			header: 'Client port',
			align: 'right',
			sortable: true,
			accessor: (r) => r.client_port ?? '—'
		},
		{
			key: 'gateway_port',
			header: 'Gateway port',
			align: 'right',
			sortable: true,
			accessor: (r) => r.gateway_port ?? '—'
		},
		{ key: 'ip', header: 'IP', sortable: true, accessor: (r) => r.ip ?? '—' },
		{
			key: 'protocol',
			header: 'Protocol',
			accessor: (r) => (r.protocol ? String(r.protocol).toUpperCase() : '—')
		},
		{ key: 'enabled', header: 'Enabled', accessor: (r) => (r.enabled ? 'Yes' : 'No') },
		{ key: 'actions', header: 'Actions', actions: true, render: forwardActions }
	];

	const reservationColumns: DataTableColumn<ReservationSummary>[] = [
		{
			key: 'description',
			header: 'Description',
			required: true,
			primary: true,
			sortable: true,
			accessor: (r) => r.description ?? '—'
		},
		{ key: 'ip', header: 'IP', sortable: true, accessor: (r) => r.ip ?? '—' },
		{ key: 'mac', header: 'MAC', accessor: (r) => r.mac ?? '—' },
		{
			key: 'public_static_ip',
			header: 'Public static IP',
			accessor: (r) => r.public_static_ip ?? '—'
		},
		{ key: 'actions', header: 'Actions', actions: true, render: reservationActions }
	];

	function load() {
		forwardsReservationsStore.fetch(networkId);
	}

	onMount(load);

	function openCreateForwardModal() {
		editingForward = null;
		showForwardModal = true;
	}

	function openEditForwardModal(forward: ForwardSummary) {
		editingForward = forward;
		showForwardModal = true;
	}

	function closeForwardModal() {
		showForwardModal = false;
		editingForward = null;
	}

	async function handleForwardSubmit(values: {
		clientPort: number;
		gatewayPort: number;
		ip: string;
		protocol: 'tcp' | 'udp' | 'both';
		description: string;
		enabled: boolean;
	}) {
		try {
			const body = {
				client_port: values.clientPort,
				gateway_port: values.gatewayPort,
				ip: values.ip,
				protocol: values.protocol,
				description: values.description || undefined,
				enabled: values.enabled
			};
			if (editingForward?.id) {
				await forwardsReservationsStore.updateForward(networkId, editingForward.id, body);
				uiStore.success('Forward updated');
			} else {
				await forwardsReservationsStore.createForward(networkId, body);
				uiStore.success('Forward created');
			}
			closeForwardModal();
		} catch (err) {
			uiStore.error(err instanceof Error ? err.message : 'Failed to save forward');
		}
	}

	function requestDeleteForward(forward: ForwardSummary) {
		if (!forward.id) return;
		const forwardId = forward.id;
		const label = forwardLabel(forward);
		uiStore.confirm({
			title: 'Delete Forward',
			message: `Delete "${label}"?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Delete',
			danger: true,
			onConfirm: async () => {
				try {
					await forwardsReservationsStore.deleteForward(networkId, forwardId);
					uiStore.success(`Forward "${label}" deleted`);
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to delete forward');
				}
			}
		});
	}

	function openCreateReservationModal() {
		editingReservation = null;
		showReservationModal = true;
	}

	function openEditReservationModal(reservation: ReservationSummary) {
		editingReservation = reservation;
		showReservationModal = true;
	}

	function closeReservationModal() {
		showReservationModal = false;
		editingReservation = null;
	}

	async function handleReservationSubmit(values: {
		ip: string;
		mac: string;
		description: string;
		publicStaticIp: string;
	}) {
		try {
			const body = {
				ip: values.ip,
				mac: values.mac,
				description: values.description || undefined,
				public_static_ip: values.publicStaticIp || undefined
			};
			if (editingReservation?.id) {
				await forwardsReservationsStore.updateReservation(networkId, editingReservation.id, body);
				uiStore.success('Reservation updated');
			} else {
				await forwardsReservationsStore.createReservation(networkId, body);
				uiStore.success('Reservation created');
			}
			closeReservationModal();
		} catch (err) {
			uiStore.error(err instanceof Error ? err.message : 'Failed to save reservation');
		}
	}

	function requestDeleteReservation(reservation: ReservationSummary) {
		if (!reservation.id) return;
		alsoDeleteForwards = false;
		deletingReservation = reservation;
	}

	function closeDeleteReservation() {
		deletingReservation = null;
		alsoDeleteForwards = false;
	}

	async function confirmDeleteReservation() {
		const reservation = deletingReservation;
		if (!reservation?.id) return;
		const reservationId = reservation.id;
		const label = reservationLabel(reservation);
		const withForwards = alsoDeleteForwards;
		try {
			await forwardsReservationsStore.deleteReservation(networkId, reservationId, withForwards);
			uiStore.success(`Reservation "${label}" deleted`);
			closeDeleteReservation();
		} catch (err) {
			uiStore.error(err instanceof Error ? err.message : 'Failed to delete reservation');
		}
	}

	function forwardMenu(forward: ForwardSummary): DropdownItem[] {
		return [
			{ id: 'edit', label: 'Edit…', icon: 'edit', onSelect: () => openEditForwardModal(forward) },
			{
				id: 'delete',
				label: 'Delete…',
				icon: 'trash',
				danger: true,
				disabled: !forward.id,
				onSelect: () => requestDeleteForward(forward)
			}
		];
	}

	function reservationMenu(reservation: ReservationSummary): DropdownItem[] {
		return [
			{
				id: 'edit',
				label: 'Edit…',
				icon: 'edit',
				onSelect: () => openEditReservationModal(reservation)
			},
			{
				id: 'delete',
				label: 'Delete…',
				icon: 'trash',
				danger: true,
				disabled: !reservation.id,
				onSelect: () => requestDeleteReservation(reservation)
			}
		];
	}
</script>

{#snippet rowMenu(label: string, items: DropdownItem[])}
	<Dropdown
		{label}
		{items}
		disabled={cardState.applying}
		triggerClass="btn btn-ghost btn-sm btn-icon btn-kebab"
	>
		{#snippet trigger()}
			<Icon name="more-vertical" />
		{/snippet}
	</Dropdown>
{/snippet}

{#snippet forwardActions(forward: ForwardSummary)}
	<ExperimentalGate silent>
		{@render rowMenu(`Actions for ${forwardLabel(forward)}`, forwardMenu(forward))}
	</ExperimentalGate>
{/snippet}

{#snippet reservationActions(reservation: ReservationSummary)}
	<ExperimentalGate silent>
		{@render rowMenu(`Actions for ${reservationLabel(reservation)}`, reservationMenu(reservation))}
	</ExperimentalGate>
{/snippet}

{#if cardState.loading && cardState.forwards.length === 0 && cardState.reservations.length === 0}
	<Skeleton variant="table-rows" rows={3} columns={5} />
{:else if cardState.error}
	<ErrorState
		title="Could not load reservations and forwards"
		message={cardState.error}
		onRetry={load}
	/>
{:else}
	<Card
		title="DHCP reservations"
		meta="Devices that always get the same IP address"
		flush={cardState.reservations.length > 0}
	>
		{#snippet actions()}
			<ExperimentalGate>
				<SafetyTag kind="unverified" />
				<Button
					variant="secondary"
					size="sm"
					onclick={openCreateReservationModal}
					disabled={cardState.applying}
				>
					Add reservation
				</Button>
			</ExperimentalGate>
		{/snippet}
		<div id="reservations">
			{#if cardState.reservations.length === 0}
				<EmptyState
					compact
					title="No DHCP reservations"
					description="Every device gets an address from the DHCP range. Add a reservation to pin one."
				/>
			{:else}
				<DataTable
					id="network-reservations"
					label="DHCP reservations"
					columns={reservationColumns}
					rows={cardState.reservations}
					getRowId={(row) => getReservationRowId(row, cardState.reservations.indexOf(row))}
					showColumnToggle={false}
				/>
			{/if}
		</div>
	</Card>

	<Card
		title="Port forwards"
		meta="Open a port to a device on this network"
		flush={cardState.forwards.length > 0}
	>
		{#snippet actions()}
			<ExperimentalGate>
				<SafetyTag kind="unverified" />
				<Button
					variant="secondary"
					size="sm"
					onclick={openCreateForwardModal}
					disabled={cardState.applying}
				>
					Add forward
				</Button>
			</ExperimentalGate>
		{/snippet}
		<div id="forwards">
			{#if cardState.forwards.length === 0}
				<EmptyState
					compact
					title="No port forwards"
					description="Nothing on this network is reachable from the internet. Add a forward to open a port to one device."
				/>
			{:else}
				<DataTable
					id="network-forwards"
					label="Port forwards"
					columns={forwardColumns}
					rows={cardState.forwards}
					getRowId={(row) => getForwardRowId(row, cardState.forwards.indexOf(row))}
					showColumnToggle={false}
				/>
			{/if}
		</div>
	</Card>
{/if}

<ForwardModal
	open={showForwardModal}
	forward={editingForward}
	submitting={cardState.applying}
	onClose={closeForwardModal}
	onSubmit={handleForwardSubmit}
/>

<ReservationModal
	open={showReservationModal}
	reservation={editingReservation}
	submitting={cardState.applying}
	onClose={closeReservationModal}
	onSubmit={handleReservationSubmit}
/>

<Modal
	open={deletingReservation !== null}
	title="Delete reservation"
	onClose={() => {
		if (!cardState.applying) closeDeleteReservation();
	}}
>
	<div class="stack-sm">
		<p>Delete "{deletingReservation ? reservationLabel(deletingReservation) : ''}"?</p>
		<ul class="consequences">
			<li>{NOT_VERIFIED_DETAIL}</li>
			<li>The device gets its address from the DHCP range again.</li>
		</ul>
		<label class="check">
			<input type="checkbox" bind:checked={alsoDeleteForwards} disabled={cardState.applying} />
			Also delete this reservation’s port forwards
		</label>
	</div>
	<div class="dialog-actions">
		<Button
			variant="secondary"
			type="button"
			onclick={closeDeleteReservation}
			disabled={cardState.applying}
		>
			Cancel
		</Button>
		<Button
			type="button"
			variant="danger"
			onclick={confirmDeleteReservation}
			loading={cardState.applying}
		>
			Delete
		</Button>
	</div>
</Modal>

<style>
	.consequences {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		margin: 0;
		padding-left: var(--space-5);
	}

	.dialog-actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--space-3);
	}
</style>
