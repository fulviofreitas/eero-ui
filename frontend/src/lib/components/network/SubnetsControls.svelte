<!--
  SubnetsControls

  Settings-class write controls for the "subnets" family: edit and delete for
  non-main subnets. Attaches to SecurityWanCard's `subnetsControls` snippet
  seam.

  The "main" subnet (the network's own LAN) is never offered here - it can
  never be disabled, opened, or cut off from the WAN, and it can never be
  deleted (backend 409 `subnet_protected`/422). Every write here is treated
  as rebooting the whole mesh: gated behind ExperimentalGate, confirmed
  through a danger dialog naming the reboot and the operator's own
  disconnection, and never two settings writes in one Save. `password` is
  write-only - the field is always blank on load, and a blank value is
  never sent (leaving the current password unchanged).

  Two layouts. `inline` (default) is a subnet picker with the form under it. `dialog` renders no
  picker: the subnets table's row menu calls `edit(type)` (the form opens in a dialog) or
  `remove(type)` (the delete confirm), so editing is a row action like the other LAN tables.
  The writes, their confirms and gating are the same in both.
-->
<script lang="ts">
	import { securityWanStore, uiStore } from '$stores';
	import { ApiClientError } from '$api/client';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import Button from '$components/common/Button.svelte';
	import Modal from '$components/common/Modal.svelte';
	import SafetyTag from '$components/common/SafetyTag.svelte';
	import { experimentalWrites } from '$stores/entitlements';

	interface Props {
		networkId: string;
		/** `inline`: picker plus form (default). `dialog`: driven by `edit()`/`remove()`. */
		layout?: 'inline' | 'dialog';
	}

	let { networkId, layout = 'inline' }: Props = $props();

	const MAIN_SUBNET_TYPE = 'main';
	// Every write here restarts the network and is not live-verified: the Save and Delete
	// controls carry only the "Restarts network" tag, and the confirm carries the "not verified"
	// note.
	const REBOOT_DETAILS = [
		'Every eero on this network will restart, and all connected devices will lose internet ' +
			'access for a short time.',
		'If you are connected to this network right now, you will lose your own connection while ' +
			'it restarts.',
		'This action is not verified end-to-end against the eero cloud.'
	];

	let wanState = $derived($securityWanStore);

	let editableSubnets = $derived(
		(wanState.subnets?.subnets ?? []).filter(
			(s) => (s as { subnet_type?: unknown }).subnet_type !== MAIN_SUBNET_TYPE
		)
	);

	function subnetType(subnet: Record<string, unknown>): string {
		return String(subnet.subnet_type ?? '');
	}

	function subnetLabel(subnet: Record<string, unknown>): string {
		return typeof subnet.name === 'string' && subnet.name ? subnet.name : subnetType(subnet);
	}

	let selectedType = $state<string>('');

	let selectedSubnet = $derived(
		editableSubnets.find((s) => subnetType(s as Record<string, unknown>) === selectedType) ?? null
	);

	let nameForm = $state('');
	let enabledForm = $state(true);
	let openNetworkForm = $state(false);
	let wanAccessForm = $state(true);
	let passwordForm = $state('');
	let showPassword = $state(false);
	let rateLimitForm = $state<string>('');

	let seededForType: string | null = null;
	$effect(() => {
		if (selectedType && selectedType !== seededForType) {
			const subnet = selectedSubnet as Record<string, unknown> | null;
			nameForm = typeof subnet?.name === 'string' ? subnet.name : '';
			enabledForm = subnet?.enabled !== false;
			openNetworkForm = subnet?.open_network === true;
			wanAccessForm = subnet?.wan_access !== false;
			rateLimitForm =
				typeof subnet?.rate_limit_pct === 'number' ? String(subnet.rate_limit_pct) : '';
			passwordForm = '';
			showPassword = false;
			seededForType = selectedType;
		}
	});

	let submitError: string | null = $state(null);

	// S3: clear the local password value on every exit from the confirm flow - cancel, error,
	// changed:false, or success - so a typed subnet password never lingers in memory/DOM longer
	// than necessary.
	function clearPasswordField() {
		passwordForm = '';
		showPassword = false;
	}

	/** Dialog layout: whether the edit dialog is showing (the selection outlives it). */
	let dialogOpen = $state(false);

	// The flag can flip while the dialog is open: close it rather than leave a gated form up.
	$effect(() => {
		if (!$experimentalWrites && dialogOpen) closeDialog();
	});

	function closeDialog() {
		dialogOpen = false;
		clearPasswordField();
		submitError = null;
	}

	/** Open the editor for one non-main subnet (the row menu's "Edit…"). */
	export function edit(type: string) {
		if (!$experimentalWrites) return;
		if (!editableSubnets.some((s) => subnetType(s as Record<string, unknown>) === type)) return;
		submitError = null;
		selectedType = type;
		if (layout === 'dialog') dialogOpen = true;
	}

	/** Ask to delete one non-main subnet (the row menu's "Delete…"). */
	export function remove(type: string) {
		if (!$experimentalWrites) return;
		if (!editableSubnets.some((s) => subnetType(s as Record<string, unknown>) === type)) return;
		selectedType = type;
		requestDelete();
	}

	function requestSave() {
		if (!selectedType) return;
		submitError = null;
		// The restart review replaces the edit dialog; an API error reopens it with the message.
		dialogOpen = false;

		const body: import('$api/types').SubnetConfigRequest = {
			subnet_type: selectedType,
			name: nameForm.trim() || undefined,
			enabled: enabledForm,
			open_network: openNetworkForm,
			wan_access: wanAccessForm
		};
		if (passwordForm) body.password = passwordForm;
		if (rateLimitForm !== '') {
			const parsed = Number(rateLimitForm);
			if (!Number.isNaN(parsed)) body.rate_limit_pct = parsed;
		}

		uiStore.confirm({
			title: 'Update Subnet',
			message: `Apply changes to the "${subnetLabel(selectedSubnet as Record<string, unknown>)}" subnet?`,
			details: REBOOT_DETAILS,
			confirmText: 'Apply & Restart Network',
			danger: true,
			onConfirm: async () => {
				try {
					const result = await securityWanStore.updateSubnet(networkId, body);
					if (!result.changed) {
						uiStore.info('Subnet is already set to that value.');
						return;
					}
					uiStore.success('Subnet settings applied. Your network is restarting.');
				} catch (error) {
					if (error instanceof ApiClientError) {
						submitError = error.detail;
						if (layout === 'dialog') dialogOpen = true;
						return;
					}
					uiStore.error(error instanceof Error ? error.message : 'Failed to update subnet');
				} finally {
					clearPasswordField();
				}
			},
			onCancel: clearPasswordField
		});
	}

	function requestDelete() {
		if (!selectedType) return;
		const typeToDelete = selectedType;
		uiStore.confirm({
			title: 'Delete Subnet',
			message: `Delete the "${subnetLabel(selectedSubnet as Record<string, unknown>)}" subnet?`,
			details: [
				...REBOOT_DETAILS,
				'Any devices currently connected to this subnet will need to reconnect.'
			],
			confirmText: 'Delete & Restart Network',
			danger: true,
			onConfirm: async () => {
				try {
					await securityWanStore.deleteSubnet(networkId, typeToDelete);
					uiStore.success('Subnet deleted. Your network is restarting.');
					selectedType = '';
					seededForType = null;
					dialogOpen = false;
				} catch (error) {
					uiStore.error(error instanceof Error ? error.message : 'Failed to delete subnet');
				}
			}
		});
	}
</script>

{#snippet editorFields()}
	<div class="form-grid">
		<div class="field">
			<label class="field-label" for="subnet-name-{networkId}">Name</label>
			<input
				id="subnet-name-{networkId}"
				class="input"
				type="text"
				bind:value={nameForm}
				disabled={wanState.applying}
			/>
		</div>
		<div class="field">
			<label class="field-label" for="subnet-rate-limit-{networkId}">Rate limit (%)</label>
			<input
				id="subnet-rate-limit-{networkId}"
				class="input"
				type="number"
				min="0"
				max="100"
				bind:value={rateLimitForm}
				disabled={wanState.applying}
			/>
		</div>
	</div>

	<div class="row">
		<label class="check">
			<input type="checkbox" bind:checked={enabledForm} disabled={wanState.applying} />
			Enabled
		</label>
		<label class="check">
			<input type="checkbox" bind:checked={openNetworkForm} disabled={wanState.applying} />
			Open network (no password)
		</label>
		<label class="check">
			<input type="checkbox" bind:checked={wanAccessForm} disabled={wanState.applying} />
			WAN access
		</label>
	</div>

	<div class="field">
		<label class="field-label" for="subnet-password-{networkId}">
			New password (leave blank to keep current)
		</label>
		<div class="input-group">
			<input
				id="subnet-password-{networkId}"
				class="input mono"
				type={showPassword ? 'text' : 'password'}
				placeholder="8–63 printable ASCII characters"
				bind:value={passwordForm}
				disabled={wanState.applying}
				autocomplete="new-password"
			/>
			<Button
				variant="secondary"
				type="button"
				aria-pressed={showPassword}
				label={showPassword ? 'Hide password' : 'Show password'}
				onclick={() => (showPassword = !showPassword)}
			>
				{showPassword ? 'Hide' : 'Show'}
			</Button>
		</div>
	</div>

	{#if submitError}
		<p class="field-error" role="alert">{submitError}</p>
	{/if}
{/snippet}

{#if layout === 'dialog'}
	<ExperimentalGate />
	<Modal
		open={dialogOpen && !!selectedSubnet}
		title="Edit subnet {selectedSubnet
			? subnetLabel(selectedSubnet as Record<string, unknown>)
			: ''}"
		onClose={closeDialog}
	>
		<div class="stack">
			{@render editorFields()}
			<div class="dialog-actions">
				<SafetyTag kind="restarts" />
				<Button
					variant="secondary"
					type="button"
					onclick={closeDialog}
					disabled={wanState.applying}
				>
					Cancel
				</Button>
				<Button type="button" variant="primary" onclick={requestSave} disabled={wanState.applying}>
					Save subnet
				</Button>
			</div>
		</div>
	</Modal>
{:else}
	<ExperimentalGate>
		<div class="stack">
			{#if editableSubnets.length === 0}
				<p class="t-meta">No other subnets to edit.</p>
			{:else}
				<div class="field subnet-field">
					<label class="field-label" for="subnet-select-{networkId}">Edit subnet</label>
					<select
						id="subnet-select-{networkId}"
						class="select"
						bind:value={selectedType}
						disabled={wanState.applying}
					>
						<option value="">Select a subnet…</option>
						{#each editableSubnets as subnet (subnetType(subnet as Record<string, unknown>))}
							<option value={subnetType(subnet as Record<string, unknown>)}>
								{subnetLabel(subnet as Record<string, unknown>)}
							</option>
						{/each}
					</select>
				</div>

				{#if selectedType}
					{@render editorFields()}

					<div class="row-between">
						<div class="row">
							<Button
								type="button"
								variant="danger-outline"
								onclick={requestDelete}
								disabled={wanState.applying}
							>
								Delete subnet
							</Button>
							<SafetyTag kind="restarts" />
						</div>
						<div class="row">
							<SafetyTag kind="restarts" />
							<Button
								type="button"
								variant="primary"
								onclick={requestSave}
								disabled={wanState.applying}
							>
								Save subnet
							</Button>
						</div>
					</div>
				{/if}
			{/if}
		</div>
	</ExperimentalGate>
{/if}

<style>
	.subnet-field {
		max-width: 320px;
	}

	.dialog-actions {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: var(--space-3);
	}
</style>
