<!--
  ProfileSchedulesCard

  A profile's scheduled pauses:
  list, create, edit, delete, bedtime quick-add, clear all.

  The list itself is a verified read, always shown. Create, edit, delete,
  clear all and bedtime are all verified upstream (eero-api 8.5.3) and always
  available. Edit is a read-merge-write in the SDK, so concurrent edits can be
  overwritten. Pessimistic
  - no optimistic row insert/update/removal; the table only reflects the
  server's read-back. Schedules live on the profile, so every successful
  write calls `onChanged` and the profile page re-reads the profile.

  A plain `.table` is used here rather than the shared `DataTable`: the list is
  short and unsorted.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { ProfileSchedule } from '$api/types';
	import { profileSchedulesStore, uiStore } from '$stores';
	import Card from '$components/common/Card.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Button from '$components/common/Button.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import DataTable, { type DataTableColumn } from '$components/common/DataTable.svelte';
	import Dropdown, { type DropdownItem } from '$components/common/Dropdown.svelte';
	import Icon from '$components/common/Icon.svelte';
	import ProfileScheduleModal from './ProfileScheduleModal.svelte';

	interface Props {
		profileId: string;
		/** Called after every successful schedule write so the caller can refresh the profile. */
		onChanged?: () => void | Promise<void>;
	}

	let { profileId, onChanged }: Props = $props();

	let scheduleState = $derived($profileSchedulesStore);

	let showFormModal = $state(false);
	let editingSchedule = $state<ProfileSchedule | null>(null);

	async function notifyChanged() {
		try {
			await onChanged?.();
		} catch {
			// A failed profile refresh must not turn a successful write into an error toast.
		}
	}

	function scheduleLabel(schedule: ProfileSchedule): string {
		return schedule.name || 'Unnamed schedule';
	}

	function getRowId(row: ProfileSchedule, index: number): string {
		return row.id ?? `${scheduleLabel(row)}:${index}`;
	}

	function load() {
		profileSchedulesStore.fetch(profileId);
	}

	onMount(load);

	function openCreateModal() {
		editingSchedule = null;
		showFormModal = true;
	}

	function openEditModal(schedule: ProfileSchedule) {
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
		start: string;
		end: string;
		enabled: boolean;
	}) {
		try {
			if (editingSchedule?.id) {
				await profileSchedulesStore.update(profileId, editingSchedule.id, values);
				await notifyChanged();
				uiStore.success(`Schedule "${values.name}" updated`);
			} else {
				await profileSchedulesStore.create(profileId, values);
				await notifyChanged();
				uiStore.success(`Schedule "${values.name}" created`);
			}
			closeFormModal();
		} catch (err) {
			uiStore.error(err instanceof Error ? err.message : 'Failed to save schedule');
		}
	}

	function requestDelete(schedule: ProfileSchedule) {
		if (!schedule.id) return;
		const scheduleId = schedule.id;
		const label = scheduleLabel(schedule);
		uiStore.confirm({
			title: 'Delete Schedule',
			message: `Delete "${label}"?`,
			details: ['This scheduled pause will stop applying immediately.'],
			confirmText: 'Delete',
			danger: true,
			onConfirm: async () => {
				try {
					await profileSchedulesStore.remove(profileId, scheduleId);
					await notifyChanged();
					uiStore.success(`Schedule "${label}" deleted`);
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to delete schedule');
				}
			}
		});
	}

	function requestClearAll() {
		uiStore.confirm({
			title: 'Clear All Schedules',
			message: 'Delete every scheduled pause on this profile?',
			details: ['Every scheduled pause on this profile will be removed, one deletion per pause.'],
			confirmText: 'Clear All',
			danger: true,
			onConfirm: async () => {
				try {
					await profileSchedulesStore.clearAll(profileId);
					await notifyChanged();
					uiStore.success('All schedules cleared');
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to clear schedules');
				}
			}
		});
	}

	function requestBedtime() {
		uiStore.confirm({
			title: 'Add Bedtime Schedule',
			message: 'Add a nightly bedtime pause (22:00 – 07:00, every day)?',
			confirmText: 'Add Bedtime',
			onConfirm: async () => {
				try {
					await profileSchedulesStore.createBedtime(profileId, {
						start_time: '22:00',
						end_time: '07:00'
					});
					await notifyChanged();
					uiStore.success('Bedtime schedule added');
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to add bedtime schedule');
				}
			}
		});
	}

	function scheduleMenu(schedule: ProfileSchedule): DropdownItem[] {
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

	const scheduleColumns: DataTableColumn<ProfileSchedule>[] = [
		{
			key: 'name',
			header: 'Name',
			required: true,
			primary: true,
			sortable: true,
			accessor: (s) => scheduleLabel(s)
		},
		{ key: 'days', header: 'Days', accessor: (s) => s.days.join(', ') || '—' },
		{
			key: 'time',
			header: 'Time',
			accessor: (s) => (s.start && s.end ? `${s.start}–${s.end}` : '—')
		},
		{ key: 'status', header: 'Status', render: scheduleStatus },
		{ key: 'actions', header: 'Actions', actions: true, render: scheduleActions }
	];
</script>

{#snippet scheduleStatus(schedule: ProfileSchedule)}
	<StatusBadge variant="status" status={schedule.enabled ? 'enabled' : 'disabled'} />
{/snippet}

{#snippet scheduleActions(schedule: ProfileSchedule)}
	<Dropdown
		label={`Actions for ${scheduleLabel(schedule)}`}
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
	title="Schedules"
	meta="Internet pauses automatically in these windows"
	flush={scheduleState.schedules.length > 0 && !scheduleState.error}
>
	{#snippet actions()}
		<Button
			variant="ghost"
			size="sm"
			onclick={requestClearAll}
			disabled={scheduleState.applying || scheduleState.schedules.length === 0}
		>
			Clear all
		</Button>
		<Button
			variant="secondary"
			size="sm"
			icon="clock"
			onclick={requestBedtime}
			disabled={scheduleState.applying}
		>
			Add bedtime
		</Button>
		<Button size="sm" variant="primary" onclick={openCreateModal} disabled={scheduleState.applying}>
			Add schedule
		</Button>
	{/snippet}

	{#if scheduleState.loading && scheduleState.schedules.length === 0}
		<Skeleton variant="table-rows" rows={2} columns={5} />
	{:else if scheduleState.error}
		<ErrorState message={scheduleState.error} onRetry={load} />
	{:else if scheduleState.schedules.length === 0}
		<EmptyState
			icon="clock"
			title="No schedules"
			description="This profile has no scheduled pauses."
		/>
	{:else}
		<DataTable
			id="profile-schedules"
			label="Schedules"
			columns={scheduleColumns}
			rows={scheduleState.schedules}
			getRowId={(row) => getRowId(row, scheduleState.schedules.indexOf(row))}
			showColumnToggle={false}
		/>
	{/if}
</Card>

<ProfileScheduleModal
	open={showFormModal}
	schedule={editingSchedule}
	submitting={scheduleState.applying}
	onClose={closeFormModal}
	onSubmit={handleFormSubmit}
/>
