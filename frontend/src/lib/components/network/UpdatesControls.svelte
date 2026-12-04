<!--
  UpdatesControls

  Settings-class write control for the "updates" family: "Apply update". Attaches
  to SecurityWanCard's `updatesControls` snippet seam. Shown only when
  `security.updates.available` is truthy.

  Reboot-class by design: every node reboots (`scope: "all_nodes"`), so this
  is gated behind ExperimentalGate and confirmed through a danger dialog
  naming the reboot and the operator's own disconnection; the button carries the one
  "Restarts network" tag of the Firmware card. The backend 409s
  with `no_update_available`/`update_in_progress` rather than a `changed`
  flag - both are shown as an inline note rather than the applying state.
-->
<script lang="ts">
	import { securityWanStore, uiStore } from '$stores';
	import { ApiClientError } from '$api/client';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import Button from '$components/common/Button.svelte';
	import SafetyTag from '$components/common/SafetyTag.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	let wanState = $derived($securityWanStore);

	let updates = $derived((wanState.security?.updates as { available?: unknown } | null) ?? null);
	let updateAvailable = $derived(Boolean(updates?.available));

	let note: string | null = $state(null);

	function requestApply() {
		note = null;
		uiStore.confirm({
			title: 'Apply Firmware Update',
			message: 'Apply the pending firmware update to every node on this network?',
			details: [
				'Every eero on this network will restart, one at a time or all together depending on ' +
					'the update, and all connected devices will lose internet access for a short time.',
				'If you are connected to this network right now, you will lose your own connection ' +
					'while it restarts.'
			],
			confirmText: 'Apply & Restart Network',
			danger: true,
			onConfirm: async () => {
				try {
					await securityWanStore.applyNetworkUpdate(networkId);
					uiStore.success('Update applied. Every node is restarting.');
				} catch (error) {
					if (error instanceof ApiClientError && error.status === 409) {
						note = error.detail;
						return;
					}
					uiStore.error(error instanceof Error ? error.message : 'Failed to apply update');
				}
			}
		});
	}
</script>

{#if updateAvailable}
	<ExperimentalGate>
		<span class="row">
			{#if note}<span class="t-meta">{note}</span>{/if}
			<SafetyTag kind="restarts" />
			<Button type="button" variant="primary" onclick={requestApply} loading={wanState.applying}>
				Apply update
			</Button>
		</span>
	</ExperimentalGate>
{/if}
