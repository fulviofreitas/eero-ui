<!--
  SecurityWanCard

  The network's settings-class rows (security envelope, WPA3 per band, MLO, SQM, IPv6, NAT,
  DHCP and connection mode, firmware, power saving, Thread, subnets, WAN), split into the
  network settings sections by `section`:
  - `wifi`: the "Wi-Fi security" card (WPA3 and per band, band steering, fast transition, MLO,
    hide 5 GHz, Passpoint, proxied nodes).
  - `internet`: "Internet settings" (WAN type, disabled until eero-api can write it; WAN IP;
    IPv6, SQM, UPnP, NAT port randomisation, dynamic DNS), "Multi-static IP" (WanControls
    renders that card) and "Secondary WAN access".
  - `lan`: "DHCP & NAT" (Automatic / Manual IP / Bridge, the eero app's LAN-side setting, with the
    address range and lease) and "Subnets".
  - `system`: "Firmware" (the one source for firmware state), "Power saving" and "Thread".
  Without `section` every card renders (one fetch; used by the component tests).

  Every setting renders exactly once as a `SettingRow`. Safety tags sit on the control, at most
  one per control: "Restarts network" on a control whose write restarts the network (if that
  write is also not live-verified, its confirm dialog says so), "Not verified" on a control that
  only is unverified; never on a card header or a read-only row. Form cards (connection mode,
  DHCP) show their Discard / Save footer only while there is an unsaved change, with the restart
  tag beside Save. Controls are pessimistic: a change opens the danger ConfirmDialog
  with the current and new value and the restart consequence; on cancel or failure the control
  snaps back to the store's value (the DOM element is reset explicitly, because the bound
  expression did not change). With `EERO_DASHBOARD_EXPERIMENTAL_WRITES` off, every gated control
  stays visible but disabled with the reason "Disabled by operator". SQM is verified upstream
  (eero-api 8.4.3), so its switch is never gated, and it keeps the restart confirm. While a
  settings write holds the `applying` lock, every control is disabled.

  Notes kept from earlier passes:
  - IPv6 reads `security.ipv6_enabled` (falls back to the legacy `ipv6.name_servers.mode`);
    "IPv6 name servers" stays read-only.
  - Proxied nodes: the backend reports no current value (R1 gap), so the row shows "Unknown"
    and keeps its switch (writes are gated and confirmed), defaulting to unchecked.
  - WPA3 on 6 GHz stays read-only: there is no write endpoint for that band.
  - DHCP & NAT is one form with one Save (`#lib/utils/dhcp-form.js`): the mode and the range sit
    in one card under LAN & DHCP. It is not the WAN type (DHCP / Static IP / PPPoE), which is the
    ISP side, under Internet & WAN.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import type { DataTableColumn } from '$components/common/DataTable.svelte';
	import { securityWanStore, uiStore } from '$stores';
	import { experimentalWrites } from '#lib/stores/entitlements.js';
	import { formatDate, formatUptime } from '#lib/utils/eero-format.js';
	import {
		dhcpCustomLeaseIsValid,
		validateDhcpCustomLease,
		dhcpModeFromApi,
		dhcpFormFromApi,
		dhcpFormIsDirty,
		rfc1918PrefixFor,
		buildDhcpWrites,
		type DhcpApiState,
		type DhcpFormState,
		type DhcpTriState
	} from '#lib/utils/dhcp-form.js';
	import { ApiClientError } from '$api/client';
	import type { AdvancedNetworkSettings, SecurityEnvelopeField, Wpa3BandMode } from '$api/types';
	import type { NetworkDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import SegmentedControl from '$components/common/SegmentedControl.svelte';
	import DataTable from '$components/common/DataTable.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import SettingRow, { type SettingControlContext } from '$components/common/SettingRow.svelte';
	import SafetyTag, { type SafetyKind } from '$components/common/SafetyTag.svelte';
	import Button from '$components/common/Button.svelte';
	import Dropdown, { type DropdownItem } from '$components/common/Dropdown.svelte';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import Icon from '$components/common/Icon.svelte';
	import PowerSavingControls from './PowerSavingControls.svelte';
	import SubnetsControls from './SubnetsControls.svelte';
	import WanControls from './WanControls.svelte';
	import UpdatesControls from './UpdatesControls.svelte';

	type SecurityWanSection = 'wifi' | 'internet' | 'lan' | 'system';

	interface Props {
		networkId: string;
		/** Which section's cards to render; omit to render all of them. */
		section?: SecurityWanSection;
		/** The network detail, for values the settings endpoints do not carry (DHCP lease, DDNS hostname). */
		network?: NetworkDetail | null;
	}

	let { networkId, section, network = null }: Props = $props();

	function show(target: SecurityWanSection): boolean {
		return section === undefined || section === target;
	}

	let cardState = $derived($securityWanStore);
	/** Controls render only when the operator has opted in; otherwise value-only rows. */
	let showControls = $derived($experimentalWrites);

	function boolLabel(value: boolean | null | undefined): string {
		if (value === null || value === undefined) return '—';
		return value ? 'On' : 'Off';
	}

	const APPLYING_REASON = 'Another change is being applied';
	/** Why the gated controls are disabled, shown under the row's label. */
	let gatedReason = $derived(
		!showControls ? 'Disabled by operator' : cardState.applying ? APPLYING_REASON : undefined
	);
	/**
	 * Handler-side guard: every gated request handler returns at once while the experimental-writes
	 * flag is off, even if a disabled control were somehow activated.
	 */
	function writesGated(): boolean {
		return !showControls;
	}
	/** SQM is never gated; only the applying lock disables it. */
	let applyingReason = $derived(cardState.applying ? APPLYING_REASON : undefined);

	/**
	 * One tag per control: a control that restarts the network shows only "Restarts network"
	 * (when it is also not live-verified, its confirm dialog says so instead), and a control that
	 * is only unverified shows "Not verified". Cards and read-only rows carry no tags.
	 */
	const RESTARTS: SafetyKind[] = ['restarts'];
	const UNVERIFIED: SafetyKind[] = ['unverified'];

	const REBOOT_DETAILS = [
		'Every eero on this network will restart, and all connected devices will lose internet ' +
			'access for a short time.',
		'If you are connected to this network right now, you will lose your own connection while ' +
			'it restarts.'
	];
	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';
	/** Restart consequence plus the "not verified" note, for restarting writes not live-verified. */
	const REBOOT_UNVERIFIED_DETAILS = [...REBOOT_DETAILS, NOT_VERIFIED_DETAIL];

	// --- WPA3 per band: `get_wpa3_per_band` returns e.g. `{band_2_4_ghz: "wpa2",
	// band_5_ghz: "wpa2", band_6_ghz: "wpa3"}` - lower-case in production. 2.4/5 GHz
	// are editable (select, pre-selected from the normalized current value); 6 GHz has
	// no write endpoint and stays read-only.
	type Wpa3PerBand = Record<string, unknown> | null | undefined;

	const WPA3_MODES: Wpa3BandMode[] = ['WPA2', 'WPA2_WPA3', 'WPA3'];

	function wpa3OptionLabel(mode: Wpa3BandMode): string {
		return { WPA2: 'WPA2 only', WPA2_WPA3: 'WPA2 + WPA3', WPA3: 'WPA3 only' }[mode];
	}

	/** Normalizes a raw per-band value (lower/upper case string, or legacy boolean) to the
	 *  canonical `Wpa3BandMode` used by the write request and the `<select>` value. */
	function normalizeWpa3Mode(mode: unknown): Wpa3BandMode | null {
		if (typeof mode === 'boolean') return mode ? 'WPA3' : 'WPA2';
		if (typeof mode !== 'string' || mode.trim() === '') return null;
		const key = mode.trim().toUpperCase().replace('+', '_');
		if (key === 'WPA2' || key === 'WPA2_WPA3' || key === 'WPA3') return key;
		return null;
	}

	function wpa3ModeLabel(mode: unknown): string {
		const normalized = normalizeWpa3Mode(mode);
		if (!normalized)
			return typeof mode === 'string' && mode.trim() !== '' ? mode.toUpperCase() : '—';
		return wpa3OptionLabel(normalized);
	}

	let wpa3PerBand = $derived(cardState.security?.wpa3_per_band as Wpa3PerBand);

	function requestWpa3Band(
		band: '2_4_ghz' | '5_ghz',
		mode: Wpa3BandMode,
		selectEl: HTMLSelectElement
	) {
		const key = band === '2_4_ghz' ? 'band_2_4_ghz' : 'band_5_ghz';
		const previous = normalizeWpa3Mode(wpa3PerBand?.[key]);
		if (writesGated()) {
			selectEl.value = previous ?? '';
			return;
		}
		if (mode === previous) return;
		uiStore.confirm({
			title: 'Update WPA3',
			message: `Set the ${band === '2_4_ghz' ? '2.4 GHz' : '5 GHz'} band to ${wpa3OptionLabel(mode)}?`,
			changes: [
				{
					label: `WPA3 on ${band === '2_4_ghz' ? '2.4 GHz' : '5 GHz'}`,
					current: previous ? wpa3OptionLabel(previous) : '',
					next: wpa3OptionLabel(mode)
				}
			],
			details: REBOOT_UNVERIFIED_DETAILS,
			confirmText: 'Apply & Restart Network',
			danger: true,
			onCancel: () => {
				selectEl.value = previous ?? '';
			},
			onConfirm: async () => {
				try {
					const body = band === '2_4_ghz' ? { band_2_4_ghz: mode } : { band_5_ghz: mode };
					const result = await securityWanStore.updateWpa3PerBand(networkId, body);
					if (!result.changed) {
						uiStore.info('WPA3 is already set to that value.');
						selectEl.value = previous ?? '';
						return;
					}
					uiStore.success('WPA3 settings applied. Your network is restarting.');
				} catch (error) {
					selectEl.value = previous ?? '';
					uiStore.error(error instanceof Error ? error.message : 'Failed to update WPA3');
				}
			}
		});
	}

	// --- Security envelope toggles: wpa3, band_steering, upnp, ipv6 - exactly one
	// field per PUT /security request (never two settings writes in one Save).
	function envelopeLabel(field: SecurityEnvelopeField): string {
		return { wpa3: 'WPA3', band_steering: 'Band steering', upnp: 'UPnP', ipv6: 'IPv6' }[field];
	}

	function envelopeValue(field: SecurityEnvelopeField): boolean {
		if (field === 'ipv6') return ipv6EnabledValue ?? false;
		return Boolean(cardState.security?.[field]);
	}

	function requestToggleEnvelope(field: SecurityEnvelopeField, inputEl: HTMLInputElement) {
		const previous = envelopeValue(field);
		if (writesGated()) {
			inputEl.checked = previous;
			return;
		}
		const nextValue = !previous;
		uiStore.confirm({
			title: `Update ${envelopeLabel(field)}`,
			message: `${nextValue ? 'Enable' : 'Disable'} ${envelopeLabel(field)} for this network?`,
			changes: [
				{ label: envelopeLabel(field), current: boolLabel(previous), next: boolLabel(nextValue) }
			],
			details: REBOOT_UNVERIFIED_DETAILS,
			confirmText: nextValue ? 'Enable & Restart Network' : 'Disable & Restart Network',
			danger: true,
			onCancel: () => {
				inputEl.checked = previous;
			},
			onConfirm: async () => {
				try {
					const result = await securityWanStore.updateSecurityField(networkId, {
						[field]: nextValue
					});
					if (!result.changed) {
						uiStore.info(`${envelopeLabel(field)} is already set to that value.`);
						inputEl.checked = previous;
						return;
					}
					uiStore.success(`${envelopeLabel(field)} applied. Your network is restarting.`);
				} catch (error) {
					inputEl.checked = previous;
					uiStore.error(
						error instanceof Error ? error.message : `Failed to update ${envelopeLabel(field)}`
					);
				}
			}
		});
	}

	/**
	 * Generic settings-class boolean toggle (SQM, NAT randomization, fast transition, Passpoint,
	 * proxied nodes). `ungated` marks the one live-verified write (SQM): never gated, and its
	 * dialog carries no "not verified" note.
	 */
	function requestSettingsToggle(
		title: string,
		previous: boolean,
		action: (networkId: string, enabled: boolean) => Promise<{ changed: boolean }>,
		label: string,
		inputEl: HTMLInputElement,
		{ ungated = false }: { ungated?: boolean } = {}
	) {
		if (!ungated && writesGated()) {
			inputEl.checked = previous;
			return;
		}
		const nextEnabled = !previous;
		uiStore.confirm({
			title: `Update ${title}`,
			message: `${nextEnabled ? 'Enable' : 'Disable'} ${title} for this network?`,
			changes: [{ label: title, current: boolLabel(previous), next: boolLabel(nextEnabled) }],
			details: ungated ? REBOOT_DETAILS : REBOOT_UNVERIFIED_DETAILS,
			confirmText: nextEnabled ? 'Enable & Restart Network' : 'Disable & Restart Network',
			danger: true,
			onCancel: () => {
				inputEl.checked = previous;
			},
			onConfirm: async () => {
				try {
					const result = await action(networkId, nextEnabled);
					if (!result.changed) {
						uiStore.info(`${title} is already set to that value.`);
						inputEl.checked = previous;
						return;
					}
					uiStore.success(`${title} applied. Your network is restarting.`);
				} catch (error) {
					inputEl.checked = previous;
					uiStore.error(error instanceof Error ? error.message : `Failed to update ${label}`);
				}
			}
		});
	}

	// --- Fast transition: `{fast_transition: false}` in production,
	// `{enabled: false}` seen in some fixtures - read either key.
	let fastTransitionEnabled = $derived.by((): boolean => {
		const raw = cardState.security?.fast_transition as
			{ fast_transition?: unknown; enabled?: unknown } | null | undefined;
		if (!raw || typeof raw !== 'object') return false;
		const value = 'fast_transition' in raw ? raw.fast_transition : raw.enabled;
		return typeof value === 'boolean' ? value : false;
	});

	// --- MLO (Multi-Link Operation) mode.
	let mloMode = $derived(cardState.advanced?.mlo_mode ?? null);

	const MLO_MODES = ['disabled', 'single', 'multi'] as const;

	function mloLabel(mode: string | null | undefined): string {
		if (!mode) return '—';
		const labels: Record<string, string> = {
			disabled: 'Off',
			single: 'Single link',
			multi: 'Multi-link'
		};
		return labels[mode] ?? mode;
	}

	function requestMlo(mode: 'disabled' | 'single' | 'multi', selectEl: HTMLSelectElement) {
		const previous = mloMode;
		if (writesGated()) {
			selectEl.value = previous ?? '';
			return;
		}
		if (mode === previous) return;
		uiStore.confirm({
			title: 'Update MLO',
			message: `Set multi-link operation (MLO) to ${mloLabel(mode)}?`,
			changes: [{ label: 'MLO', current: mloLabel(previous), next: mloLabel(mode) }],
			details: REBOOT_UNVERIFIED_DETAILS,
			confirmText: 'Apply & Restart Network',
			danger: true,
			onCancel: () => {
				selectEl.value = previous ?? '';
			},
			onConfirm: async () => {
				try {
					const result = await securityWanStore.updateMlo(networkId, mode);
					if (!result.changed) {
						uiStore.info('MLO is already set to that value.');
						selectEl.value = previous ?? '';
						return;
					}
					uiStore.success('MLO mode applied. Your network is restarting.');
				} catch (error) {
					selectEl.value = previous ?? '';
					uiStore.error(error instanceof Error ? error.message : 'Failed to update MLO mode');
				}
			}
		});
	}

	// --- Hide 5 GHz (eero-api 8.3.0): a temporary flag the cloud clears on its own.
	// No mesh restart, but every 5 GHz client drops while it takes effect.
	let hide5g = $derived(cardState.advanced?.hide_5g ?? null);
	let hide5gExpiration = $derived(cardState.advanced?.hide_5g_expiration ?? null);
	const HIDE_5G_DETAILS = [
		'Every device connected over 5 GHz will disconnect and has to reconnect on another band.',
		'The eero cloud clears this temporary setting on its own after a while.',
		NOT_VERIFIED_DETAIL
	];

	function requestHide5g(inputEl: HTMLInputElement) {
		const previous = hide5g === true;
		if (writesGated()) {
			inputEl.checked = previous;
			return;
		}
		const nextEnabled = !previous;
		uiStore.confirm({
			title: nextEnabled ? 'Hide 5 GHz' : 'Show 5 GHz',
			message: nextEnabled
				? 'Temporarily hide the 5 GHz band on this network?'
				: 'Make the 5 GHz band visible again?',
			details: nextEnabled ? HIDE_5G_DETAILS : [NOT_VERIFIED_DETAIL],
			confirmText: nextEnabled ? 'Hide 5 GHz' : 'Show 5 GHz',
			danger: nextEnabled,
			onCancel: () => {
				inputEl.checked = previous;
			},
			onConfirm: async () => {
				try {
					const result = await securityWanStore.updateHide5g(networkId, nextEnabled);
					if (!result.changed) {
						uiStore.info(`5 GHz is already ${nextEnabled ? 'hidden' : 'visible'}.`);
						inputEl.checked = previous;
						return;
					}
					uiStore.success(nextEnabled ? '5 GHz hidden.' : '5 GHz visible again.');
				} catch (error) {
					inputEl.checked = previous;
					uiStore.error(
						error instanceof Error ? error.message : 'Failed to update 5 GHz visibility'
					);
				}
			}
		});
	}

	// --- Passpoint / proxied nodes: see the module doc comment for the proxied-nodes
	// "value unknown, keep the control" decision.
	let passpointEnabled = $derived(Boolean(cardState.security?.passpoint));
	let proxiedNodesKnown = $derived(typeof cardState.advanced?.proxied_nodes_enabled === 'boolean');
	let proxiedNodesValue = $derived(Boolean(cardState.advanced?.proxied_nodes_enabled));

	// --- IPv6: two independent things.
	// 1) `security.ipv6_enabled` (new field) - whether IPv6 upstream is on at all. Falls
	//    back to inferring from the legacy name-server mode when the field is absent.
	// 2) `security.ipv6.name_servers` - the name-server mode/custom list, read-only here.
	let ipv6Raw = $derived(cardState.security?.ipv6);
	let ipv6NameServers = $derived.by((): { mode?: unknown; custom?: unknown } | null => {
		if (ipv6Raw && typeof ipv6Raw === 'object' && 'name_servers' in ipv6Raw) {
			const ns = (ipv6Raw as { name_servers?: unknown }).name_servers;
			return ns && typeof ns === 'object' ? (ns as { mode?: unknown; custom?: unknown }) : null;
		}
		return null;
	});
	let ipv6Mode = $derived(typeof ipv6NameServers?.mode === 'string' ? ipv6NameServers.mode : null);
	let ipv6CustomServers = $derived.by((): string[] => {
		const custom = ipv6NameServers?.custom;
		return Array.isArray(custom) ? custom.map((entry) => String(entry)) : [];
	});
	let ipv6Fallback = $derived(
		!ipv6NameServers && typeof ipv6Raw === 'string' && ipv6Raw.trim() !== '' ? ipv6Raw : null
	);
	let ipv6EnabledValue = $derived.by((): boolean | null => {
		const explicit = cardState.security?.ipv6_enabled;
		if (typeof explicit === 'boolean') return explicit;
		if (ipv6Mode) return ipv6Mode.toLowerCase() !== 'disabled';
		return null;
	});

	function modeBadgeLabel(mode: unknown): string {
		if (typeof mode !== 'string' || mode.trim() === '') return '—';
		const lower = mode.trim().toLowerCase();
		return lower.charAt(0).toUpperCase() + lower.slice(1);
	}

	// --- SQM / NAT port randomization.
	let sqmEnabled = $derived(Boolean(cardState.security?.sqm));
	let natEnabled = $derived(Boolean(cardState.advanced?.nat_port_randomization));

	// --- DHCP & NAT (Network section sub-block) - modelled on the eero app's own
	// Automatic/Manual IP/Bridge selector. See `dhcp-form.ts` for the pure mapping.
	type NormalizedDhcp = {
		mode?: unknown;
		starting_address?: unknown;
		ending_address?: unknown;
		subnet_mask?: unknown;
		subnet_ip?: unknown;
		lease_time_seconds?: unknown;
	};
	let dhcp = $derived(cardState.advanced?.dhcp as NormalizedDhcp | null | undefined);
	let dhcpLeaseSeconds = $derived(
		typeof dhcp?.lease_time_seconds === 'number' ? dhcp.lease_time_seconds : null
	);

	function apiStateFrom(advanced: AdvancedNetworkSettings | null | undefined): DhcpApiState {
		return {
			connectionMode: advanced?.connection_mode,
			dhcp: (advanced?.dhcp as Record<string, unknown> | null) ?? null
		};
	}

	/** Current API value for a DHCP lease field - shown beside its editable input. */
	function dhcpApiValue(value: unknown): string {
		return typeof value === 'string' && value.trim() !== '' ? value : '—';
	}

	// WAN type is an editable setting in the eero app (ISP Settings: DHCP, Static IP, PPPoE), but
	// eero-api has no write for it, so the control renders disabled with that reason instead of
	// being marked read-only.
	const WAN_TYPES: { id: string; label: string }[] = [
		{ id: 'dhcp', label: 'DHCP' },
		{ id: 'static', label: 'Static IP' },
		{ id: 'pppoe', label: 'PPPoE' }
	];
	const WAN_TYPE_REASON =
		'eero-api has no write for the WAN type yet. Change it in the eero app under ISP Settings.';
	let wanType = $derived(network?.wan_type ? network.wan_type.trim().toLowerCase() : null);
	/** A value outside the three known types still shows, as the API reports it. */
	let wanTypeItems = $derived(
		[
			...WAN_TYPES,
			...(wanType && !WAN_TYPES.some((t) => t.id === wanType)
				? [{ id: wanType, label: network?.wan_type ?? wanType }]
				: [])
		].map((t) => ({ ...t, disabled: true }))
	);

	function modeLabel(mode: DhcpTriState): string {
		return { automatic: 'Automatic', manual: 'Manual IP', bridge: 'Bridge' }[mode];
	}

	let dhcpForm = $state<DhcpFormState>(dhcpFormFromApi(apiStateFrom(null)));
	/** Set once the operator edits the form - guards the re-seed effect from clobbering unsaved edits. */
	let dhcpFormTouched = $state(false);
	let lastSeededAdvanced: AdvancedNetworkSettings | null | undefined;

	$effect(() => {
		const advanced = cardState.advanced;
		if (advanced !== lastSeededAdvanced) {
			if (!dhcpFormTouched) {
				dhcpForm = dhcpFormFromApi(apiStateFrom(advanced));
			}
			lastSeededAdvanced = advanced;
		}
	});

	function markDhcpTouched() {
		dhcpFormTouched = true;
	}

	/** Drops unsaved DHCP & connection-mode edits: the form goes back to the stored values. */
	function discardDhcpChanges() {
		dhcpForm = dhcpFormFromApi(apiStateFrom(cardState.advanced));
		dhcpFormTouched = false;
	}

	function handleDhcpModeChange(mode: DhcpTriState) {
		dhcpFormTouched = true;
		dhcpForm = { ...dhcpForm, mode };
	}

	let dhcpApiStateCurrent = $derived(apiStateFrom(cardState.advanced));
	let dhcpCurrentTriState = $derived(
		dhcpModeFromApi(cardState.advanced?.connection_mode, dhcp?.mode)
	);
	let dhcpLeaseErrors = $derived(
		dhcpForm.mode === 'manual'
			? validateDhcpCustomLease({
					startIp: dhcpForm.manual.startIp,
					endIp: dhcpForm.manual.endIp,
					subnetIp: dhcpForm.manual.subnetIp,
					subnetMask: dhcpForm.manual.subnetMask
				})
			: {}
	);
	let dhcpLeaseValid = $derived(
		dhcpForm.mode !== 'manual' ||
			dhcpCustomLeaseIsValid({
				startIp: dhcpForm.manual.startIp,
				endIp: dhcpForm.manual.endIp,
				subnetIp: dhcpForm.manual.subnetIp,
				subnetMask: dhcpForm.manual.subnetMask
			})
	);
	let dhcpIsDirty = $derived(dhcpFormIsDirty(dhcpForm, dhcpApiStateCurrent));
	let dhcpNeedsBridgeAck = $derived(
		dhcpForm.mode === 'bridge' && dhcpCurrentTriState !== 'bridge' && !dhcpForm.bridgeAcknowledged
	);
	let dhcpPrefixDisplay = $derived(rfc1918PrefixFor(dhcpForm.manual.subnetIp) ?? '—');

	function requestDhcpSave() {
		if (writesGated()) return;
		if (!dhcpIsDirty) {
			uiStore.info('No changes to apply.');
			return;
		}
		if (!dhcpLeaseValid || dhcpNeedsBridgeAck) return;

		const plan = buildDhcpWrites(dhcpForm, dhcpApiStateCurrent);
		const writeCount = (plan.connectionMode ? 1 : 0) + (plan.dhcp ? 1 : 0);
		const details = [...REBOOT_UNVERIFIED_DETAILS];
		if (dhcpForm.mode === 'bridge') {
			details.push(
				'Bridge mode disables this network’s own DHCP, NAT, port forwards and profiles.'
			);
		}
		if (writeCount > 1) {
			details.push('This change requires two separate updates - your network may restart twice.');
		}

		const changes: { label: string; current: string; next: string }[] = [];
		if (dhcpForm.mode !== dhcpCurrentTriState) {
			changes.push({
				label: 'Connection mode',
				current: modeLabel(dhcpCurrentTriState),
				next: modeLabel(dhcpForm.mode)
			});
		}
		if (dhcpForm.mode === 'manual') {
			const rows: [string, unknown, string][] = [
				['Subnet IP', dhcp?.subnet_ip, dhcpForm.manual.subnetIp],
				['Subnet mask', dhcp?.subnet_mask, dhcpForm.manual.subnetMask],
				['Starting IP', dhcp?.starting_address, dhcpForm.manual.startIp],
				['Ending IP', dhcp?.ending_address, dhcpForm.manual.endIp]
			];
			for (const [label, current, next] of rows) {
				const currentText = typeof current === 'string' ? current : '';
				if (currentText.trim() !== next.trim()) changes.push({ label, current: currentText, next });
			}
		}

		uiStore.confirm({
			title: 'Update DHCP & NAT',
			message: `Apply the new ${modeLabel(dhcpForm.mode)} configuration for this network?`,
			changes,
			details,
			confirmText: 'Apply & Restart Network',
			danger: true,
			onConfirm: async () => {
				try {
					let anyChanged = false;
					if (plan.connectionMode) {
						const result = await securityWanStore.updateConnectionMode(
							networkId,
							plan.connectionMode
						);
						anyChanged = anyChanged || result.changed;
					}
					if (plan.dhcp) {
						const result = await securityWanStore.updateDhcp(networkId, plan.dhcp);
						anyChanged = anyChanged || result.changed;
					}
					if (!anyChanged) {
						uiStore.info('No changes to apply.');
						return;
					}
					dhcpFormTouched = false;
					uiStore.success('DHCP & NAT settings applied. Your network is restarting.');
				} catch (error) {
					if (error instanceof ApiClientError) {
						uiStore.error(error.detail);
						return;
					}
					uiStore.error(error instanceof Error ? error.message : 'Failed to update DHCP & NAT');
				}
			}
		});
	}

	// --- Updates: raw envelope passthrough (`get_updates`), field names not
	// contractually fixed - read the first candidate key present so a rename
	// upstream degrades to "–" instead of a crash.
	function pick(obj: Record<string, unknown> | null | undefined, ...keys: string[]): unknown {
		if (!obj) return undefined;
		for (const key of keys) {
			if (obj[key] !== undefined && obj[key] !== null) return obj[key];
		}
		return undefined;
	}

	let updates = $derived(cardState.security?.updates as Record<string, unknown> | null | undefined);
	// One source of truth for firmware: the updates envelope, with the network detail's own
	// `updates` only filling fields the envelope lacks (never a second, contradicting card).
	let networkUpdates = $derived(network?.updates ?? null);
	let updateAvailable = $derived.by((): boolean | null => {
		const value = pick(updates, 'available', 'has_update', 'update_available');
		if (typeof value === 'boolean') return value;
		return typeof networkUpdates?.has_update === 'boolean' ? networkUpdates.has_update : null;
	});
	let targetFirmware = $derived(
		(pick(updates, 'target_firmware', 'target_version', 'target') as string | undefined) ??
			networkUpdates?.target_firmware ??
			undefined
	);
	let currentFirmware = $derived(
		pick(updates, 'current_firmware', 'current_version', 'current') as string | undefined
	);
	let preferredUpdateHour = $derived(pick(updates, 'preferred_update_hour', 'update_hour', 'hour'));
	/** The preferred hour as 0-23, or null when absent/unparseable. */
	let preferredUpdateHourValue = $derived.by((): number | null => {
		const raw = preferredUpdateHour;
		const hour =
			typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d+$/.test(raw) ? +raw : NaN;
		return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null;
	});
	const UPDATE_HOURS = Array.from({ length: 24 }, (_, hour) => hour);

	/** `3` -> `"03:00–04:00"`: the one-hour window the update may start in. */
	function formatUpdateHour(hour: number): string {
		const pad = (h: number) => `${String(h % 24).padStart(2, '0')}:00`;
		return `${pad(hour)}–${pad(hour + 1)}`;
	}

	function requestPreferredUpdateHour(hour: number, selectEl: HTMLSelectElement) {
		const previous = preferredUpdateHourValue;
		if (hour === previous) return;
		const revert = () => {
			selectEl.value = previous === null ? '' : String(previous);
		};
		if (writesGated()) {
			revert();
			return;
		}
		uiStore.confirm({
			title: 'Update hour',
			message: `Apply future firmware updates between ${formatUpdateHour(hour)} (network time)?`,
			changes: [
				{
					label: 'Preferred update hour',
					current: previous === null ? '' : formatUpdateHour(previous),
					next: formatUpdateHour(hour)
				}
			],
			details: [
				'Nothing restarts now - this only moves when future updates are installed.',
				NOT_VERIFIED_DETAIL
			],
			confirmText: 'Save',
			onCancel: revert,
			onConfirm: async () => {
				try {
					const result = await securityWanStore.updatePreferredUpdateHour(networkId, hour);
					if (!result.changed) {
						uiStore.info('The update hour is already set to that value.');
						revert();
						return;
					}
					uiStore.success('Update hour saved.');
				} catch (error) {
					revert();
					uiStore.error(
						error instanceof Error ? error.message : 'Failed to update the update hour'
					);
				}
			}
		});
	}
	let lastUpdateStarted = $derived(
		(pick(updates, 'last_update_started', 'started_at', 'last_started') as string | undefined) ??
			networkUpdates?.last_update_started ??
			undefined
	);
	let unresponsiveEeroCount = $derived(
		pick(updates, 'unresponsive_eero_count', 'unresponsive_eeros_count')
	);
	let incompleteEeroCount = $derived(
		pick(updates, 'incomplete_eero_count', 'incomplete_eeros_count')
	);
	/** Same condition as UpdatesControls: the footer (Apply update) only exists with an update. */
	let updateCanApply = $derived(Boolean(updates?.available));
	let manifestResource = $derived(pick(updates, 'manifest_resource') as string | undefined);
	let manifestResourceIsUrl = $derived(
		typeof manifestResource === 'string' && /^https?:\/\//i.test(manifestResource)
	);

	type SubnetRow = { fields: Record<string, unknown>; index: number };

	const MAIN_SUBNET_TYPE = 'main';
	/** Shown in their own columns (Name, Type), never as generic ones. */
	const SUBNET_EXCLUDED_KEYS = new SvelteSet([
		'subnet_id',
		'network_id',
		'id',
		'name',
		'subnet_type'
	]);
	/** Flags merged into the one "Access" column, in this order, by their readable label. */
	const SUBNET_FLAG_LABELS: Record<string, string> = {
		wan_access: 'WAN access',
		lan_access: 'LAN access',
		open_network: 'Open network',
		dedicated_subnet: 'Dedicated subnet',
		nat_port_randomization: 'NAT port randomization',
		password_set: 'Password set',
		has_password: 'Password set'
	};

	function humanizeSubnetKey(key: string): string {
		const text = key
			.replace(/_/g, ' ')
			.replace(/\bpct\b/, '(%)')
			.replace(/\bwan\b/, 'WAN')
			.replace(/\blan\b/, 'LAN')
			.replace(/\bnat\b/, 'NAT')
			.replace(/\bip\b/, 'IP');
		return text.charAt(0).toUpperCase() + text.slice(1);
	}

	/** Sentence-case words, so a long type wraps in its cell instead of widening the table. */
	function humanizeSubnetValue(value: string): string {
		const text = value.replace(/[_-]+/g, ' ').trim();
		return text ? text.charAt(0).toUpperCase() + text.slice(1).toLowerCase() : '—';
	}

	const subnetRows = $derived.by((): SubnetRow[] =>
		(cardState.subnets?.subnets ?? []).map((fields, index) => ({ fields, index }))
	);

	function subnetRowType(row: SubnetRow): string {
		return typeof row.fields.subnet_type === 'string' ? row.fields.subnet_type : '';
	}

	function subnetRowLabel(row: SubnetRow): string {
		const name = row.fields.name;
		if (typeof name === 'string' && name) return name;
		const type = subnetRowType(row);
		return type ? humanizeSubnetValue(type) : `Subnet ${row.index + 1}`;
	}

	/** Enabled flags of a row ("WAN access, Open network"), other than `enabled` itself. */
	function subnetAccess(row: SubnetRow, flagKeys: string[]): string {
		const labels = new SvelteSet<string>();
		for (const key of flagKeys) {
			if (row.fields[key] === true) labels.add(SUBNET_FLAG_LABELS[key] ?? humanizeSubnetKey(key));
		}
		return labels.size > 0 ? Array.from(labels).join(', ') : 'None';
	}

	const subnetColumns = $derived.by((): DataTableColumn<SubnetRow>[] => {
		const keys = new SvelteSet<string>();
		for (const row of subnetRows) {
			for (const key of Object.keys(row.fields)) {
				if (!SUBNET_EXCLUDED_KEYS.has(key)) keys.add(key);
			}
		}
		const hasType = subnetRows.some((row) => subnetRowType(row) !== '');
		// Every boolean field other than `enabled` folds into "Access"; objects are not shown.
		const flagKeys = Array.from(keys).filter(
			(key) =>
				key !== 'enabled' &&
				(key in SUBNET_FLAG_LABELS ||
					subnetRows.some((row) => typeof row.fields[key] === 'boolean'))
		);
		const flagOrder = Object.keys(SUBNET_FLAG_LABELS);
		flagKeys.sort((a, b) => {
			const ia = flagOrder.indexOf(a);
			const ib = flagOrder.indexOf(b);
			return (ia < 0 ? flagOrder.length : ia) - (ib < 0 ? flagOrder.length : ib);
		});
		const valueKeys = Array.from(keys).filter(
			(key) =>
				key !== 'enabled' &&
				!flagKeys.includes(key) &&
				subnetRows.some((row) => {
					const value = row.fields[key];
					return value !== null && value !== undefined && typeof value !== 'object';
				})
		);

		const columns: DataTableColumn<SubnetRow>[] = [
			{ key: 'name', header: 'Name', required: true, primary: true, accessor: subnetRowLabel }
		];
		if (hasType) {
			columns.push({
				key: 'subnet_type',
				header: 'Type',
				accessor: (row) => humanizeSubnetValue(subnetRowType(row))
			});
		}
		for (const key of valueKeys) {
			columns.push({
				key,
				header: humanizeSubnetKey(key),
				accessor: (row: SubnetRow) => {
					const value = row.fields[key];
					if (typeof value === 'boolean') return value ? 'Yes' : 'No';
					if (value === null || value === undefined || value === '') return '—';
					if (typeof value === 'object') return '—';
					return key.endsWith('_type') || key.endsWith('_kind')
						? humanizeSubnetValue(String(value))
						: String(value);
				}
			});
		}
		if (keys.has('enabled')) {
			columns.push({
				key: 'enabled',
				header: 'Enabled',
				accessor: (row) =>
					typeof row.fields.enabled === 'boolean' ? (row.fields.enabled ? 'Yes' : 'No') : '—'
			});
		}
		if (flagKeys.length > 0) {
			columns.push({
				key: 'access',
				header: 'Access',
				accessor: (row) => subnetAccess(row, flagKeys)
			});
		}
		columns.push({
			key: 'actions',
			header: 'Actions',
			actions: true,
			sortable: false,
			render: subnetActions
		});
		return columns;
	});

	function subnetMenu(row: SubnetRow): DropdownItem[] {
		const type = subnetRowType(row);
		return [
			{ id: 'edit', label: 'Edit…', icon: 'edit', onSelect: () => subnetsControls?.edit(type) },
			{
				id: 'delete',
				label: 'Delete…',
				icon: 'trash',
				danger: true,
				onSelect: () => subnetsControls?.remove(type)
			}
		];
	}

	let subnetsControls = $state<ReturnType<typeof SubnetsControls>>();

	function getSubnetRowId(row: SubnetRow): string {
		return String(row.fields.id ?? row.fields.name ?? row.index);
	}

	function load() {
		securityWanStore.fetch(networkId);
	}

	onMount(load);

	let ddnsEnabled = $derived(
		Boolean(cardState.advanced?.ddns && (cardState.advanced.ddns as { enabled?: unknown }).enabled)
	);
	let ddnsHostname = $derived.by((): string | null => {
		const raw = cardState.advanced?.ddns as { subdomain?: unknown; hostname?: unknown } | null;
		const name = raw?.subdomain ?? raw?.hostname ?? network?.ddns?.subdomain;
		return typeof name === 'string' && name.trim() !== '' ? name : null;
	});

	let threadEnabled = $derived(Boolean(cardState.security?.thread?.enabled));

	function requestToggleThread() {
		if (writesGated()) return;
		const nextEnabled = !threadEnabled;
		uiStore.confirm({
			title: 'Update Thread',
			message: `${nextEnabled ? 'Enable' : 'Disable'} Thread for this network?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: nextEnabled ? 'Enable' : 'Disable',
			onConfirm: async () => {
				try {
					const changed = await securityWanStore.updateThread(networkId, nextEnabled);
					if (!changed) {
						uiStore.info('No changes to apply.');
						return;
					}
					uiStore.success('Thread setting updated');
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to update Thread');
				}
			}
		});
	}

	function requestRegenerateThreadCredentials() {
		if (writesGated()) return;
		uiStore.confirm({
			title: 'Regenerate Thread Credentials',
			message: 'Regenerate this network’s Thread credentials?',
			details: [
				NOT_VERIFIED_DETAIL,
				'Thread and Matter devices must be re-commissioned after this change.'
			],
			confirmText: 'Regenerate',
			danger: true,
			onConfirm: async () => {
				try {
					await securityWanStore.regenerateThreadCredentials(networkId);
					uiStore.success('Thread credentials regenerated');
				} catch (err) {
					uiStore.error(
						err instanceof Error ? err.message : 'Failed to regenerate Thread credentials'
					);
				}
			}
		});
	}

	function requestToggleDdns(inputEl?: HTMLInputElement) {
		const previous = ddnsEnabled;
		const nextEnabled = !previous;
		const revert = () => {
			if (inputEl) inputEl.checked = previous;
		};
		if (writesGated()) {
			revert();
			return;
		}
		uiStore.confirm({
			title: 'Update Dynamic DNS',
			message: `${nextEnabled ? 'Enable' : 'Disable'} dynamic DNS for this network?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: nextEnabled ? 'Enable' : 'Disable',
			onCancel: revert,
			onConfirm: async () => {
				try {
					const changed = await securityWanStore.updateDdns(networkId, nextEnabled);
					if (!changed) {
						uiStore.info('No changes to apply.');
						revert();
						return;
					}
					uiStore.success('Dynamic DNS setting updated');
				} catch (err) {
					revert();
					uiStore.error(err instanceof Error ? err.message : 'Failed to update dynamic DNS');
				}
			}
		});
	}

	// --- LAN & DHCP card: the range as stored, with the network detail as a fallback.
	let lanRange = $derived({
		subnetIp: dhcpApiValue(dhcp?.subnet_ip),
		subnetMask: dhcpApiValue(dhcp?.subnet_mask ?? network?.dhcp?.subnet_mask),
		startIp: dhcpApiValue(dhcp?.starting_address ?? network?.dhcp?.starting_address),
		endIp: dhcpApiValue(dhcp?.ending_address ?? network?.dhcp?.ending_address)
	});
	let leaseSeconds = $derived(dhcpLeaseSeconds ?? network?.dhcp?.lease_time_seconds ?? null);
	/** The Discard / Save footer shows only while there is an unsaved change to act on. */
	let dhcpFooterVisible = $derived(showControls && dhcpIsDirty);
	let dhcpSaveReason = $derived.by((): string | undefined => {
		if (!showControls) return 'Disabled by operator';
		if (cardState.applying) return APPLYING_REASON;
		if (dhcpNeedsBridgeAck) return 'Tick the acknowledgement first';
		if (!dhcpLeaseValid) return 'Fix the address range first';
		return undefined;
	});

	const CONNECTION_MODES: { id: DhcpTriState; help: string }[] = [
		{ id: 'automatic', help: 'eero runs DHCP and NAT with its default range.' },
		{ id: 'manual', help: 'eero runs DHCP and NAT with a range you set.' },
		{ id: 'bridge', help: 'NAT is off on eero; your own router handles DHCP and NAT.' }
	];

	let thread = $derived(cardState.security?.thread ?? null);
</script>

{#snippet subnetActions(row: SubnetRow)}
	{#if subnetRowType(row) && subnetRowType(row) !== MAIN_SUBNET_TYPE}
		<ExperimentalGate silent>
			<Dropdown
				label="Actions for {subnetRowLabel(row)}"
				items={subnetMenu(row)}
				disabled={cardState.applying}
				triggerClass="btn btn-ghost btn-sm btn-icon btn-kebab"
			>
				{#snippet trigger()}
					<Icon name="more-vertical" />
				{/snippet}
			</Dropdown>
		</ExperimentalGate>
	{/if}
{/snippet}

{#snippet switchControl(
	ctx: SettingControlContext,
	label: string,
	checked: boolean,
	onToggle: (el: HTMLInputElement) => void
)}
	<input
		class="switch"
		type="checkbox"
		role="switch"
		aria-label={label}
		aria-describedby={ctx.describedBy}
		{checked}
		disabled={ctx.disabled}
		onchange={(e) => onToggle(e.currentTarget)}
	/>
{/snippet}

{#snippet rangeFields()}
	<div class="form-grid">
		<div class="field">
			<label class="field-label" for="dhcp-subnet-{networkId}-{section ?? 'all'}">Subnet IP</label>
			<input
				id="dhcp-subnet-{networkId}-{section ?? 'all'}"
				class="input mono"
				type="text"
				aria-invalid={dhcpLeaseErrors.subnetIp ? 'true' : undefined}
				bind:value={dhcpForm.manual.subnetIp}
				oninput={markDhcpTouched}
				disabled={cardState.applying}
			/>
			{#if dhcpLeaseErrors.subnetIp}<p class="field-error" role="alert">
					{dhcpLeaseErrors.subnetIp}
				</p>{/if}
		</div>
		<div class="field">
			<label class="field-label" for="dhcp-mask-{networkId}-{section ?? 'all'}">Subnet mask</label>
			<input
				id="dhcp-mask-{networkId}-{section ?? 'all'}"
				class="input mono"
				type="text"
				aria-invalid={dhcpLeaseErrors.subnetMask ? 'true' : undefined}
				bind:value={dhcpForm.manual.subnetMask}
				oninput={markDhcpTouched}
				disabled={cardState.applying}
			/>
			{#if dhcpLeaseErrors.subnetMask}<p class="field-error" role="alert">
					{dhcpLeaseErrors.subnetMask}
				</p>{/if}
		</div>
		<div class="field">
			<label class="field-label" for="dhcp-start-{networkId}-{section ?? 'all'}">Starting IP</label>
			<input
				id="dhcp-start-{networkId}-{section ?? 'all'}"
				class="input mono"
				type="text"
				aria-invalid={dhcpLeaseErrors.startIp ? 'true' : undefined}
				bind:value={dhcpForm.manual.startIp}
				oninput={markDhcpTouched}
				disabled={cardState.applying}
			/>
			{#if dhcpLeaseErrors.startIp}<p class="field-error" role="alert">
					{dhcpLeaseErrors.startIp}
				</p>{/if}
		</div>
		<div class="field">
			<label class="field-label" for="dhcp-end-{networkId}-{section ?? 'all'}">Ending IP</label>
			<input
				id="dhcp-end-{networkId}-{section ?? 'all'}"
				class="input mono"
				type="text"
				aria-invalid={dhcpLeaseErrors.endIp ? 'true' : undefined}
				bind:value={dhcpForm.manual.endIp}
				oninput={markDhcpTouched}
				disabled={cardState.applying}
			/>
			{#if dhcpLeaseErrors.endIp}<p class="field-error" role="alert">
					{dhcpLeaseErrors.endIp}
				</p>{/if}
		</div>
	</div>
	<dl class="kv">
		<div>
			<dt>IP address prefix</dt>
			<dd class="mono">{dhcpPrefixDisplay}</dd>
		</div>
		<div>
			<dt>Lease time</dt>
			<dd>{formatUptime(leaseSeconds)}</dd>
		</div>
	</dl>
{/snippet}

<!-- The dirty-form footer used by every form here: why Save is disabled (if it is), Discard
     changes, the restart tag on the one control that restarts, then Save. -->
{#snippet dhcpSave(label: string)}
	{#if dhcpSaveReason}
		<span class="disabled-reason" id="dhcp-save-reason-{section ?? 'all'}">{dhcpSaveReason}</span>
	{/if}
	<Button
		type="button"
		variant="secondary"
		onclick={discardDhcpChanges}
		disabled={cardState.applying}
	>
		Discard changes
	</Button>
	<span class="row">
		<SafetyTag kind="restarts" />
		<Button
			type="button"
			variant="primary"
			onclick={requestDhcpSave}
			disabled={!!dhcpSaveReason}
			aria-describedby={dhcpSaveReason ? `dhcp-save-reason-${section ?? 'all'}` : undefined}
		>
			{label}
		</Button>
	</span>
{/snippet}

{#snippet dhcpFooter()}
	{#if dhcpForm.mode !== dhcpCurrentTriState}
		<span class="t-meta">
			{modeLabel(dhcpCurrentTriState)} → {modeLabel(dhcpForm.mode)}
		</span>
	{/if}
	{@render dhcpSave(dhcpForm.mode !== dhcpCurrentTriState ? 'Review change' : 'Save')}
{/snippet}

{#snippet firmwareFooter()}
	<UpdatesControls {networkId} />
{/snippet}

{#if cardState.loading && !cardState.security}
	<Skeleton variant="table-rows" rows={6} columns={2} />
{:else if cardState.error}
	<ErrorState title="Could not load network settings" message={cardState.error} onRetry={load} />
{:else}
	{#if show('wifi')}
		<Card title="Wi-Fi security" meta="Applies to every eero" flush>
			<div class="setting-list" id="wifi-security" data-family="wifi-security">
				<SettingRow
					label="WPA3"
					help="Newest Wi-Fi encryption. Older devices fall back to WPA2 on bands set to transition."
					safety={RESTARTS}
					disabledReason={gatedReason}
					value={boolLabel(cardState.security?.wpa3)}
				>
					{#snippet control(ctx)}
						{@render switchControl(ctx, 'WPA3', envelopeValue('wpa3'), (el) =>
							requestToggleEnvelope('wpa3', el)
						)}
					{/snippet}
				</SettingRow>

				{#each [{ band: '2_4_ghz', key: 'band_2_4_ghz', name: '2.4 GHz' }, { band: '5_ghz', key: 'band_5_ghz', name: '5 GHz' }] as const as item (item.band)}
					<SettingRow label="WPA3 on {item.name}" safety={RESTARTS} disabledReason={gatedReason}>
						{#snippet control(ctx)}
							<select
								class="select select-auto"
								aria-label="WPA3 on {item.name}"
								aria-describedby={ctx.describedBy}
								value={normalizeWpa3Mode(wpa3PerBand?.[item.key]) ?? ''}
								disabled={ctx.disabled}
								onchange={(e) =>
									requestWpa3Band(
										item.band,
										e.currentTarget.value as Wpa3BandMode,
										e.currentTarget
									)}
							>
								<option value="" disabled>—</option>
								{#each WPA3_MODES as mode (mode)}
									<option value={mode}>{wpa3OptionLabel(mode)}</option>
								{/each}
							</select>
						{/snippet}
					</SettingRow>
				{/each}

				<SettingRow
					label="WPA3 on 6 GHz"
					help="The 6 GHz band cannot be changed."
					readonly
					value={wpa3ModeLabel(wpa3PerBand?.band_6_ghz)}
				/>

				<SettingRow
					label="Band steering"
					help="Moves capable devices to the faster 5 GHz band."
					safety={RESTARTS}
					disabledReason={gatedReason}
					value={boolLabel(cardState.security?.band_steering)}
				>
					{#snippet control(ctx)}
						{@render switchControl(ctx, 'Band steering', envelopeValue('band_steering'), (el) =>
							requestToggleEnvelope('band_steering', el)
						)}
					{/snippet}
				</SettingRow>

				<SettingRow
					label="Fast transition"
					help="802.11r: quicker hand-off between eeros while moving around."
					safety={RESTARTS}
					disabledReason={gatedReason}
					value={boolLabel(fastTransitionEnabled)}
				>
					{#snippet control(ctx)}
						{@render switchControl(ctx, 'Fast transition', fastTransitionEnabled, (el) =>
							requestSettingsToggle(
								'Fast transition',
								fastTransitionEnabled,
								(id, enabled) => securityWanStore.updateFastTransition(id, enabled),
								'fast transition',
								el
							)
						)}
					{/snippet}
				</SettingRow>

				<SettingRow
					label="Multi-link operation (MLO)"
					help="Wi-Fi 7 devices can use several bands at once."
					safety={RESTARTS}
					disabledReason={gatedReason}
				>
					{#snippet control(ctx)}
						<select
							class="select select-auto"
							aria-label="MLO mode"
							aria-describedby={ctx.describedBy}
							value={mloMode ?? ''}
							disabled={ctx.disabled}
							onchange={(e) =>
								requestMlo(
									e.currentTarget.value as 'disabled' | 'single' | 'multi',
									e.currentTarget
								)}
						>
							<option value="" disabled>—</option>
							{#each MLO_MODES as mode (mode)}
								<option value={mode}>{mloLabel(mode)}</option>
							{/each}
						</select>
					{/snippet}
				</SettingRow>

				<SettingRow
					label="Hide 5 GHz"
					help={hide5g && hide5gExpiration
						? `Hidden until ${formatDate(hide5gExpiration)}; eero clears it on its own.`
						: 'Temporarily hides the 5 GHz band so older devices can set up on 2.4 GHz.'}
					safety={UNVERIFIED}
					disabledReason={gatedReason}
					value={hide5g === null ? '—' : hide5g ? 'Hidden' : 'Visible'}
				>
					{#snippet control(ctx)}
						{@render switchControl(ctx, 'Hide 5 GHz', hide5g === true, (el) => requestHide5g(el))}
					{/snippet}
				</SettingRow>

				<SettingRow
					label="Passpoint"
					help="Lets carrier-provisioned phones join automatically."
					safety={RESTARTS}
					disabledReason={gatedReason}
					value={boolLabel(passpointEnabled)}
				>
					{#snippet control(ctx)}
						{@render switchControl(ctx, 'Passpoint', passpointEnabled, (el) =>
							requestSettingsToggle(
								'Passpoint',
								passpointEnabled,
								(id, enabled) => securityWanStore.updatePasspoint(id, enabled),
								'Passpoint',
								el
							)
						)}
					{/snippet}
				</SettingRow>

				<SettingRow
					label="Proxied nodes"
					help={proxiedNodesKnown
						? undefined
						: 'The current value is not reported by eero. Check it in the eero app before changing.'}
					safety={RESTARTS}
					disabledReason={gatedReason}
				>
					{#snippet value()}
						{#if proxiedNodesKnown}
							{boolLabel(proxiedNodesValue)}
						{:else}
							<span class="badge badge-warning">Unknown</span>
						{/if}
					{/snippet}
					{#snippet control(ctx)}
						{@render switchControl(ctx, 'Proxied nodes', proxiedNodesValue, (el) =>
							requestSettingsToggle(
								'Proxied nodes',
								proxiedNodesValue,
								(id, enabled) => securityWanStore.updateProxiedNodes(id, enabled),
								'proxied nodes',
								el
							)
						)}
					{/snippet}
				</SettingRow>
			</div>
		</Card>
	{/if}

	{#if show('internet')}
		<Card title="Internet settings" meta="How the gateway eero connects to your ISP" flush>
			<div class="setting-list" id="internet-settings">
				<SettingRow
					label="WAN type"
					help="How the gateway eero gets its internet address from your ISP."
					disabledReason={WAN_TYPE_REASON}
				>
					{#snippet control()}
						<SegmentedControl
							label="WAN type"
							items={wanTypeItems}
							value={wanType ?? ''}
							onChange={() => {}}
						/>
					{/snippet}
				</SettingRow>

				<SettingRow
					label="WAN IP address"
					help="The address the gateway eero has on the internet side."
				>
					{#snippet value()}<span class="mono">{network?.public_ip ?? '—'}</span>{/snippet}
				</SettingRow>

				<SettingRow
					label="IPv6"
					help="Use IPv6 when your provider offers it."
					safety={RESTARTS}
					disabledReason={gatedReason}
					value={boolLabel(ipv6EnabledValue)}
				>
					{#snippet control(ctx)}
						{@render switchControl(ctx, 'IPv6', ipv6EnabledValue ?? false, (el) =>
							requestToggleEnvelope('ipv6', el)
						)}
					{/snippet}
				</SettingRow>

				<SettingRow label="IPv6 name servers" help="Follows the DNS mode." readonly>
					{#snippet value()}
						{#if ipv6NameServers}
							<span>{modeBadgeLabel(ipv6Mode)}</span>
							{#if ipv6Mode?.toLowerCase() === 'custom' && ipv6CustomServers.length > 0}
								<span class="mono">{ipv6CustomServers.join(', ')}</span>
							{/if}
						{:else}
							<span class="mono">{ipv6Fallback ?? '—'}</span>
						{/if}
					{/snippet}
				</SettingRow>

				<SettingRow
					label="SQM"
					help="Smart queue management keeps latency low when the connection is busy. Always available, even when other writes are turned off."
					safety={RESTARTS}
					disabledReason={applyingReason}
					value={boolLabel(sqmEnabled)}
				>
					{#snippet control(ctx)}
						<!-- SQM is verified upstream (eero-api 8.4.3): never gated, still confirmed. -->
						{@render switchControl(ctx, 'SQM', sqmEnabled, (el) =>
							requestSettingsToggle(
								'SQM',
								sqmEnabled,
								(id, enabled) => securityWanStore.updateSqm(id, enabled),
								'SQM',
								el,
								{ ungated: true }
							)
						)}
					{/snippet}
				</SettingRow>

				<SettingRow
					label="UPnP"
					help="Lets games and apps open ports automatically."
					safety={RESTARTS}
					disabledReason={gatedReason}
					value={boolLabel(cardState.security?.upnp)}
				>
					{#snippet control(ctx)}
						{@render switchControl(ctx, 'UPnP', envelopeValue('upnp'), (el) =>
							requestToggleEnvelope('upnp', el)
						)}
					{/snippet}
				</SettingRow>

				<SettingRow
					label="NAT port randomisation"
					help="Picks random outbound ports; turn it off only if a game console reports strict NAT."
					safety={RESTARTS}
					disabledReason={gatedReason}
					value={boolLabel(natEnabled)}
				>
					{#snippet control(ctx)}
						{@render switchControl(ctx, 'NAT port randomization', natEnabled, (el) =>
							requestSettingsToggle(
								'NAT port randomisation',
								natEnabled,
								(id, enabled) => securityWanStore.updateNatPortRandomization(id, enabled),
								'NAT port randomization',
								el
							)
						)}
					{/snippet}
				</SettingRow>

				<SettingRow
					label="Dynamic DNS"
					help="Gives this network a hostname that follows the public IP. Hostname: {ddnsHostname ??
						'—'}"
					safety={UNVERIFIED}
					disabledReason={gatedReason}
					value={boolLabel(ddnsEnabled)}
				>
					{#snippet control(ctx)}
						{@render switchControl(ctx, 'Dynamic DNS', ddnsEnabled, (el) => requestToggleDdns(el))}
					{/snippet}
				</SettingRow>
			</div>
		</Card>

		<div class="stack" id="multi-static-ip" data-family="wan">
			<WanControls {networkId} part="multistaticip" />
		</div>

		<Card title="Secondary WAN access" meta="Devices that may not use backup internet">
			<WanControls {networkId} part="secondary-wan" />
		</Card>
	{/if}

	{#if show('lan')}
		<Card
			title="DHCP &amp; NAT"
			meta="How eero hands out addresses on your local network"
			footer={dhcpFooterVisible ? dhcpFooter : undefined}
		>
			<div class="stack" id="dhcp-nat" data-family="network">
				<fieldset class="radio-cards">
					<legend class="sr-only">DHCP &amp; NAT mode</legend>
					{#each CONNECTION_MODES as mode (mode.id)}
						<label class="radio-card check">
							<input
								type="radio"
								name="dhcp-tristate-{networkId}-{section ?? 'all'}"
								aria-label={modeLabel(mode.id)}
								aria-describedby={[
									`mode-help-${mode.id}-${section ?? 'all'}`,
									gatedReason && `mode-reason-${section ?? 'all'}`
								]
									.filter(Boolean)
									.join(' ')}
								value={mode.id}
								checked={dhcpForm.mode === mode.id}
								disabled={!showControls || cardState.applying}
								onchange={() => handleDhcpModeChange(mode.id)}
							/>
							<span class="stack-sm">
								<span class="t-label">
									{modeLabel(mode.id)}
									{#if dhcpCurrentTriState === mode.id}<span class="badge badge-neutral">
											Current
										</span>{/if}
								</span>
								<span class="t-meta" id="mode-help-{mode.id}-{section ?? 'all'}">{mode.help}</span>
							</span>
						</label>
					{/each}
				</fieldset>
				{#if gatedReason}
					<p class="disabled-reason" id="mode-reason-{section ?? 'all'}">{gatedReason}</p>
				{/if}

				{#if dhcpForm.mode === 'bridge' && dhcpCurrentTriState !== 'bridge'}
					<label class="check">
						<input
							type="checkbox"
							bind:checked={dhcpForm.bridgeAcknowledged}
							onchange={markDhcpTouched}
							disabled={cardState.applying}
						/>
						I understand switching to Bridge disables this network’s own DHCP, NAT, port forwards and
						profiles.
					</label>
				{/if}

				<div class="subsection" id="dhcp">
					<h3 class="t-eyebrow">Address range</h3>
					{#if dhcpForm.mode === 'bridge'}
						<p class="t-meta">
							In Bridge mode your own router hands out addresses, so eero has no DHCP range.
						</p>
					{:else if dhcpForm.mode === 'manual' && showControls}
						{@render rangeFields()}
					{:else}
						<dl class="kv">
							<div>
								<dt>Subnet IP</dt>
								<dd class="mono">{lanRange.subnetIp}</dd>
							</div>
							<div>
								<dt>Subnet mask</dt>
								<dd class="mono">{lanRange.subnetMask}</dd>
							</div>
							<div>
								<dt>Starting IP</dt>
								<dd class="mono">{lanRange.startIp}</dd>
							</div>
							<div>
								<dt>Ending IP</dt>
								<dd class="mono">{lanRange.endIp}</dd>
							</div>
							<div>
								<dt>IP address prefix</dt>
								<dd class="mono">{dhcpPrefixDisplay}</dd>
							</div>
							<div>
								<dt>Lease time</dt>
								<dd>{formatUptime(leaseSeconds)}</dd>
							</div>
						</dl>
						{#if dhcpForm.mode === 'automatic'}
							<p class="t-meta">Choose Manual IP to set your own range.</p>
						{/if}
					{/if}
				</div>
			</div>
		</Card>

		<Card title="Subnets" meta="The main subnet cannot be edited or deleted" flush>
			<div id="subnets" data-family="subnets">
				<DataTable
					id="network-subnets"
					label="Subnets"
					columns={subnetColumns}
					rows={subnetRows}
					getRowId={getSubnetRowId}
					emptyTitle="No configured subnets"
					showColumnToggle={false}
				/>
				<!-- Note-only when the gate is off (padded like a card body); otherwise just the dialogs. -->
				<div class={$experimentalWrites ? undefined : 'card-body'}>
					<SubnetsControls bind:this={subnetsControls} {networkId} layout="dialog" />
				</div>
			</div>
		</Card>
	{/if}

	{#if show('system')}
		<Card
			title="Firmware"
			meta="Current, target and last update across every eero"
			footer={updateCanApply ? firmwareFooter : undefined}
		>
			<div class="stack" id="firmware" data-family="updates">
				<dl class="kv">
					<div>
						<dt>Status</dt>
						<dd>
							{#if updateAvailable === null}
								—
							{:else if updateAvailable}
								<span class="badge badge-warning">Update available</span>
							{:else}
								<span class="badge badge-success">Up to date</span>
							{/if}
						</dd>
					</div>
					<div>
						<dt>Current firmware</dt>
						<dd class="mono">{currentFirmware ?? '—'}</dd>
					</div>
					<div>
						<dt>Target firmware</dt>
						<dd class="mono">{targetFirmware ?? '—'}</dd>
					</div>
					<div>
						<dt>Last update started</dt>
						<dd>{formatDate(lastUpdateStarted)}</dd>
					</div>
					<div>
						<dt>Unresponsive eeros</dt>
						<dd class="num">{unresponsiveEeroCount ?? '—'}</dd>
					</div>
					<div>
						<dt>Incomplete eeros</dt>
						<dd class="num">{incompleteEeroCount ?? '—'}</dd>
					</div>
					{#if manifestResourceIsUrl}
						<div>
							<dt>Release notes</dt>
							<dd>
								<a href={manifestResource} target="_blank" rel="noopener noreferrer">
									View release notes
								</a>
							</dd>
						</div>
					{/if}
				</dl>
				<div>
					<SettingRow
						label="Preferred update hour"
						help="Nothing restarts now; this only moves when future updates install."
						safety={UNVERIFIED}
						disabledReason={gatedReason}
					>
						{#snippet control(ctx)}
							<select
								class="select select-auto"
								aria-label="Preferred update hour"
								aria-describedby={ctx.describedBy}
								value={preferredUpdateHourValue === null ? '' : String(preferredUpdateHourValue)}
								disabled={ctx.disabled}
								onchange={(e) =>
									requestPreferredUpdateHour(Number(e.currentTarget.value), e.currentTarget)}
							>
								<option value="" disabled>—</option>
								{#each UPDATE_HOURS as hour (hour)}
									<option value={String(hour)}>{formatUpdateHour(hour)}</option>
								{/each}
							</select>
						{/snippet}
					</SettingRow>
				</div>
			</div>
		</Card>

		<Card title="Power saving" meta="Lower eero power use, on demand or on a schedule" flush>
			<div class="setting-list" id="power-saving" data-family="power-thread">
				<PowerSavingControls {networkId} />
			</div>
		</Card>

		<Card title="Thread" meta="Smart-home mesh for Thread and Matter devices">
			<div class="stack" id="thread">
				<dl class="kv">
					<div>
						<dt>Thread</dt>
						<dd>{boolLabel(thread?.enabled)}</dd>
					</div>
					{#if thread}
						<div>
							<dt>Network name</dt>
							<dd class="mono">{thread.name ?? '—'}</dd>
						</div>
						<div>
							<dt>Channel</dt>
							<dd class="num">{thread.channel ?? '—'}</dd>
						</div>
						<div>
							<dt>PAN ID</dt>
							<dd class="mono">{thread.pan_id ?? '—'}</dd>
						</div>
					{/if}
				</dl>
				<div class="row">
					<Button
						variant="secondary"
						onclick={requestToggleThread}
						disabled={!!gatedReason}
						aria-describedby={gatedReason ? 'thread-reason' : undefined}
					>
						{threadEnabled ? 'Disable Thread' : 'Enable Thread'}
					</Button>
					<Button
						variant="danger-outline"
						onclick={requestRegenerateThreadCredentials}
						disabled={!!gatedReason}
						aria-describedby={gatedReason ? 'thread-reason' : undefined}
					>
						Regenerate credentials
					</Button>
					<SafetyTag kind="unverified" />
					{#if gatedReason}
						<span class="disabled-reason" id="thread-reason">{gatedReason}</span>
					{/if}
				</div>
			</div>
		</Card>
	{/if}
{/if}

<style>
</style>
