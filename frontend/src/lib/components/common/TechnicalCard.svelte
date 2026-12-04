<!--
  TechnicalCard

  Shared detail-page "Technical" section (consistency pass). Replaces four bespoke copies
  (DeviceStatusCard's Technical section, EeroTechnicalCard, ProfileTechnicalCard and
  OverviewCard's Technical section) with one component: a list of id rows plus an optional
  API URL row. Always the last block on a detail page.
-->
<script lang="ts">
	import InfoRow from './InfoRow.svelte';

	interface IdRow {
		label: string;
		value: string | null | undefined;
	}

	interface Props {
		ids: IdRow[];
		apiUrl?: string | null;
	}

	let { ids, apiUrl = null }: Props = $props();

	const uid = $props.id();
	const titleId = `technical-title-${uid}`;
</script>

<section class="card wide-card" aria-labelledby={titleId}>
	<div class="card-header">
		<h2 id={titleId} class="t-card-title">Technical</h2>
	</div>
	<div class="card-body technical-list">
		{#each ids as row (row.label)}
			<InfoRow label={row.label} value={row.value || '—'} mono />
		{/each}
		{#if apiUrl}
			<InfoRow label="API URL" value={apiUrl} mono />
		{/if}
	</div>
</section>

<style>
	.wide-card {
		grid-column: 1 / -1;
	}

	.technical-list {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
		gap: 0 var(--space-6);
	}
</style>
