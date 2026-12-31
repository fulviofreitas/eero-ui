<!--
  PowerSavingSchedulesCard

  A network's power-saving schedules: list, create, edit, delete. Sibling card next to
  SecurityWanCard - NOT settings-class (own sub-resource, no documented
  reboot behaviour), unlike the power-saving enable/schedule_enabled toggle
  itself (`PowerSavingControls.svelte`, attached to the `powerThreadControls`
  seam under `withSettingsLock`).

  Schedule create/update/delete are live-verified (eero-api 8.5.3), so the
  controls are always shown and are not gated; delete keeps a confirm dialog
  since it is destructive. The power-saving on/off toggle stays gated in
  `PowerSavingControls.svelte`. Pessimistic - no optimistic row insert/update/removal;
  the table only reflects the server's read-back. Mirrors
  `ProfileSchedulesCard.svelte`.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { PowerSavingSchedule } from '$api/types';
	import { powerSavingSchedulesStore, uiStore } from '$stores';
	import Card from '$components/common/Card.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Button from '$components/common/Button.svelte';
	import DataTable, { type DataTableColumn } from '$components/common/DataTable.svelte';
	import Dropdown, { type DropdownItem } from '$components/common/Dropdown.svelte';
	import Icon from '$components/common/Icon.svelte';
	import { normalizeScheduleDays } from '#lib/utils/schedule-days.js';
	import PowerSavingScheduleModal from './PowerSavingScheduleModal.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	let scheduleState = $derived($powerSavingSchedulesStore);

	let showFormModal = $state(false);
	let editingSchedule = $state<PowerSavingSchedule | null>(null);

	function scheduleLabel(schedule: PowerSavingSchedule): string {
		return typeof schedule.name === 'string' && schedule.name ? schedule.name : 'Unnamed schedule';
	}

	function scheduleDays(schedule: PowerSavingSchedule): string {
		return Array.isArray(schedule.days)
			? normalizeScheduleDays(schedule.days as string[]).join(', ')
			: '—';
	}

	function scheduleTime(schedule: PowerSavingSchedule): string {
		return schedule.start_time && schedule.end_time
			? `${schedule.start_time} – ${schedule.end_time}`
			: '—';
	}

	function getRowId(row: PowerSavingSchedule, index: number): string {
		return typeof row.id === 'string' ? row.id : `${scheduleLabel(row)}:${index}`;
	}

	function load() {
		powerSavingSchedulesStore.fetch(networkId);
	}

	onMount(load);

	function openCreateModal() {
		editingSchedule = null;
		showFormModal = true;
	}

	function openEditModal(schedule: PowerSavingSchedule) {
		editingSchedule = schedule;
		showFormModal = true;
	}

	function closeFormModal() {
		showFormModal = false;
		editingSchedule = null;
	}

	async function handleFormSubmit(values: {
		name: string;
		days: string[];
		start_time: string;
		end_time: string;
		enabled: boolean;
	}) {
		try {
			if (typeof editingSchedule?.id === 'string') {
				await powerSavingSchedulesStore.update(networkId, editingSchedule.id, values);
				uiStore.success(`Schedule "${values.name}" updated`);
			} else {
				await powerSavingSchedulesStore.create(networkId, values);
				uiStore.success(`Schedule "${values.name}" created`);
			}
			closeFormModal();
		} catch (err) {
			uiStore.error(err instanceof Error ? err.message : 'Failed to save schedule');
		}
	}

	const columns: DataTableColumn<PowerSavingSchedule>[] = [
		{ key: 'name', header: 'Name', required: true, primary: true, accessor: scheduleLabel },
		{ key: 'days', header: 'Days', accessor: scheduleDays },
		{ key: 'time', header: 'Time', accessor: scheduleTime },
		{ key: 'enabled', header: 'Enabled', accessor: (row) => (row.enabled ? 'Yes' : 'No') },
		{ key: 'actions', header: 'Actions', actions: true, render: scheduleActions }
	];

	function scheduleRowId(row: PowerSavingSchedule): string {
		return getRowId(row, scheduleState.schedules.indexOf(row));
	}

	function requestDelete(schedule: PowerSavingSchedule) {
		if (typeof schedule.id !== 'string') return;
		const scheduleId = schedule.id;
		const label = scheduleLabel(schedule);
		uiStore.confirm({
			title: 'Delete power-saving schedule',
			message: `Delete "${label}"?`,
			details: ['This power-saving schedule will stop applying immediately.'],
			confirmText: 'Delete',
			danger: true,
			onConfirm: async () => {
				try {
					await powerSavingSchedulesStore.remove(networkId, scheduleId);
					uiStore.success(`Schedule "${label}" deleted`);
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to delete schedule');
				}
			}
		});
	}

	function scheduleMenu(schedule: PowerSavingSchedule): DropdownItem[] {
		return [
			{ id: 'edit', label: 'Edit…', icon: 'edit', onSelect: () => openEditModal(schedule) },
			{
				id: 'delete',
				label: 'Delete…',
				icon: 'trash',
				danger: true,
				onSelect: () => requestDelete(schedule)
			}
		];
	}
</script>

{#snippet scheduleActions(schedule: PowerSavingSchedule)}
	<Dropdown
		label="Actions for {scheduleLabel(schedule)}"
		items={scheduleMenu(schedule)}
		disabled={scheduleState.applying}
		triggerClass="btn btn-ghost btn-sm btn-icon btn-kebab"
	>
		{#snippet trigger()}
			<Icon name="more-vertical" />
		{/snippet}
	</Dropdown>
{/snippet}

<Card
	title="Power-saving schedules"
	meta="When eeros lower their power use"
	flush={scheduleState.schedules.length > 0}
>
	{#snippet actions()}
		<Button
			variant="secondary"
			size="sm"
			onclick={openCreateModal}
			disabled={scheduleState.applying}
		>
			Add schedule
		</Button>
	{/snippet}

	{#if scheduleState.loading && scheduleState.schedules.length === 0}
		<Skeleton variant="table-rows" rows={2} columns={5} />
	{:else if scheduleState.error}
		<ErrorState message={scheduleState.error} onRetry={load} />
	{:else if scheduleState.schedules.length === 0}
		<EmptyState
			compact
			title="No schedules"
			description="This network has no power-saving schedules."
		/>
	{:else}
		<DataTable
			id="power-saving-schedules"
			label="Power-saving schedules"
			{columns}
			rows={scheduleState.schedules}
			getRowId={scheduleRowId}
			showColumnToggle={false}
			emptyTitle="No schedules"
		/>
	{/if}
</Card>

<PowerSavingScheduleModal
	open={showFormModal}
	schedule={editingSchedule}
	submitting={scheduleState.applying}
	onClose={closeFormModal}
	onSubmit={handleFormSubmit}
/>
