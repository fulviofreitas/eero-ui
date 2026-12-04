<!--
  WanControls

  Settings-class write controls for the "wan" family, rendered under Internet & WAN:
  - `multistaticip`: the "Multi-static IP" card. The switch and the address fields are a form
    (no write on their own); the card footer shows Discard changes / Save only while the form
    differs from the stored state, Save stays disabled with the reason beside it until the
    fields are valid, and Save carries the "Restarts network" tag.
  - `secondary-wan`: the bulk secondary-WAN deny list (inside SecurityWanCard's "Secondary WAN
    access" card), with the tag on its Apply button.
  The per-device secondary-WAN toggle lives on the device detail page instead
  (`DeviceSecondaryWanToggle.svelte`).

  Every write here is treated as rebooting the whole mesh and is not verified end-to-end: gated
  by the experimental-writes flag (shown disabled with "Disabled by operator", and every handler
  returns early when it is off), confirmed through a danger dialog naming the reboot, the
  operator's own disconnection and the "not verified" note, and never two settings writes in
  one Save.
-->
<script lang="ts">
	import { securityWanStore, uiStore } from '$stores';
	import { ApiClientError } from '$api/client';
	import { experimentalWrites } from '#lib/stores/entitlements.js';
	import { isValidIpv4 } from '#lib/utils/ip-address.js';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import Button from '$components/common/Button.svelte';
	import Card from '$components/common/Card.svelte';
	import SettingRow from '$components/common/SettingRow.svelte';
	import SafetyTag from '$components/common/SafetyTag.svelte';
	import type { SecondaryWanDeviceEntry } from '$api/types';

	interface Props {
		networkId: string;
		/** Which part to render: the multi-static-IP card, the secondary-WAN list, or both. */
		part?: 'all' | 'multistaticip' | 'secondary-wan';
	}

	let { networkId, part = 'all' }: Props = $props();

	let wanState = $derived($securityWanStore);

	const REBOOT_DETAILS = [
		'Every eero on this network will restart, and all connected devices will lose internet ' +
			'access for a short time.',
		'If you are connected to this network right now, you will lose your own connection while ' +
			'it restarts.',
		'This action is not verified end-to-end against the eero cloud.'
	];
	const APPLYING_REASON = 'Another change is being applied';

	// --- Multi-static-IP -------------------------------------------------

	let configured = $derived(Boolean(wanState.multistaticip?.configured));
	let msipEnabled = $state(false);
	/** Set once the operator edits the form; until then the switch follows the stored state. */
	let msipTouched = $state(false);
	let routerIp = $state('');
	let subnetIp = $state('');
	let subnetMask = $state('');
	let natStart = $state('');
	let natEnd = $state('');
	let msipError: string | null = $state(null);

	$effect(() => {
		const stored = configured;
		if (!msipTouched) msipEnabled = stored;
	});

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
		msipTouched = true;
		if (id === 'msip-router-ip') routerIp = value;
		else if (id === 'msip-subnet-ip') subnetIp = value;
		else if (id === 'msip-subnet-mask') subnetMask = value;
		else if (id === 'msip-nat-start') natStart = value;
		else if (id === 'msip-nat-end') natEnd = value;
	}

	let msipValid = $derived(!msipEnabled || Object.keys(msipFieldErrors).length === 0);
	let msipDirty = $derived(
		msipEnabled !== configured ||
			[routerIp, subnetIp, subnetMask, natStart, natEnd].some((v) => v.trim() !== '')
	);
	/** Why the multi-static-IP switch is disabled, under its label. */
	let msipGateReason = $derived(
		!$experimentalWrites ? 'Disabled by operator' : wanState.applying ? APPLYING_REASON : undefined
	);
	/** Why Save is disabled, beside it in the footer. */
	let msipSaveReason = $derived.by((): string | undefined => {
		if (wanState.applying) return APPLYING_REASON;
		if (msipValid) return undefined;
		if (![routerIp, subnetIp, subnetMask].every((v) => v.trim() !== '')) {
			return 'Enter the router IP, subnet IP and subnet mask';
		}
		return 'Fix the highlighted fields first';
	});
	let msipFooterVisible = $derived($experimentalWrites && msipDirty);

	function toggleMsip(checked: boolean) {
		msipTouched = true;
		msipEnabled = checked;
	}

	function discardMsipChanges() {
		routerIp = '';
		subnetIp = '';
		subnetMask = '';
		natStart = '';
		natEnd = '';
		msipError = null;
		msipTouched = false;
		msipEnabled = configured;
	}

	function requestMultiStaticIpSave() {
		if (!$experimentalWrites) return;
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
					discardMsipChanges();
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
		if (!$experimentalWrites) return;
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
	{@const value = msipValue(id)}
	{@const showError = !!error && value.trim() !== ''}
	<div class="field">
		<label class="field-label" for="{id}-{networkId}">{label}</label>
		<input
			id="{id}-{networkId}"
			class="input mono"
			type="text"
			{placeholder}
			aria-invalid={showError ? 'true' : undefined}
			aria-describedby={showError ? `${id}-${networkId}-error` : undefined}
			{value}
			oninput={(e) => setMsipField(id, e.currentTarget.value)}
			disabled={wanState.applying}
		/>
		{#if showError}<p class="field-error" id="{id}-{networkId}-error" role="alert">{error}</p>{/if}
	</div>
{/snippet}

<!-- The dirty-form footer: why Save is disabled (if it is), Discard changes, then the restart
     tag beside Save. -->
{#snippet msipFooter()}
	{#if msipSaveReason}
		<span class="disabled-reason" id="msip-save-reason-{networkId}">{msipSaveReason}</span>
	{/if}
	<Button
		type="button"
		variant="secondary"
		onclick={discardMsipChanges}
		disabled={wanState.applying}
	>
		Discard changes
	</Button>
	<span class="row">
		<SafetyTag kind="restarts" />
		<Button
			type="button"
			variant="primary"
			onclick={requestMultiStaticIpSave}
			disabled={!!msipSaveReason}
			aria-describedby={msipSaveReason ? `msip-save-reason-${networkId}` : undefined}
		>
			Save
		</Button>
	</span>
{/snippet}

{#if part !== 'secondary-wan'}
	<Card
		title="Multi-static IP"
		meta="A block of static public IPs from your provider"
		footer={msipFooterVisible ? msipFooter : undefined}
	>
		<div class="stack">
			<SettingRow
				label="Route static IPs"
				help={configured
					? 'A block of static public IPs is routed to this network.'
					: 'Route a block of static public IPs from your provider.'}
				disabledReason={msipGateReason}
				value={configured ? 'Configured' : 'Not configured'}
			>
				{#snippet control(ctx)}
					<input
						class="switch"
						type="checkbox"
						role="switch"
						aria-label="Multi-static IP"
						aria-describedby={ctx.describedBy}
						checked={msipEnabled}
						disabled={ctx.disabled}
						onchange={(e) => toggleMsip(e.currentTarget.checked)}
					/>
				{/snippet}
			</SettingRow>

			{#if msipEnabled && $experimentalWrites}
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
		</div>
	</Card>
{/if}

{#if part !== 'multistaticip'}
	<ExperimentalGate>
		<div class="stack-sm">
			<p class="t-meta">
				eero does not report the current per-device state here, so this list shows only the changes
				you are about to send. You can also set it on each device's page.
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
				<SafetyTag kind="restarts" />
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
	</ExperimentalGate>
{/if}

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
