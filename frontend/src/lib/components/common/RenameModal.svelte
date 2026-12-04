<!--
  RenameModal

  Shared single-field rename form on the Modal primitive. Replaces the duplicated
  NetworkRenameModal / ProfileRenameModal pair, the native `prompt()` the device rename used,
  and the inline location box on the eero Actions card - every rename in the app is now the
  same dialog. The field is local state, reset to `initialValue` each time the dialog opens;
  the caller only sees the trimmed value on submit and owns what happens next (a confirm
  dialog, an optimistic store write, closing the modal).

  `notes` renders safety callouts under the field (a SafetyTag naming the kind, then the text),
  for a rename whose consequences must be read before Save - the network rename, which is
  unverified and restarts every eero. The notes describe the input via aria-describedby.
-->
<script module lang="ts">
	import type { SafetyKind } from '$components/common/SafetyTag.svelte';

	export interface RenameNote {
		kind: SafetyKind;
		text: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import Modal from '$components/common/Modal.svelte';
	import Button from '$components/common/Button.svelte';
	import SafetyTag from '$components/common/SafetyTag.svelte';

	interface Props {
		open: boolean;
		title: string;
		/** Field label - also the input's accessible name. */
		label?: string;
		initialValue: string;
		submitting?: boolean;
		/** Safety callouts rendered under the field; none by default. */
		notes?: RenameNote[];
		onClose: () => void;
		/** Fired with the trimmed value; never fired for a blank one. */
		onSubmit: (name: string) => void;
	}

	let {
		open,
		title,
		label = 'New name',
		initialValue,
		submitting = false,
		notes = [],
		onClose,
		onSubmit
	}: Props = $props();

	const inputId = `rename-input-${Math.random().toString(36).slice(2)}`;

	const notesId = `${inputId}-notes`;

	let value = $state('');

	// Reset on open only - `initialValue` is untracked so a background refetch of the entity
	// while the dialog is open doesn't clobber what the user is typing.
	$effect.pre(() => {
		if (open) value = untrack(() => initialValue);
	});

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const trimmed = value.trim();
		if (!trimmed) return;
		onSubmit(trimmed);
	}
</script>

<Modal {open} {title} {onClose}>
	<form class="stack" onsubmit={handleSubmit}>
		<div class="field">
			<label class="field-label" for={inputId}>{label}</label>
			<input
				id={inputId}
				class="input"
				type="text"
				bind:value
				disabled={submitting}
				aria-describedby={notes.length ? notesId : undefined}
			/>
		</div>
		{#if notes.length}
			<div class="stack-sm" id={notesId}>
				{#each notes as note (note.kind + note.text)}
					<div
						class={['callout', note.kind === 'restarts' ? 'callout-warning' : 'callout-info']}
						role="note"
					>
						<div>
							<p class="callout-title"><SafetyTag kind={note.kind} /></p>
							<p>{note.text}</p>
						</div>
					</div>
				{/each}
			</div>
		{/if}
		<div class="modal-actions">
			<Button variant="secondary" type="button" onclick={onClose} disabled={submitting}>
				Cancel
			</Button>
			<Button type="submit" variant="primary" disabled={!value.trim()} loading={submitting}>
				Save
			</Button>
		</div>
	</form>
</Modal>

<style>
	.modal-actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--space-2);
	}
</style>
