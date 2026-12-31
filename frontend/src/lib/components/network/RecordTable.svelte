<!--
  RecordTable

  Defensive table for diagnostics reads whose entry shape is not fixed upstream (network scan,
  channel utilisation): one column per key seen across the records, with readable headers
  ("rssi" -> "Signal (RSSI)") instead of raw keys. Flags read "Yes"/"No"; nested values are
  shown as compact JSON.
-->
<script lang="ts">
	import DataTable, { type DataTableColumn } from '$components/common/DataTable.svelte';
	import { humanize } from './overview-format';

	type Row = Record<string, unknown> & { __index: number };

	interface Props {
		id: string;
		label: string;
		records: Record<string, unknown>[];
		emptyTitle: string;
		emptyDescription?: string;
	}

	let { id, label, records, emptyTitle, emptyDescription }: Props = $props();

	const HEADERS: Record<string, string> = {
		ssid: 'SSID',
		bssid: 'BSSID',
		rssi: 'Signal (RSSI)',
		snr: 'SNR',
		mac: 'MAC',
		ip: 'IP',
		utilization: 'Utilisation',
		utilisation: 'Utilisation'
	};

	function header(key: string): string {
		return HEADERS[key.toLowerCase()] ?? humanize(key);
	}

	function display(value: unknown): string {
		if (value === null || value === undefined || value === '') return '—';
		// Plain text, never a coloured badge: a flag is not a status.
		if (typeof value === 'boolean') return value ? 'Yes' : 'No';
		if (typeof value === 'object') return JSON.stringify(value);
		return String(value);
	}

	let rows = $derived(records.map((record, index): Row => ({ ...record, __index: index })));

	let columns = $derived.by((): DataTableColumn<Row>[] => {
		const keys: string[] = [];
		for (const record of records) {
			for (const key of Object.keys(record)) if (!keys.includes(key)) keys.push(key);
		}
		return keys.map((key, i) => ({
			key,
			header: header(key),
			required: i === 0,
			accessor: (row: Row) => display(row[key])
		}));
	});
</script>

<DataTable
	{id}
	{label}
	{columns}
	{rows}
	getRowId={(row) => String(row.__index)}
	{emptyTitle}
	{emptyDescription}
	showColumnToggle={false}
/>
