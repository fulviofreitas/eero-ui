<!--
  EeroActionsCard

  The eero detail page's Danger zone: Reboot (confirmed by the page) and the node action
  (unverified and gated on the experimental-writes flag; disabled with a visible reason when
  the flag is off). Every action confirms before it runs.
-->
<script lang="ts">
	import { api } from '$api/client';
	import { uiStore } from '$stores';
	import Button from '$components/common/Button.svelte';
	import Card from '$components/common/Card.svelte';
	import SettingRow from '$components/common/SettingRow.svelte';
	import Icon from '$components/common/Icon.svelte';
	import { experimentalWrites } from '#lib/stores/entitlements.js';
	import { NODE_ACTIONS, type NodeAction } from '$api/types';

	interface Props {
		eeroId: string;
		/** Shown in the help text, e.g. "Living Room". */
		name?: string;
		isGateway?: boolean;
		loading: boolean;
		onReboot: () => void;
	}

	let { eeroId, name = 'this eero', isGateway = false, loading, onReboot }: Props = $props();

	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';
	const NODE_ACTION_LABELS: Record<NodeAction, string> = {
		POWER_CYCLE_ALL_PORTS: 'Power-cycle all ports',
		POWER_CYCLE_ALL_PORTS_AND_REBOOT: 'Power-cycle all ports and reboot'
	};

	let selectedNodeAction = $state<NodeAction>(NODE_ACTIONS[0]);
	let nodeActionApplying = $state(false);

	function requestNodeAction() {
		if (!$experimentalWrites) return;
		const action = selectedNodeAction;
		const reboots = action === 'POWER_CYCLE_ALL_PORTS_AND_REBOOT';
		uiStore.confirm({
			title: 'Run Node Action',
			message: `Run "${NODE_ACTION_LABELS[action]}" on this eero?`,
			details: [
				NOT_VERIFIED_DETAIL,
				'Wired clients on this eero will drop while ports renegotiate.',
				...(reboots ? ['This action reboots this node.'] : [])
			],
			confirmText: 'Run Action',
			danger: reboots,
			onConfirm: async () => {
				nodeActionApplying = true;
				try {
					const result = await api.eeros.nodeAction(eeroId, action);
					if (result.success) {
						uiStore.success(
							result.reboots_node
								? 'Node action started; this eero is rebooting.'
								: 'Node action started.'
						);
					}
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to run node action');
				} finally {
					nodeActionApplying = false;
				}
			}
		});
	}
</script>

<!-- SettingRow prints "—" for a missing value; these rows are actions with no current value. -->
{#snippet noValue()}{/snippet}

<Card title="Danger zone" danger flush>
	{#if isGateway}
		<div class="callout callout-warning gateway-note" role="note">
			<Icon name="alert-triangle" size={16} />
			<div>
				<p class="callout-title">This is the gateway</p>
				<p>
					Rebooting or power-cycling it drops the internet for the whole network for a short time.
				</p>
			</div>
		</div>
	{/if}
	<div class="setting-list">
		<SettingRow
			label="Reboot eero"
			value={noValue}
			help="Restarts {name} only. Devices connected to it are offline for a short time."
		>
			{#snippet control()}
				<Button size="sm" variant="danger-outline" icon="refresh" onclick={onReboot} {loading}>
					Reboot
				</Button>
			{/snippet}
		</SettingRow>
		<SettingRow
			label="Node action"
			value={noValue}
			help="Power-cycles every Ethernet port, optionally followed by a reboot."
			safety={['restarts', 'unverified']}
			disabledReason={$experimentalWrites
				? undefined
				: 'Disabled by operator: set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable.'}
		>
			{#snippet control({ describedBy, disabled })}
				<div class="row node-action">
					<label class="sr-only" for="node-action-select">Node Action</label>
					<select
						id="node-action-select"
						class="select select-sm select-auto"
						bind:value={selectedNodeAction}
						disabled={disabled || nodeActionApplying}
						aria-describedby={describedBy}
					>
						{#each NODE_ACTIONS as action (action)}
							<option value={action}>{NODE_ACTION_LABELS[action]}</option>
						{/each}
					</select>
					<Button
						size="sm"
						variant="danger-outline"
						onclick={requestNodeAction}
						{disabled}
						loading={nodeActionApplying}
					>
						Run
					</Button>
				</div>
			{/snippet}
		</SettingRow>
	</div>
</Card>

<style>
	.gateway-note {
		margin: var(--space-4) var(--space-4) 0;
	}

	.node-action {
		flex-wrap: nowrap;
	}
</style>
