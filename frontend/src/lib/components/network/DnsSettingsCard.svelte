<!--
  DNS Settings Card

  Editable DNS server configuration AND the DNS caching toggle for a
  network, under one Save button (consistency pass, 2026-10-07 - this card
  and the now-removed sibling DnsCachingCard used to have separate Saves).
  A write here reboots every eero on the network, so this deliberately does
  NOT use optimistic updates and always requires an explicit, detailed
  confirmation before submitting.

  The eero-api SDK still has no whole-state DNS write (fulviofreitas/eero-api#127),
  so the backend dispatches one SDK call per changed half (servers, caching), and each one
  reboots the mesh. Settings-class rule: never two settings writes in one Save. When both
  halves changed, Save is disabled with the reason, and "Discard changes" resets the form;
  `buildCombinedUpdateRequest` (dns-form.ts) only ever carries the one half that changed.

  Save opens a review dialog: one current -> new row per changed value, plus the restart
  consequence. DNS stays outside the experimental-writes flag. Save is the only control that
  writes, so it alone carries the "Restarts network" tag; the footer (Discard changes, Save)
  shows only while the form has an unsaved change.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { dnsStore, uiStore } from '$stores';
	import { ApiClientError } from '$api/client';
	import type { DnsProvider } from '$api/types';
	import {
		applyProvider,
		buildCombinedUpdateRequest,
		formFromSettings,
		formIsValid,
		isFormDirty,
		validateForm,
		type DnsFormState
	} from '#lib/utils/dns-form.js';
	import Skeleton from '$components/common/Skeleton.svelte';
	import Button from '$components/common/Button.svelte';
	import Card from '$components/common/Card.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import SafetyTag from '$components/common/SafetyTag.svelte';
	import SettingRow from '$components/common/SettingRow.svelte';
	import DnsProviderPicker from './DnsProviderPicker.svelte';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	let form = $state<DnsFormState | null>(null);
	let caching = $state(false);
	let submitError: string | null = $state(null);
	let justApplied = $state(false);

	let dnsState = $derived($dnsStore);
	let settings = $derived(dnsState.settings);

	// Seed the servers half of the form on first load, and re-seed whenever
	// the loaded settings object changes identity AFTERWARDS - but only
	// while this half has no pending unsaved edit of its own. Every write
	// (servers, caching, or both - see `submit` below) replaces
	// `dnsStore.settings` with a brand-new object, even when this half is
	// unchanged. Reseeding unconditionally on identity change would
	// silently discard whatever the user was mid-typing here the moment a
	// write resolved. `!seededFor` carves out the one case where clobbering
	// is correct and required: there is nothing to protect before the very
	// first load.
	//
	// The guard compares `form` against `seededFor` (the baseline we last
	// synced from) via `isFormDirty`, rather than the `serversDirty`
	// declaration below, on purpose: `serversDirty` itself reads `form`, so
	// referencing it here would create a `serversDirty -> form ->
	// serversDirty` cycle that Svelte's compiler rejects
	// (reactive_declaration_cycle). Comparing against `seededFor` is
	// equivalent (both express "has the user changed this since we last
	// loaded it") without the cyclic dependency.
	let seededFor: typeof settings = null;
	$effect(() => {
		if (
			settings &&
			settings !== seededFor &&
			(!seededFor || (form && (!isFormDirty(seededFor, form) || !isFormDirty(settings, form))))
		) {
			form = formFromSettings(settings);
			seededFor = settings;
		}
	});

	// Same seed-once/protect-the-edit pattern as above, independently, for
	// the caching toggle - it has its own dirty check and its own place in
	// the combined request (`buildCombinedUpdateRequest`), so it is tracked
	// against its own baseline rather than being folded into `seededFor`.
	let seededForCaching: typeof settings = null;
	$effect(() => {
		if (
			settings &&
			settings !== seededForCaching &&
			(!seededForCaching || caching === seededForCaching.caching || caching === settings.caching)
		) {
			caching = settings.caching;
			seededForCaching = settings;
		}
	});

	let errors = $derived(form ? validateForm(form) : {});
	let valid = $derived(form ? formIsValid(form) : false);
	let serversDirty = $derived(settings && form ? isFormDirty(settings, form) : false);
	let cachingDirty = $derived(settings ? caching !== settings.caching : false);
	// Enabled when servers are dirty+valid OR caching is dirty - an
	// in-progress, not-yet-valid servers edit must never block an otherwise-ready caching save -
	// but never both at once: that would be two settings writes (two restarts) in one Save.
	let bothDirty = $derived(serversDirty && valid && cachingDirty);
	let canSave = $derived(
		((serversDirty && valid) || cachingDirty) && !bothDirty && !dnsState.applying
	);
	let saveReason = $derived.by((): string | undefined => {
		if (dnsState.applying) return 'Another change is being applied';
		if (bothDirty) return 'Servers and caching changed: save them one at a time';
		if (serversDirty && !valid && !cachingDirty) return 'Fix the highlighted servers first';
		return undefined;
	});

	/** The Discard / Save footer shows only while there is an unsaved change to act on. */
	let footerVisible = $derived(serversDirty || cachingDirty);

	let selectedProviderName = $derived(getSelectedProviderName(form, settings?.providers ?? []));

	onMount(() => {
		dnsStore.fetchDns(networkId);
	});

	function getSelectedProviderName(
		currentForm: DnsFormState | null,
		providers: DnsProvider[]
	): string | null {
		if (!currentForm || currentForm.mode !== 'custom') return null;
		const match = providers.find(
			(p) =>
				(p.ipv4[0] ?? '') === currentForm.ipv4Primary &&
				(p.ipv4[1] ?? '') === currentForm.ipv4Secondary &&
				(p.ipv6[0] ?? '') === currentForm.ipv6Primary &&
				(p.ipv6[1] ?? '') === currentForm.ipv6Secondary
		);
		return match?.name ?? null;
	}

	function handleProviderSelect(provider: DnsProvider) {
		if (!form) return;
		submitError = null;
		form = applyProvider(form, provider);
	}

	function handleModeChange(mode: 'automatic' | 'custom') {
		if (!form) return;
		submitError = null;
		form = { ...form, mode };
	}

	function handleRefresh() {
		justApplied = false;
		dnsStore.fetchDns(networkId);
	}

	function modeLabel(mode: 'automatic' | 'custom'): string {
		return mode === 'custom' ? 'Custom DNS' : 'ISP DNS (default)';
	}

	function serverList(state: DnsFormState, family: 'ipv4' | 'ipv6'): string {
		if (state.mode !== 'custom') return 'From your provider';
		const servers =
			family === 'ipv4'
				? [state.ipv4Primary, state.ipv4Secondary]
				: [state.ipv6Primary, state.ipv6Secondary];
		return servers.filter((s) => s.trim() !== '').join(', ');
	}

	/** One current -> new row per value this Save changes. */
	function reviewChanges(): { label: string; current: string; next: string }[] {
		if (!form || !settings) return [];
		const rows: { label: string; current: string; next: string }[] = [];
		if (serversDirty && valid) {
			const loaded = formFromSettings(settings);
			if (loaded.mode !== form.mode) {
				rows.push({
					label: 'DNS mode',
					current: modeLabel(loaded.mode),
					next: modeLabel(form.mode)
				});
			}
			for (const family of ['ipv4', 'ipv6'] as const) {
				const current = serverList(loaded, family);
				const next = serverList(form, family);
				if (current !== next) {
					rows.push({ label: family === 'ipv4' ? 'IPv4 servers' : 'IPv6 servers', current, next });
				}
			}
		} else if (cachingDirty) {
			rows.push({
				label: 'DNS caching',
				current: settings.caching ? 'On' : 'Off',
				next: caching ? 'On' : 'Off'
			});
		}
		return rows;
	}

	function requestSave() {
		if (!form || !canSave) return;

		uiStore.confirm({
			title: 'Apply DNS Settings?',
			message: 'This change reboots every eero on this network to take effect.',
			changes: reviewChanges(),
			details: [
				'Every eero on this network will restart, and all connected devices will lose ' +
					'internet access for a short time.',
				'If you are connected to this network right now, you will lose your own ' +
					'connection while it restarts.'
			],
			confirmText: 'Apply & Restart Network',
			danger: true,
			onConfirm: submit
		});
	}

	function discardChanges() {
		if (!settings) return;
		submitError = null;
		form = formFromSettings(settings);
		caching = settings.caching;
	}

	async function submit(): Promise<void> {
		if (!form) return;

		submitError = null;
		// `serversDirty && valid` (not `serversDirty` alone): canSave can be true purely from
		// cachingDirty while an in-progress, not-yet-valid servers edit sits in the form - that
		// half must never ride along into the request just because caching made Save clickable.
		const body = buildCombinedUpdateRequest(form, caching, {
			serversDirty: serversDirty && valid,
			cachingDirty
		});

		try {
			const result = await dnsStore.updateDns(networkId, body);

			if (!result.changed) {
				uiStore.info('No changes to apply.');
				return;
			}

			justApplied = true;
			uiStore.success('DNS settings applied. Your network is restarting.');
		} catch (error) {
			if (error instanceof ApiClientError && error.status === 422) {
				// `detail` is normalised by the API client, which unwraps both
				// our `{field, message}` shape and FastAPI's own validation
				// array. `error.field` names the offending input if we later
				// want to anchor the message to it - it is an internal
				// identifier, so it is deliberately not shown to the user.
				submitError = error.detail;
				return;
			}
			uiStore.error(error instanceof Error ? error.message : 'Failed to update DNS settings');
		}
	}
</script>

{#snippet serverField(
	id: string,
	label: string,
	key: 'ipv4Primary' | 'ipv4Secondary' | 'ipv6Primary' | 'ipv6Secondary',
	placeholder: string
)}
	{#if form}
		<div class="field">
			<label class="field-label" for={id}>{label}</label>
			<input
				{id}
				class="input mono"
				type="text"
				{placeholder}
				aria-invalid={errors[key] ? 'true' : undefined}
				aria-describedby={errors[key] ? `${id}-error` : undefined}
				bind:value={form[key]}
				disabled={dnsState.applying}
			/>
			{#if errors[key]}
				<p class="field-error" id="{id}-error" role="alert">{errors[key]}</p>
			{/if}
		</div>
	{/if}
{/snippet}

<!-- The dirty-form footer shared with the other settings forms: why Save is disabled (if it
     is), Discard changes, then the one "Restarts network" tag beside Save - the only control
     here that writes. -->
{#snippet dirtyFooter()}
	{#if saveReason}
		<span class="disabled-reason" id="dns-save-reason-{networkId}">{saveReason}</span>
	{/if}
	<Button type="button" variant="secondary" disabled={dnsState.applying} onclick={discardChanges}>
		Discard changes
	</Button>
	<span class="row">
		<SafetyTag kind="restarts" />
		<Button
			type="button"
			variant="primary"
			disabled={!canSave}
			loading={dnsState.applying}
			aria-describedby={saveReason ? `dns-save-reason-${networkId}` : undefined}
			onclick={requestSave}
		>
			Save
		</Button>
	</span>
{/snippet}

<Card
	title="DNS servers"
	meta="Name servers and caching for every device on this network"
	footer={settings && form && !justApplied && footerVisible ? dirtyFooter : undefined}
>
	{#if dnsState.loading && !settings}
		<Skeleton variant="text" lines={4} />
	{:else if dnsState.error && !settings}
		<ErrorState compact message={dnsState.error} onRetry={handleRefresh} />
	{:else if settings && form}
		{#if justApplied}
			<div class="callout callout-warning" role="status">
				<div>
					<p class="callout-title">Applying — your network will restart shortly.</p>
					<p>
						Eeros typically finish restarting within a short time. This page will not update on its
						own while the mesh is offline.
					</p>
					<Button variant="secondary" type="button" size="sm" onclick={handleRefresh}>
						Refresh status
					</Button>
				</div>
			</div>
		{:else}
			<div class="stack">
				<fieldset class="radio-cards">
					<legend class="sr-only">DNS mode</legend>
					<label class="radio-card check">
						<input
							type="radio"
							name="dns-mode-{networkId}"
							checked={form.mode === 'automatic'}
							disabled={dnsState.applying}
							onchange={() => handleModeChange('automatic')}
						/>
						<span>ISP DNS (default)</span>
					</label>
					<label class="radio-card check">
						<input
							type="radio"
							name="dns-mode-{networkId}"
							checked={form.mode === 'custom'}
							disabled={dnsState.applying}
							onchange={() => handleModeChange('custom')}
						/>
						<span>Custom DNS</span>
					</label>
				</fieldset>

				{#if form.mode === 'custom'}
					{#if settings.providers.length > 0}
						<div class="field">
							<span class="field-label">Presets</span>
							<DnsProviderPicker
								providers={settings.providers}
								selectedName={selectedProviderName}
								disabled={dnsState.applying}
								onSelect={handleProviderSelect}
							/>
						</div>
					{/if}

					<div class="form-grid">
						{@render serverField('dns-ipv4-primary', 'IPv4 primary', 'ipv4Primary', '1.1.1.1')}
						{@render serverField(
							'dns-ipv4-secondary',
							'IPv4 secondary',
							'ipv4Secondary',
							'1.0.0.1'
						)}
						{@render serverField(
							'dns-ipv6-primary',
							'IPv6 primary',
							'ipv6Primary',
							'2606:4700:4700::1111'
						)}
						{@render serverField(
							'dns-ipv6-secondary',
							'IPv6 secondary',
							'ipv6Secondary',
							'2606:4700:4700::1001'
						)}
					</div>
				{/if}

				<div>
					<SettingRow
						label="DNS caching"
						help="Answers repeat lookups from the eero instead of asking the servers again. Applies with Save."
					>
						{#snippet control(ctx)}
							<input
								class="switch"
								type="checkbox"
								role="switch"
								aria-label="DNS caching"
								aria-describedby={ctx.describedBy}
								bind:checked={caching}
								disabled={dnsState.applying}
							/>
						{/snippet}
					</SettingRow>
				</div>

				<!-- Only with ISP DNS (default) on: while custom DNS is on, eero echoes the custom
				     servers in dns.parent.ips. After a save the store holds no resolvers until a fresh
				     read after the restart (dnsStore.updateDns). -->
				{#if settings.ipv4.mode === 'automatic' && settings.parent_ips.length > 0}
					<dl class="kv">
						<div>
							<dt>ISP upstream DNS</dt>
							<dd class="mono">{settings.parent_ips.join(', ')}</dd>
						</div>
					</dl>
				{/if}

				{#if submitError}
					<p class="field-error" role="alert">{submitError}</p>
				{/if}
			</div>
		{/if}
	{/if}
</Card>
