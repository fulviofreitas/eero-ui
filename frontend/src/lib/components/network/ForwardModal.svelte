<!--
  ForwardModal

  Create/edit form for a port forward (phase-6.0-revamp.md § 7 WP7, family
  8). Shared between "Add Forward" and each row's "Edit" action - `forward`
  is `null` for create. Client-side validation mirrors the backend's own
  checks (`network-forms.ts`); the backend re-validates everything.
-->
<script lang="ts">
	import Modal from '$components/common/Modal.svelte';
	import Button from '$components/common/Button.svelte';
	import type { ForwardSummary } from '$api/types';
	import { isPrivateIpv4, isValidPort } from '#lib/utils/network-forms.js';

	interface Props {
		open: boolean;
		forward: ForwardSummary | null;
		submitting: boolean;
		onClose: () => void;
		onSubmit: (values: {
			clientPort: number;
			gatewayPort: number;
			ip: string;
			protocol: 'tcp' | 'udp' | 'both';
			description: string;
			enabled: boolean;
		}) => void;
	}

	let { open, forward, submitting, onClose, onSubmit }: Props = $props();

	let clientPort = $state('');
	let gatewayPort = $state('');
	let ip = $state('');
	let protocol = $state<'tcp' | 'udp' | 'both'>('tcp');
	let description = $state('');
	let enabled = $state(true);

	$effect(() => {
		if (open) {
			clientPort = forward?.client_port != null ? String(forward.client_port) : '';
			gatewayPort = forward?.gateway_port != null ? String(forward.gateway_port) : '';
			ip = forward?.ip ?? '';
			protocol = (forward?.protocol as 'tcp' | 'udp' | 'both') ?? 'tcp';
			description = forward?.description ?? '';
			enabled = forward?.enabled ?? true;
		}
	});

	let clientPortValid = $derived(isValidPort(Number(clientPort)));
	let gatewayPortValid = $derived(isValidPort(Number(gatewayPort)));
	let ipValid = $derived(isPrivateIpv4(ip));
	let valid = $derived(clientPortValid && gatewayPortValid && ipValid);

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (!valid) return;
		onSubmit({
			clientPort: Number(clientPort),
			gatewayPort: Number(gatewayPort),
			ip: ip.trim(),
			protocol,
			description: description.trim(),
			enabled
		});
	}
</script>

<Modal {open} title={forward ? 'Edit forward' : 'Add forward'} {onClose}>
	<form onsubmit={handleSubmit}>
		<div class="form-row">
			<div>
				<label class="field-label modal-label" for="forward-client-port-input">Client port</label>
				<input
					id="forward-client-port-input"
					class="input modal-input"
					type="number"
					min="1"
					max="65535"
					bind:value={clientPort}
					disabled={submitting}
				/>
			</div>
			<div>
				<label class="field-label modal-label" for="forward-gateway-port-input">Gateway port</label>
				<input
					id="forward-gateway-port-input"
					class="input modal-input"
					type="number"
					min="1"
					max="65535"
					bind:value={gatewayPort}
					disabled={submitting}
				/>
			</div>
		</div>

		<label class="field-label modal-label" for="forward-ip-input">IP (private IPv4)</label>
		<input
			id="forward-ip-input"
			class="input modal-input"
			type="text"
			placeholder="192.168.1.100"
			bind:value={ip}
			disabled={submitting}
		/>

		<label class="field-label modal-label" for="forward-protocol-select">Protocol</label>
		<select
			id="forward-protocol-select"
			class="select modal-input"
			bind:value={protocol}
			disabled={submitting}
		>
			<option value="tcp">TCP</option>
			<option value="udp">UDP</option>
			<option value="both">Both</option>
		</select>

		<label class="field-label modal-label" for="forward-description-input">
			Description (optional)
		</label>
		<input
			id="forward-description-input"
			class="input modal-input"
			type="text"
			maxlength="64"
			bind:value={description}
			disabled={submitting}
		/>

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

	.form-row {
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
