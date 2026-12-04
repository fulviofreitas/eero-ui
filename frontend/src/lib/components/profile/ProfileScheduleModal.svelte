<!--
  ProfileScheduleModal

  Create/edit form for a profile's scheduled pause (phase-6.0-revamp.md § 7
  WP7, family 1). Shared between "Add Schedule" and each row's "Edit" action
  - `schedule` is `null` for create.
-->
<script lang="ts">
	import Modal from '$components/common/Modal.svelte';
	import Button from '$components/common/Button.svelte';
	import type { ProfileSchedule } from '$api/types';
	import { SCHEDULE_DAYS, normalizeScheduleDays } from '#lib/utils/schedule-days.js';

	interface Props {
		open: boolean;
		schedule: ProfileSchedule | null;
		submitting: boolean;
		onClose: () => void;
		onSubmit: (values: {
			name: string;
			days: string[];
			start: string;
			end: string;
			enabled: boolean;
		}) => void;
	}

	let { open, schedule, submitting, onClose, onSubmit }: Props = $props();

	const ALL_DAYS = SCHEDULE_DAYS;

	let name = $state('');
	let days = $state<string[]>([]);
	let start = $state('20:00');
	let end = $state('07:00');
	let enabled = $state(true);

	// Reset the form to the schedule being edited (or blank, for create) every time the
	// modal opens - `open` is the only reactive trigger a caller needs to control.
	$effect(() => {
		if (open) {
			name = schedule?.name ?? '';
			days = normalizeScheduleDays(schedule?.days);
			start = schedule?.start ?? '20:00';
			end = schedule?.end ?? '07:00';
			enabled = schedule?.enabled ?? true;
		}
	});

	function toggleDay(day: string) {
		days = days.includes(day) ? days.filter((d) => d !== day) : [...days, day];
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		onSubmit({ name: name.trim(), days, start, end, enabled });
	}

	let valid = $derived(name.trim().length > 0 && days.length > 0 && !!start && !!end);
</script>

<Modal {open} title={schedule ? 'Edit Schedule' : 'Add Schedule'} {onClose}>
	<form class="stack" onsubmit={handleSubmit}>
		<div class="field">
			<label class="field-label" for="schedule-name-input">Name</label>
			<input
				id="schedule-name-input"
				class="input"
				type="text"
				bind:value={name}
				disabled={submitting}
			/>
		</div>

		<fieldset class="field">
			<legend class="field-label">Days</legend>
			<div class="row">
				{#each ALL_DAYS as day (day)}
					<label class="check">
						<input
							type="checkbox"
							checked={days.includes(day)}
							disabled={submitting}
							onchange={() => toggleDay(day)}
						/>
						{day.slice(0, 3)}
					</label>
				{/each}
			</div>
		</fieldset>

		<div class="time-row">
			<div class="field">
				<label class="field-label" for="schedule-start-input">Start</label>
				<input
					id="schedule-start-input"
					class="input"
					type="time"
					bind:value={start}
					disabled={submitting}
				/>
			</div>
			<div class="field">
				<label class="field-label" for="schedule-end-input">End</label>
				<input
					id="schedule-end-input"
					class="input"
					type="time"
					bind:value={end}
					disabled={submitting}
				/>
			</div>
		</div>

		<label class="check">
			<input type="checkbox" bind:checked={enabled} disabled={submitting} />
			Enabled
		</label>

		<div class="row actions">
			<Button type="button" onclick={onClose} disabled={submitting}>Cancel</Button>
			<Button type="submit" variant="primary" disabled={!valid} loading={submitting}>Save</Button>
		</div>
	</form>
</Modal>

<style>
	fieldset {
		margin: 0;
		padding: 0;
		border: none;
	}

	legend {
		padding: 0;
		margin-bottom: var(--space-1);
	}

	.time-row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-3);
	}

	.actions {
		justify-content: flex-end;
	}
</style>
