<!--
  HardwareFeaturesCard

  Network Overview: connected hardware counts, feature states and integrations. Read-only; each
  feature links to the section where it is changed. On/off values are a dot plus a text label
  (`onOffState`): "On" / "Linked" green, "Off" / "Not linked" grey, unknown one `—`.
-->
<script lang="ts">
	import type { NetworkDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import { onOffState } from './overview-format.js';
	import { networkSectionHref, type NetworkSectionId } from './sections/network-sections.js';

	interface Props {
		network: NetworkDetail;
	}

	let { network }: Props = $props();

	interface Feature {
		label: string;
		on: boolean;
		section: NetworkSectionId;
		anchor: string;
	}

	let features = $derived<Feature[]>([
		{ label: 'WPA3', on: network.wpa3, section: 'wifi', anchor: 'wifi-security' },
		{ label: 'Band steering', on: network.band_steering, section: 'wifi', anchor: 'wifi-security' },
		{ label: 'IPv6', on: network.ipv6_upstream, section: 'internet', anchor: 'internet-settings' },
		{ label: 'SQM', on: network.sqm, section: 'internet', anchor: 'internet-settings' },
		{ label: 'UPnP', on: network.upnp, section: 'internet', anchor: 'internet-settings' },
		{ label: 'Thread', on: network.thread, section: 'system', anchor: 'thread' },
		{
			label: 'Backup internet',
			on: network.backup_internet_enabled,
			section: 'internet',
			anchor: 'backup-internet'
		},
		{ label: 'Power saving', on: network.power_saving, section: 'system', anchor: 'power-saving' }
	]);
</script>

{#snippet onOff(on: boolean | null | undefined, onLabel = 'On', offLabel = 'Off')}
	{@const state = onOffState(on, onLabel, offLabel)}
	{#if state}
		<StatusBadge variant="status" status={null} tone={state.tone} label={state.label} />
	{:else}
		—
	{/if}
{/snippet}

<Card title="Hardware and features" meta="Read-only; change these in their sections" class="span-6">
	<div class="stack">
		<div class="subsection">
			<h3 class="t-eyebrow">Connected hardware</h3>
			<div class="form-grid">
				<a class="stat hardware-link" href="/devices">
					<span class="stat-label">Devices</span>
					<span class="t-stat">{network.device_count}</span>
				</a>
				<a class="stat hardware-link" href="/eeros">
					<span class="stat-label">Eeros</span>
					<span class="t-stat">{network.eero_count}</span>
				</a>
			</div>
		</div>
		<div class="subsection">
			<h3 class="t-eyebrow">Features</h3>
			<dl class="kv">
				{#each features as feature (feature.label)}
					<div>
						<dt>
							<a href="{networkSectionHref(network.id, feature.section)}#{feature.anchor}">
								{feature.label}
							</a>
						</dt>
						<dd>{@render onOff(feature.on)}</dd>
					</div>
				{/each}
			</dl>
		</div>
		<div class="subsection">
			<h3 class="t-eyebrow">Integrations</h3>
			<dl class="kv">
				<div>
					<dt>Amazon account</dt>
					<dd>{@render onOff(network.amazon_account_linked, 'Linked', 'Not linked')}</dd>
				</div>
				<div>
					<dt>Alexa skill</dt>
					<dd>{@render onOff(network.alexa_skill, 'Linked', 'Not linked')}</dd>
				</div>
				{#if network.homekit}
					<div>
						<dt>HomeKit</dt>
						<dd>{@render onOff(network.homekit.enabled)}</dd>
					</div>
				{/if}
			</dl>
		</div>
	</div>
</Card>

<style>
	.hardware-link {
		color: inherit;
		text-decoration: none;
	}
</style>
