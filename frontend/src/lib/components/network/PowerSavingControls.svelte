<!--
  PowerSavingControls

  Settings-class write controls for the "power-thread" family: the power-saving and
  power-saving-schedule switches, as two setting rows for the Power saving card under
  Updates & hardware.

  Every write here is treated as rebooting the whole mesh: gated by the experimental-writes flag
  (shown disabled with "Disabled by operator" when it is off), confirmed through a danger dialog
  with the current and new value and the restart, pessimistic (the switch snaps back on cancel
  or failure), and never two settings writes in one Save. `changed: false` shows an "already
  set" info toast. The schedules themselves are not settings-class (PowerSavingSchedulesCard).
-->
<script lang="ts">
	import { securityWanStore, uiStore } from '$stores';
	import { experimentalWrites } from '#lib/stores/entitlements.js';
	import SettingRow from '$components/common/SettingRow.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	let wanState = $derived($securityWanStore);

	// Both switches restart the network and are not live-verified: the rows carry only the
	// "Restarts network" tag, and the confirm dialog carries the "not verified" note.
	const REBOOT_DETAILS = [
		'Every eero on this network will restart, and all connected devices will lose internet ' +
			'access for a short time.',
		'If you are connected to this network right now, you will lose your own connection while ' +
			'it restarts.',
		'This action is not verified end-to-end against the eero cloud.'
	];

	let powerSaving = $derived(
		(wanState.advanced?.power_saving as {
			enable?: unknown;
			power_saving_schedule_enabled?: unknown;
		} | null) ?? null
	);
	let enabled = $derived(Boolean(powerSaving?.enable));
	let scheduleEnabled = $derived(Boolean(powerSaving?.power_saving_schedule_enabled));
	let reason = $derived(
		!$experimentalWrites
			? 'Disabled by operator'
			: wanState.applying
				? 'Another change is being applied'
				: undefined
	);

	function onOff(value: boolean): string {
		return value ? 'On' : 'Off';
	}

	function requestToggle(
		field: 'enable' | 'schedule_enabled',
		label: string,
		previous: boolean,
		inputEl: HTMLInputElement
	) {
		const nextEnabled = !previous;
		const revert = () => {
			inputEl.checked = previous;
		};
		// Handler-side guard: no write while the experimental-writes flag is off.
		if (!$experimentalWrites) {
			revert();
			return;
		}
		uiStore.confirm({
			title: `Update ${label}`,
			message: `${nextEnabled ? 'Enable' : 'Disable'} ${label.toLowerCase()} for this network?`,
			changes: [{ label, current: onOff(previous), next: onOff(nextEnabled) }],
			details: REBOOT_DETAILS,
			confirmText: nextEnabled ? 'Enable & Restart Network' : 'Disable & Restart Network',
			danger: true,
			onCancel: revert,
			onConfirm: async () => {
				try {
					const body =
						field === 'enable' ? { enable: nextEnabled } : { schedule_enabled: nextEnabled };
					const result = await securityWanStore.updatePowerSaving(networkId, body);
					if (!result.changed) {
						revert();
						uiStore.info(`${label} is already set to that value.`);
						return;
					}
					uiStore.success(`${label} applied. Your network is restarting.`);
				} catch (error) {
					revert();
					uiStore.error(error instanceof Error ? error.message : `Failed to update ${label}`);
				}
			}
		});
	}
</script>

<SettingRow
	label="Power saving"
	help="Lowers eero power use when the network is quiet."
	safety={['restarts']}
	disabledReason={reason}
	value={onOff(enabled)}
>
	{#snippet control(ctx)}
		<input
			class="switch"
			type="checkbox"
			role="switch"
			aria-label="Power saving"
			aria-describedby={ctx.describedBy}
			checked={enabled}
			disabled={ctx.disabled}
			onchange={(e) => requestToggle('enable', 'Power saving', enabled, e.currentTarget)}
		/>
	{/snippet}
</SettingRow>
<SettingRow
	label="Power-saving schedule"
	help="Follows the schedules below."
	safety={['restarts']}
	disabledReason={reason}
	value={onOff(scheduleEnabled)}
>
	{#snippet control(ctx)}
		<input
			class="switch"
			type="checkbox"
			role="switch"
			aria-label="Power-saving schedule"
			aria-describedby={ctx.describedBy}
			checked={scheduleEnabled}
			disabled={ctx.disabled}
			onchange={(e) =>
				requestToggle(
					'schedule_enabled',
					'Power-saving schedule',
					scheduleEnabled,
					e.currentTarget
				)}
		/>
	{/snippet}
</SettingRow>
