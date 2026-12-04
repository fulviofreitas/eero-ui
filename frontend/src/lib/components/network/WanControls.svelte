<!--
  WanControls

  WP8 settings-class write controls for the "wan" family
  (phase-6.0-revamp.md § 5, § 7 WP8, family 10): the multi-static-IP form
  and the bulk secondary-WAN deny table. Attaches to SecurityWanCard's
  `wanControls` snippet seam. The per-device secondary-WAN toggle lives on
  the device detail page instead (`DeviceSecondaryWanToggle.svelte`).

  Every write here is treated as rebooting the whole mesh: gated behind
  ExperimentalGate, confirmed through a danger dialog naming the reboot and
  the operator's own disconnection, and never two settings writes in one
  Save.
-->
<script lang="ts">
	import { securityWanStore, uiStore } from '$stores';
	import { ApiClientError } from '$api/client';
	import { isValidIpv4 } from '#lib/utils/ip-address.js';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import Button from '$components/common/Button.svelte';
	import type { SecondaryWanDeviceEntry } from '$api/types';

	interface Props {
		networkId: string;
		/** Which form to render: the multi-static-IP row form, the secondary-WAN list, or both. */
		part?: 'all' | 'multistaticip' | 'secondary-wan';
		/** Suppress this control's own "disabled by operator" note - the parent renders its own. */
		silent?: boolean;
	}

	let { networkId, part = 'all', silent = false }: Props = $props();

	let wanState = $derived($securityWanStore);

	const REBOOT_DETAILS = [
		'Every eero on this network will restart, and all connected devices will lose internet ' +
			'access for a short time.',
		'If you are connected to this network right now, you will lose your own connection while ' +
			'it restarts.'
	];

	// --- Multi-static-IP -------------------------------------------------

	let msipEnabled = $state(false);
	let routerIp = $state('');
	let subnetIp = $state('');
	let subnetMask = $state('');
	let natStart = $state('');
	let natEnd = $state('');
	let msipError: string | null = $state(null);

	let msipFieldErrors = $derived.by(() => {
		const errors: Record<string, string> = {};
		if (msipEnabled) {
			if (!isValidIpv4(routerIp)) errors.routerIp = 'Enter a valid IPv4 address';
			if (!isValidIpv4(subnetIp)) errors.subnetIp = 'Enter a valid IPv4 address';
			if (!isValidIpv4(subnetMask)) errors.subnetMask = 'Enter a valid IPv4 subnet mask';
			if (natStart && !isValidIpv4(natStart)) errors.natStart = 'Enter a valid IPv4 address';
			if (natEnd && !isValidIpv4(natEnd)) errors.natEnd = 'Enter a valid IPv4 address';
		}
		return errors;
	});

	function msipValue(id: string): string {
		if (id === 'msip-router-ip') return routerIp;
		if (id === 'msip-subnet-ip') return subnetIp;
		if (id === 'msip-subnet-mask') return subnetMask;
		if (id === 'msip-nat-start') return natStart;
		return natEnd;
	}

	function setMsipField(id: string, value: string) {
		if (id === 'msip-router-ip') routerIp = value;
		else if (id === 'msip-subnet-ip') subnetIp = value;
		else if (id === 'msip-subnet-mask') subnetMask = value;
		else if (id === 'msip-nat-start') natStart = value;
		else if (id === 'msip-nat-end') natEnd = value;
	}

	let msipValid = $derived(!msipEnabled || Object.keys(msipFieldErrors).length === 0);

	function requestMultiStaticIpSave() {
		if (!msipValid) return;
		msipError = null;

		const body: import('$api/types').MultiStaticIpUpdateRequest = { enabled: msipEnabled };
		if (msipEnabled) {
			body.type = 'P';
			body.multistaticip_settings = {
				router_ip: routerIp,
				subnet_ip: subnetIp,
				subnet_mask: subnetMask
			};
			if (natStart && natEnd) {
				body.multistaticip_settings_nat_portfwd = {
					subnet_ip_start: natStart,
					subnet_ip_end: natEnd
				};
			}
		}

		uiStore.confirm({
			title: 'Update Multi-Static-IP',
			changes: [
				{
					label: 'Multi-static IP',
					current: wanState.multistaticip?.configured ? 'Configured' : 'Not configured',
					next: msipEnabled ? `${routerIp} · ${subnetIp}/${subnetMask}` : 'Off'
				}
			],
			message: `${msipEnabled ? 'Enable' : 'Disable'} multi-static-IP for this network?`,
			details: REBOOT_DETAILS,
			confirmText: 'Apply & Restart Network',
			danger: true,
			onConfirm: async () => {
				try {
					const result = await securityWanStore.updateMultiStaticIp(networkId, body);
					if (!result.changed) {
						uiStore.info('Multi-static-IP is already set to that value.');
						return;
					}
					uiStore.success('Multi-static-IP applied. Your network is restarting.');
				} catch (error) {
					if (error instanceof ApiClientError) {
						msipError = error.detail;
						return;
					}
					uiStore.error(
						error instanceof Error ? error.message : 'Failed to update multi-static-IP'
					);
				}
			}
		});
	}

	// --- Secondary WAN: bulk deny table -----------------------------------

	let denyByMac = $state<Record<string, boolean>>({});

	function toggleDeny(mac: string) {
		denyByMac = { ...denyByMac, [mac]: !denyByMac[mac] };
	}

	let pendingEntries = $derived(
		Object.entries(denyByMac).map(([mac, deny]): SecondaryWanDeviceEntry => ({
			mac,
			secondary_wan_deny_access: deny
		}))
	);

	function requestSecondaryWanSave() {
		if (pendingEntries.length === 0) return;
		uiStore.confirm({
			title: 'Update Secondary WAN Access',
			message: `Apply secondary-WAN access changes to ${pendingEntries.length} device(s)?`,
			details: REBOOT_DETAILS,
			confirmText: 'Apply & Restart Network',
			danger: true,
			onConfirm: async () => {
				try {
					await securityWanStore.updateSecondaryWanConfig(networkId, { devices: pendingEntries });
					uiStore.success('Secondary WAN access applied. Your network is restarting.');
					denyByMac = {};
				} catch (error) {
					uiStore.error(
						error instanceof Error ? error.message : 'Failed to update secondary WAN access'
					);
				}
			}
		});
	}
</script>

{#snippet msipField(id: string, label: string, error: string | undefined, placeholder = '')}
	<div class="field">
		<label class="field-label" for="{id}-{networkId}">{label}</label>
		<input
			id="{id}-{networkId}"
			class="input mono"
			type="text"
			{placeholder}
			aria-invalid={error ? 'true' : undefined}
			value={msipValue(id)}
			oninput={(e) => setMsipField(id, e.currentTarget.value)}
			disabled={wanState.applying}
		/>
		{#if error}<p class="field-error" role="alert">{error}</p>{/if}
	</div>
{/snippet}

<ExperimentalGate {silent}>
	<div class="stack">
		{#if part !== 'secondary-wan'}
			<div class="stack-sm">
				<label class="check">
					<input type="checkbox" bind:checked={msipEnabled} disabled={wanState.applying} />
					Enabled
				</label>

				{#if msipEnabled}
					<div class="msip-grid">
						{@render msipField('msip-router-ip', 'Router IP', msipFieldErrors.routerIp)}
						{@render msipField('msip-subnet-ip', 'Subnet IP', msipFieldErrors.subnetIp)}
						{@render msipField('msip-subnet-mask', 'Subnet mask', msipFieldErrors.subnetMask)}
						{@render msipField(
							'msip-nat-start',
							'NAT port start',
							msipFieldErrors.natStart,
							'Optional'
						)}
						{@render msipField('msip-nat-end', 'NAT port end', msipFieldErrors.natEnd, 'Optional')}
					</div>
				{/if}

				{#if msipError}<p class="field-error" role="alert">{msipError}</p>{/if}

				<div class="row">
					<Button
						type="button"
						variant="primary"
						size="sm"
						onclick={requestMultiStaticIpSave}
						disabled={wanState.applying || !msipValid}
					>
						Save multi-static IP
					</Button>
				</div>
			</div>
		{/if}

		{#if part !== 'multistaticip'}
			<div class="stack-sm">
				<p class="t-meta">
					eero does not report the current per-device state here, so this list shows only the
					changes you are about to send. You can also set it on each device's page.
				</p>
				{#each Object.entries(denyByMac) as [mac, deny] (mac)}
					<label class="check">
						<input type="checkbox" checked={deny} onchange={() => toggleDeny(mac)} />
						<span class="mono">{mac}</span>
						<span class="t-meta">{deny ? 'deny' : 'allow'}</span>
					</label>
				{/each}
				<div class="field mac-field">
					<label class="field-label" for="wan-deny-mac-{networkId}">Add device MAC</label>
					<input
						id="wan-deny-mac-{networkId}"
						class="input mono"
						type="text"
						placeholder="aa:bb:cc:dd:ee:ff"
						aria-describedby="wan-deny-mac-help-{networkId}"
						disabled={wanState.applying}
						onkeydown={(event) => {
							if (event.key === 'Enter') {
								const input = event.currentTarget as HTMLInputElement;
								const mac = input.value.trim().toLowerCase();
								if (mac) {
									denyByMac = { ...denyByMac, [mac]: true };
									input.value = '';
								}
							}
						}}
					/>
					<p class="field-help" id="wan-deny-mac-help-{networkId}">Press Enter to add it.</p>
				</div>
				<div class="row">
					<Button
						type="button"
						variant="primary"
						onclick={requestSecondaryWanSave}
						disabled={wanState.applying || pendingEntries.length === 0}
					>
						Apply secondary WAN access
					</Button>
				</div>
			</div>
		{/if}
	</div>
</ExperimentalGate>

<style>
	.msip-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: var(--space-3);
	}

	.mac-field {
		max-width: 420px;
	}
</style>
