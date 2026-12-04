<!--
  NetworkHealthCard

  Network detail "Network Health" section - renders the arbitrary `network.health` object
  returned by the API as status tiles. Extracted from routes/network/[id]/+page.svelte
  (WP5 decomposition), including its formatting helpers (acronym map, label/value/status
  inference), which are used nowhere else in the route.
-->
<script lang="ts">
	import Card from '$components/common/Card.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';

	interface Props {
		health: Record<string, unknown>;
		class?: string;
	}

	let { health, class: className }: Props = $props();

	const ACRONYM_MAP: Record<string, string> = {
		dns: 'DNS',
		upnp: 'UPnP',
		ipv6: 'IPv6',
		ipv4: 'IPv4',
		wpa3: 'WPA3',
		wpa2: 'WPA2',
		wpa: 'WPA',
		wan: 'WAN',
		lan: 'LAN',
		nat: 'NAT',
		dhcp: 'DHCP',
		ssid: 'SSID',
		ip: 'IP',
		isp: 'ISP',
		sqm: 'SQM',
		vpn: 'VPN',
		ddns: 'DDNS',
		https: 'HTTPS',
		http: 'HTTP',
		udp: 'UDP',
		tcp: 'TCP',
		iot: 'IoT',
		qos: 'QoS',
		pppoe: 'PPPoE',
		vlan: 'VLAN',
		mac: 'MAC',
		id: 'ID'
	};

	function formatLabel(key: string): string {
		let label = key.replace(/_/g, ' ');
		label = label
			.split(' ')
			.map((word) => {
				const lower = word.toLowerCase();
				if (ACRONYM_MAP[lower]) {
					return ACRONYM_MAP[lower];
				}
				return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
			})
			.join(' ');
		return label;
	}

	function formatHealthObject(obj: unknown): { entries: [string, unknown][]; isSimple: boolean } {
		if (obj === null || obj === undefined) return { entries: [], isSimple: true };
		if (typeof obj !== 'object') return { entries: [['value', obj]], isSimple: true };

		const entries = Object.entries(obj as Record<string, unknown>);
		return { entries, isSimple: entries.length <= 2 };
	}

	function formatValue(val: unknown): string {
		if (val === null || val === undefined) return '—';
		if (typeof val === 'boolean') return val ? 'Yes' : 'No';
		if (typeof val === 'object') return JSON.stringify(val);
		return String(val);
	}

	function getHealthStatus(value: unknown): 'good' | 'warning' | 'bad' | 'neutral' {
		if (typeof value === 'boolean') return value ? 'good' : 'bad';
		if (typeof value === 'string') {
			const lower = value.toLowerCase();
			if (
				['connected', 'online', 'up', 'ok', 'good', 'active', 'enabled', 'true'].some((s) =>
					lower.includes(s)
				)
			)
				return 'good';
			if (
				['disconnected', 'offline', 'down', 'error', 'failed', 'disabled', 'false'].some((s) =>
					lower.includes(s)
				)
			)
				return 'bad';
			if (['warning', 'degraded', 'slow', 'limited'].some((s) => lower.includes(s)))
				return 'warning';
		}
		return 'neutral';
	}

	const TONES = { good: 'success', warning: 'warning', bad: 'danger', neutral: 'neutral' } as const;

	/** Readable value: "connected" -> "Connected", true -> "Yes", 99.95 (a percentage key) -> "99.95%". */
	function humanValue(key: string, val: unknown): string {
		if (val === null || val === undefined || val === '') return '—';
		if (typeof val === 'boolean') return val ? 'Yes' : 'No';
		if (typeof val === 'number') return /percent/i.test(key) ? `${val}%` : val.toLocaleString();
		if (typeof val === 'object') return formatValue(val);
		const text = String(val).replace(/_/g, ' ').trim();
		const lower = text.toLowerCase();
		if (lower === 'green') return 'Good';
		if (lower === 'yellow') return 'Degraded';
		if (lower === 'red') return 'Down';
		return lower.charAt(0).toUpperCase() + lower.slice(1);
	}

	function toneOf(val: unknown) {
		if (typeof val === 'string') {
			const lower = val.toLowerCase();
			if (lower === 'green') return 'success';
			if (lower === 'yellow') return 'warning';
			if (lower === 'red') return 'danger';
		}
		return TONES[getHealthStatus(val)];
	}

	/** Values that read as a state get a status dot and text; plain numbers stay plain. */
	function isState(val: unknown): boolean {
		return typeof val === 'boolean' || typeof val === 'string';
	}

	let flat = $derived(
		Object.entries(health ?? {}).filter(
			([, value]) => value !== null && value !== undefined && typeof value !== 'object'
		)
	);
	let nested = $derived(
		Object.entries(health ?? {}).filter(
			([, value]) => value !== null && typeof value === 'object' && !Array.isArray(value)
		) as [string, Record<string, unknown>][]
	);
</script>

{#snippet valueCell(key: string, value: unknown)}
	{#if isState(value)}
		<StatusBadge
			variant="status"
			status={String(value)}
			tone={toneOf(value)}
			label={humanValue(key, value)}
		/>
	{:else}
		<span class="num">{humanValue(key, value)}</span>
	{/if}
{/snippet}

{#if health && Object.keys(health).length > 0}
	<Card title="Network health" meta="Reported by the eero cloud" class={className}>
		<div class="stack">
			{#if flat.length > 0}
				<dl class="kv">
					{#each flat as [key, value] (key)}
						<div>
							<dt>{formatLabel(key)}</dt>
							<dd>{@render valueCell(key, value)}</dd>
						</div>
					{/each}
				</dl>
			{/if}
			{#each nested as [key, value] (key)}
				{@const parsed = formatHealthObject(value)}
				<div class="subsection">
					<h3 class="t-eyebrow">{formatLabel(key)}</h3>
					<dl class="kv">
						{#each parsed.entries as [subKey, subVal] (subKey)}
							<div>
								<dt>{formatLabel(subKey)}</dt>
								<dd>{@render valueCell(subKey, subVal)}</dd>
							</div>
						{/each}
					</dl>
				</div>
			{/each}
		</div>
	</Card>
{/if}
