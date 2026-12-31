<!--
  NetworkHealthCard

  Network detail "Network health" section - renders the arbitrary `network.health` object
  returned by the API as one list of plain rows, like every other key/value card: a nested
  group's `status` becomes a row named after the group ("Internet", "eero network") and its
  other fields follow as their own rows ("ISP up"). No eyebrow sub-headings. Extracted from routes/network/[id]/+page.svelte,
  including its formatting helpers (acronym map, label/value/status
  inference), which are used nowhere else in the route.
-->
<script lang="ts">
	import Card from '$components/common/Card.svelte';
	import StatusBadge from '$components/common/StatusBadge.svelte';
	import { SvelteSet } from 'svelte/reactivity';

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

	/** Sentence case with acronyms kept: "eero_network" -> "eero network", "isp_up" -> "ISP up". */
	function formatLabel(key: string): string {
		const words = key
			.replace(/_/g, ' ')
			.trim()
			.split(/\s+/)
			.map((word, i) => {
				const lower = word.toLowerCase();
				if (ACRONYM_MAP[lower]) return ACRONYM_MAP[lower];
				if (lower === 'eero' || lower === 'eeros') return lower;
				return i === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
			});
		return words.join(' ');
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

	/** "Status" -> "status", but "ISP up" stays as it is. */
	function lowerFirst(label: string): string {
		return /^[A-Z][a-z]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label;
	}

	interface HealthRow {
		label: string;
		key: string;
		value: unknown;
	}

	/** Every reported value as one row; a nested group's `status` is named after the group. */
	let rows = $derived.by((): HealthRow[] => {
		const out: HealthRow[] = [];
		const used = new SvelteSet<string>();
		const add = (label: string, key: string, value: unknown) => {
			if (value === null || value === undefined) return;
			const unique = used.has(label) ? `${label} (${out.length + 1})` : label;
			used.add(unique);
			out.push({ label: unique, key, value });
		};
		for (const [key, value] of Object.entries(health ?? {})) {
			if (value === null || value === undefined || Array.isArray(value)) continue;
			if (typeof value !== 'object') {
				add(formatLabel(key), key, value);
				continue;
			}
			const group = formatLabel(key);
			for (const [subKey, subVal] of Object.entries(value as Record<string, unknown>)) {
				const label = subKey === 'status' ? group : formatLabel(subKey);
				add(used.has(label) ? `${group} ${lowerFirst(label)}` : label, subKey, subVal);
			}
		}
		return out;
	});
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

{#if rows.length > 0}
	<Card title="Network health" meta="Reported by the eero cloud" class={className}>
		<dl class="kv">
			{#each rows as row (row.label)}
				<div>
					<dt>{row.label}</dt>
					<dd>{@render valueCell(row.key, row.value)}</dd>
				</div>
			{/each}
		</dl>
	</Card>
{/if}
