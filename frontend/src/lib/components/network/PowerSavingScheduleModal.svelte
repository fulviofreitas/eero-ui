<!--
  PowerSavingScheduleModal

  Create/edit form for a network's power-saving schedule
  (phase-6.0-revamp.md § 5, § 7 WP8, family 8). Shared between "Add
  Schedule" and each row's "Edit" action - `schedule` is `null` for create.

  Days are capitalised full names (`Monday`..`Sunday`), which is what the
  eero API accepts and returns; incoming days (legacy `mon`..`sun`, lowercase)
  are normalised via `utils/schedule-days.ts`. Time is HH:MM 24-hour.
-->
<script lang="ts">
	import Modal from '$components/common/Modal.svelte';
	import Button from '$components/common/Button.svelte';
	import type { PowerSavingSchedule } from '$api/types';
	import {
		SCHEDULE_DAYS,
		normalizeScheduleDays,
		shortScheduleDayLabel
	} from '#lib/utils/schedule-days.js';

	interface Props {
		open: boolean;
		schedule: PowerSavingSchedule | null;
		submitting: boolean;
		onClose: () => void;
		onSubmit: (values: {
			name: string;
			days: string[];
			start_time: string;
			end_time: string;
			enabled: boolean;
		}) => void;
	}

	let { open, schedule, submitting, onClose, onSubmit }: Props = $props();

	const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

	let name = $state('');
	let days = $state<string[]>([]);
	let startTime = $state('01:00');
	let endTime = $state('06:00');
	let enabled = $state(true);

	// Reset the form to the schedule being edited (or blank, for create) every time the
	// modal opens - `open` is the only reactive trigger a caller needs to control.
	$effect(() => {
		if (open) {
			name = typeof schedule?.name === 'string' ? schedule.name : '';
			days = Array.isArray(schedule?.days) ? normalizeScheduleDays(schedule.days as string[]) : [];
			startTime = typeof schedule?.start_time === 'string' ? schedule.start_time : '01:00';
			endTime = typeof schedule?.end_time === 'string' ? schedule.end_time : '06:00';
			enabled = typeof schedule?.enabled === 'boolean' ? schedule.enabled : true;
		}
	});

	function toggleDay(day: string) {
		days = days.includes(day) ? days.filter((d) => d !== day) : [...days, day];
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		onSubmit({ name: name.trim(), days, start_time: startTime, end_time: endTime, enabled });
	}

	let valid = $derived(
		name.trim().length > 0 && days.length > 0 && TIME_RE.test(startTime) && TIME_RE.test(endTime)
	);
</script>

<Modal
	{open}
	title={schedule ? 'Edit power-saving schedule' : 'Add power-saving schedule'}
	{onClose}
>
	<form onsubmit={handleSubmit}>
		<label class="field-label modal-label" for="power-saving-schedule-name-input">Name</label>
		<input
			id="power-saving-schedule-name-input"
			class="input modal-input"
			type="text"
			bind:value={name}
			disabled={submitting}
		/>

		<fieldset class="days-fieldset">
			<legend class="field-label modal-label">Days</legend>
			<div class="days-grid">
				{#each SCHEDULE_DAYS as day (day)}
					<label class="day-checkbox">
						<input
							type="checkbox"
							checked={days.includes(day)}
							disabled={submitting}
							onchange={() => toggleDay(day)}
						/>
						{shortScheduleDayLabel(day)}
					</label>
				{/each}
			</div>
		</fieldset>

		<div class="time-row">
			<div>
				<label class="field-label modal-label" for="power-saving-schedule-start-input">Start</label>
				<input
					id="power-saving-schedule-start-input"
					class="input modal-input"
					type="time"
					bind:value={startTime}
					disabled={submitting}
				/>
			</div>
			<div>
				<label class="field-label modal-label" for="power-saving-schedule-end-input">End</label>
				<input
					id="power-saving-schedule-end-input"
					class="input modal-input"
					type="time"
					bind:value={endTime}
					disabled={submitting}
				/>
			</div>
		</div>

		<label class="enabled-checkbox">
			<input type="checkbox" bind:checked={enabled} disabled={submitting} />
			Enabled
		</label>

		<div class="modal-actions">
			<Button type="button" onclick={onClose} disabled={submitting}>Cancel</Button>
			<Button type="submit" variant="primary" disabled={!valid} loading={submitting}>Save</Button>
		</div>
	</form>
</Modal>

<style>
	.modal-label {
		display: block;
		margin-bottom: var(--space-2);
	}

	.modal-input {
		margin-bottom: var(--space-4);
	}

	.days-fieldset {
		border: none;
		padding: 0;
		margin: 0 0 var(--space-4);
	}

	.days-grid {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.day-checkbox {
		display: flex;
		align-items: center;
		gap: var(--space-1);
		font-size: var(--text-sm);
	}

	.time-row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-3);
	}

	.enabled-checkbox {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin: var(--space-2) 0 var(--space-4);
		font-size: var(--text-sm);
	}

	.modal-actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--space-3);
	}
</style>
