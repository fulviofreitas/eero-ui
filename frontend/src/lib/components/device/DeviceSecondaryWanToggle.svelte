<!--
  DeviceSecondaryWanToggle

  Per-device secondary-WAN-access deny toggle (phase-6.0-revamp.md § 5,
  § 7 WP8, family 10): `PUT /devices/{id}/secondary-wan-access`. Rendered
  in the device detail page's Danger zone.

  Settings-class by its own SDK docstring - treated as a mesh reboot: gated
  on the experimental-writes flag (disabled with a visible reason when off), confirmed through a danger dialog naming the
  reboot and the operator's own disconnection, pessimistic (no optimistic
  flip). No getter is exposed on `DeviceDetail`, so this control tracks its
  own local last-known state rather than the device's true current value -
  a documented gap, not a silent skip.
-->
<script lang="ts">
	import { devicesStore, uiStore } from '$stores';
	import { experimentalWrites } from '#lib/stores/entitlements.js';
	import Button from '$components/common/Button.svelte';
	import SettingRow from '$components/common/SettingRow.svelte';

	interface Props {
		deviceId: string;
	}

	let { deviceId }: Props = $props();

	let denied = $state(false);
	let applying = $state(false);

	const REBOOT_DETAILS = [
		'Every eero on this network will restart, and all connected devices will lose internet ' +
			'access for a short time.',
		'If you are connected to this network right now, you will lose your own connection while ' +
			'it restarts.'
	];

	function requestToggle() {
		if (!$experimentalWrites) return;
		const nextDeny = !denied;
		uiStore.confirm({
			title: 'Update Secondary WAN Access',
			message: `${nextDeny ? 'Deny' : 'Allow'} secondary-WAN access for this device?`,
			details: REBOOT_DETAILS,
			confirmText: nextDeny ? 'Deny & Restart Network' : 'Allow & Restart Network',
			danger: true,
			onConfirm: async () => {
				applying = true;
				try {
					const changed = await devicesStore.setSecondaryWanAccess(deviceId, nextDeny);
					if (!changed) {
						uiStore.info('Secondary WAN access is already set to that value.');
						return;
					}
					denied = nextDeny;
					uiStore.success('Secondary WAN access applied. Your network is restarting.');
				} catch (error) {
					uiStore.error(
						error instanceof Error ? error.message : 'Failed to update secondary WAN access'
					);
				} finally {
					applying = false;
				}
			}
		});
	}
</script>

<SettingRow
	label="Secondary WAN access"
	help="Deny keeps this device on the primary internet connection only; backup internet will not carry its traffic."
	safety={['restarts']}
	value={denied ? 'Denied' : 'Allowed'}
	disabledReason={$experimentalWrites
		? undefined
		: 'Disabled by operator: set EERO_DASHBOARD_EXPERIMENTAL_WRITES=true to enable.'}
>
	{#snippet control({ describedBy, disabled })}
		<Button
			size="sm"
			variant="danger-outline"
			onclick={requestToggle}
			loading={applying}
			{disabled}
			aria-describedby={describedBy}
		>
			{denied ? 'Allow secondary WAN access' : 'Deny secondary WAN access'}
		</Button>
	{/snippet}
</SettingRow>
