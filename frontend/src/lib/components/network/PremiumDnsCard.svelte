<!--
  PremiumDnsCard

  DNS & filtering section: the premium DNS provider and its policies (read-only summary - not
  to be confused with DnsSettingsCard, which owns the DNS write form, servers and caching).
-->
<script lang="ts">
	import type { NetworkDetail } from '$api/types';
	import Card from '$components/common/Card.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import { humanize } from './overview-format';

	interface Props {
		network: NetworkDetail;
	}

	let { network }: Props = $props();
</script>

{#snippet onOff(enabled: boolean | null | undefined)}
	<StatusBadge
		variant="status"
		status={enabled ? 'online' : 'offline'}
		tone={enabled ? 'success' : 'neutral'}
		label={enabled ? 'On' : 'Off'}
	/>
{/snippet}

{#if network.premium_dns}
	<Card title="Security & filtering" meta="eero Plus DNS protection">
		<dl class="kv">
			<div>
				<dt>DNS provider</dt>
				<dd>{humanize(network.premium_dns.dns_provider)}</dd>
			</div>
			<div>
				<dt>Policies</dt>
				<dd>{@render onOff(network.premium_dns.dns_policies_enabled)}</dd>
			</div>
			{#if network.premium_dns.dns_policies}
				<div>
					<dt>Block malware</dt>
					<dd>{@render onOff(network.premium_dns.dns_policies.block_malware)}</dd>
				</div>
				<div>
					<dt>Ad blocking</dt>
					<dd>{@render onOff(network.premium_dns.dns_policies.ad_block)}</dd>
				</div>
			{/if}
		</dl>
	</Card>
{/if}
