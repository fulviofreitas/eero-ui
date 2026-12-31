<!--
  LocationPremiumCard

  Network Overview: location, subscription and system facts, one small card each. State values
  (subscription status, firmware) are a dot plus a text label, like the other Overview cards.
-->
<script lang="ts">
	import type { NetworkDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import { formatDateTime, humanize, humanizeTier } from './overview-format.js';
	import { networkSectionHref } from './sections/network-sections.js';

	interface Props {
		network: NetworkDetail;
	}

	let { network }: Props = $props();

	function localTime(timezone: string): string {
		try {
			return new Date().toLocaleTimeString(undefined, {
				timeZone: timezone,
				hour: '2-digit',
				minute: '2-digit'
			});
		} catch {
			return '—';
		}
	}

	let place = $derived(
		network.geo_ip
			? [network.geo_ip.city, network.geo_ip.region, network.geo_ip.countryCode]
					.filter((part) => !!part)
					.join(', ')
			: ''
	);
	let showSubscription = $derived(!!network.premium_details || !!network.premium_status);
</script>

{#if network.geo_ip}
	<Card title="Location" class="span-4">
		<dl class="kv">
			<div>
				<dt>City</dt>
				<dd>{place || '—'}</dd>
			</div>
			<div>
				<dt>Local time</dt>
				<dd>{localTime(network.geo_ip.timezone)}</dd>
			</div>
			<div>
				<dt>Time zone</dt>
				<dd>{network.geo_ip.timezone || '—'}</dd>
			</div>
		</dl>
	</Card>
{/if}

{#if showSubscription}
	<Card title="Subscription" class="span-4">
		<dl class="kv">
			<div>
				<dt>Plan</dt>
				<dd>
					<span class="badge badge-neutral">{humanizeTier(network.premium_details?.tier)}</span>
				</dd>
			</div>
			{#if network.premium_status}
				<div>
					<dt>Status</dt>
					<dd>
						<StatusBadge
							variant="status"
							status={network.premium_status}
							label={humanize(network.premium_status)}
						/>
					</dd>
				</div>
			{/if}
			<div>
				<dt>Payment</dt>
				<dd>{humanize(network.premium_details?.payment_method)}</dd>
			</div>
			<div>
				<dt>Next billing</dt>
				<dd>{formatDateTime(network.premium_details?.next_billing_event_date)}</dd>
			</div>
		</dl>
	</Card>
{/if}

<Card title="System" class="span-4">
	<dl class="kv">
		<div>
			<dt>Last reboot</dt>
			<dd>{formatDateTime(network.last_reboot)}</dd>
		</div>
		<div>
			<dt>Firmware</dt>
			<dd>
				{#if network.updates}
					<a href="{networkSectionHref(network.id, 'system')}#firmware">
						<StatusBadge
							variant="status"
							status={null}
							tone={network.updates.has_update ? 'warning' : 'success'}
							label={network.updates.has_update ? 'Update available' : 'Up to date'}
						/>
					</a>
				{:else}
					—
				{/if}
			</dd>
		</div>
	</dl>
</Card>
