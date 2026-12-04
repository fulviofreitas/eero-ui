<!--
  ConfirmDialog

  The app's one confirmation dialog, driven by `uiStore.confirm({...})` (app.css `.dialog`):
  a title, the message, an optional consequences list (`details`), an optional current/new table
  for settings-class reviews (`changes`), then Cancel and one action. `danger` uses the red fill
  and a warning icon; use it for irreversible or network-restarting actions.
-->
<script lang="ts">
	import { confirmDialog, uiStore } from '$stores';
	import { fade, scale } from 'svelte/transition';
	import { trapFocus } from '#lib/utils/focusTrap.js';
	import Button from './Button.svelte';
	import Icon from './Icon.svelte';

	let loading = $state(false);

	// Restore focus to the opener on close, keyed off `$confirmDialog` itself rather than this
	// element unmounting (unmount waits for the outro). `$effect.pre` captures the opener before
	// the `trapFocus` action moves focus into the dialog.
	let openerEl: HTMLElement | null = null;
	$effect.pre(() => {
		if ($confirmDialog) {
			openerEl = document.activeElement as HTMLElement | null;
		} else if (openerEl) {
			openerEl.focus();
			openerEl = null;
		}
	});

	async function handleConfirm() {
		if (!$confirmDialog) return;

		loading = true;
		try {
			await $confirmDialog.onConfirm();
		} finally {
			loading = false;
			uiStore.closeConfirm();
		}
	}

	function handleCancel() {
		// While the confirmed action is in flight, Escape, the backdrop and Cancel do nothing:
		// running onCancel now would roll back a write that may still succeed.
		if (loading) return;
		$confirmDialog?.onCancel?.();
		uiStore.closeConfirm();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			handleCancel();
		}
	}

	function orDash(value: string): string {
		return value === '' ? '—' : value;
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if $confirmDialog}
	<div
		class="modal-backdrop"
		role="presentation"
		transition:fade={{ duration: 150 }}
		onclick={handleCancel}
		onkeydown={(e) => e.key === 'Escape' && handleCancel()}
	>
		<!-- The click handler only stops propagation to the backdrop; onkeydown is a deliberate
		     no-op so Escape still bubbles to the window handler above. -->
		<div
			class="dialog"
			transition:scale={{ duration: 150, start: 0.95 }}
			onclick={(e) => e.stopPropagation()}
			onkeydown={() => {}}
			role="dialog"
			aria-modal="true"
			aria-labelledby="confirm-title"
			aria-describedby="confirm-message"
			tabindex="-1"
			use:trapFocus
		>
			<div class="dialog-header">
				{#if $confirmDialog.danger}
					<span class="dialog-icon"><Icon name="alert-triangle" /></span>
				{/if}
				<h2 id="confirm-title" class="t-section-title">{$confirmDialog.title}</h2>
			</div>

			<div class="dialog-body">
				<p id="confirm-message">{$confirmDialog.message}</p>

				{#if $confirmDialog.details && $confirmDialog.details.length > 0}
					<ul class="consequences">
						{#each $confirmDialog.details as detail, i (i)}
							<li>{detail}</li>
						{/each}
					</ul>
				{/if}

				{#if $confirmDialog.changes && $confirmDialog.changes.length > 0}
					<div class="table-wrap changes">
						<table class="table compact">
							<thead>
								<tr>
									<th scope="col">Setting</th>
									<th scope="col">Current</th>
									<th scope="col">New</th>
								</tr>
							</thead>
							<tbody>
								{#each $confirmDialog.changes as change, i (i)}
									<tr>
										<th scope="row">{change.label}</th>
										<td>{orDash(change.current)}</td>
										<td>{orDash(change.next)}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>

			<div class="dialog-footer">
				<Button variant="secondary" onclick={handleCancel} disabled={loading}>
					{$confirmDialog.cancelText || 'Cancel'}
				</Button>
				<Button
					variant={$confirmDialog.danger ? 'danger' : 'primary'}
					onclick={handleConfirm}
					{loading}
				>
					{$confirmDialog.confirmText || 'Confirm'}
				</Button>
			</div>
		</div>
	</div>
{/if}

<style>
	.dialog-header h2 {
		align-self: center;
	}

	.consequences {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding-left: var(--space-5);
	}

	.changes {
		border: 1px solid var(--color-border-muted);
		border-radius: var(--radius-md);
	}

	.changes tbody th {
		position: static;
		height: auto;
		background: none;
		color: var(--color-text-primary);
		font-size: var(--text-sm);
		font-weight: var(--weight-medium);
		letter-spacing: normal;
		text-transform: none;
		border-bottom: 1px solid var(--color-border-muted);
	}

	.changes tbody tr:last-child th {
		border-bottom: 0;
	}
</style>
