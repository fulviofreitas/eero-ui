<!--
  EeroPortsCard

  Eero detail "Ethernet Ports" card. Extracted from routes/eeros/[id]/+page.svelte
  (WP5 decomposition).

  Per-port action controls (phase-6.0-revamp.md § 7 WP7, family 6) are an
  unverified, non-settings write (plan § 5) - self-contained here (like
  `BackupInternetCard`'s toggle), gated on `EERO_DASHBOARD_EXPERIMENTAL_WRITES`,
  every write goes through a `ConfirmDialog` naming "not verified end-to-end".
  A 422 `port_protected` response (the backend refuses a disruptive action
  against a gateway's WAN/uplink port) is rendered inline against that port's
  own card, not as a toast - every other failure is a toast.
-->
<script lang="ts">
	import { api, ApiClientError } from '$api/client';
	import { uiStore } from '$stores';
	import type { EeroDetail } from '$api/types';
	import { PORT_ACTIONS, type PortAction } from '$api/types';
	import { formatPortSpeed } from '#lib/utils/eero-format.js';
	import Button from '$components/common/Button.svelte';
	import Card from '$components/common/Card.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import Icon from '$components/common/Icon.svelte';
	import { experimentalWrites } from '#lib/stores/entitlements.js';

	interface Props {
		eeroId: string;
		ports: EeroDetail['ethernet_ports'];
	}

	let { eeroId, ports }: Props = $props();

	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';
	const PORT_ACTION_LABELS: Record<PortAction, string> = {
		ENABLE_DATA: 'Enable data',
		DISABLE_DATA: 'Disable data',
		ENABLE_POE: 'Enable PoE',
		DISABLE_POE: 'Disable PoE',
		ENABLE_PORT: 'Enable port',
		DISABLE_PORT: 'Disable port',
		RESTART_POWER: 'Restart power',
		ENABLE_PORT_SECURITY: 'Enable port security',
		DISABLE_PORT_SECURITY: 'Disable port security'
	};
	const DISRUPTIVE_PORT_ACTIONS: PortAction[] = ['DISABLE_DATA', 'DISABLE_POE', 'DISABLE_PORT'];

	let selectedAction = $state<Record<string, PortAction>>({});
	let applyingPort = $state<string | null>(null);
	let portErrors = $state<Record<string, string>>({});

	function portKey(portName: string | null, index: number): string {
		return portName ?? `port-${index}`;
	}

	function actionForPort(key: string): PortAction {
		return selectedAction[key] ?? PORT_ACTIONS[0];
	}

	function requestPortAction(portName: string | null, index: number) {
		if (!portName || !$experimentalWrites) return;
		const key = portKey(portName, index);
		const action = actionForPort(key);
		const disruptive = DISRUPTIVE_PORT_ACTIONS.includes(action);
		uiStore.confirm({
			title: 'Run Port Action',
			message: `Run "${PORT_ACTION_LABELS[action]}" on port "${portName}"?`,
			details: [
				NOT_VERIFIED_DETAIL,
				...(disruptive ? ['Whatever is connected to this port may lose connectivity.'] : [])
			],
			confirmText: 'Run Action',
			danger: disruptive,
			onConfirm: async () => {
				applyingPort = key;
				portErrors = { ...portErrors, [key]: '' };
				try {
					const result = await api.eeros.portAction(eeroId, portName, action);
					if (result.success) {
						uiStore.success(`Port action "${PORT_ACTION_LABELS[action]}" applied.`);
					}
				} catch (err) {
					if (err instanceof ApiClientError && err.type === 'port_protected') {
						portErrors = { ...portErrors, [key]: err.detail };
					} else {
						uiStore.error(err instanceof Error ? err.message : 'Failed to run port action');
					}
				} finally {
					applyingPort = null;
				}
			}
		});
	}
</script>

{#if ports && ports.length > 0}
	<Card title="Ethernet ports" meta="Port actions apply to one port at a time" class="span-12">
		{#snippet actions()}
			<span class="tag-safety tag-unverified">
				<Icon name="help-circle" size={14} />Not verified
			</span>
		{/snippet}
		<div class="tile-grid ports">
			{#each ports as port, i (portKey(port.port_name, i))}
				{@const key = portKey(port.port_name, i)}
				<div class="tile port">
					<div class="row-between">
						<span class="t-label">{port.port_name || `Port ${i + 1}`}</span>
						<span class="row">
							{#if port.is_wan_port}<span class="badge badge-info">WAN</span>{/if}
							{#if port.is_lte}<span class="badge badge-warning">LTE</span>{/if}
						</span>
					</div>
					<StatusBadge
						variant="status"
						status={port.has_carrier ? 'connected' : 'offline'}
						label={port.has_carrier
							? `Connected${port.speed ? ` · ${formatPortSpeed(port.speed)}` : ''}`
							: 'No link'}
					/>
					<span class="t-meta">
						{port.neighbor_location
							? `To ${port.neighbor_location}${port.neighbor_port ? ` (${port.neighbor_port})` : ''}`
							: '—'}
					</span>
					<div class="row port-action">
						<select
							class="select select-sm"
							bind:value={selectedAction[key]}
							disabled={!$experimentalWrites || applyingPort === key}
							aria-label="Port action for {port.port_name || `port ${i + 1}`}"
						>
							{#each PORT_ACTIONS as action (action)}
								<option value={action}>{PORT_ACTION_LABELS[action]}</option>
							{/each}
						</select>
						<Button
							size="sm"
							onclick={() => requestPortAction(port.port_name, i)}
							disabled={!$experimentalWrites || !port.port_name}
							loading={applyingPort === key}
						>
							Run
						</Button>
					</div>
					{#if !$experimentalWrites}
						<span class="disabled-reason">Disabled by operator</span>
					{/if}
					{#if portErrors[key]}
						<p class="field-error" role="alert">{portErrors[key]}</p>
					{/if}
				</div>
			{/each}
		</div>
		{#if !$experimentalWrites}
			<p class="t-meta">
				Port actions are off: set <code>EERO_DASHBOARD_EXPERIMENTAL_WRITES=true</code> to enable.
			</p>
		{/if}
	</Card>
{/if}

<style>
	.port-action {
		flex-wrap: nowrap;
	}

	.port-action .select {
		flex: 1;
		min-width: 0;
	}
</style>
