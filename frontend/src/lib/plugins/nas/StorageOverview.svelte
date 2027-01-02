<script lang="ts">
	import { onMount } from 'svelte';
	import Card from '$components/common/Card.svelte';
	import Button from '$components/common/Button.svelte';
	import { formatBytes } from '#lib/utils/format-bytes.js';
	import type { NASDisk, NASSnapshot, NASStorage } from './types.js';

	let { nas, networkId }: { nas: NASSnapshot; networkId: string } = $props();
	type Layout = Record<string, string>;
	let saved = $state<Layout>({});
	let draft = $state<Layout | null>(null);
	let error = $state('');
	const key = $derived('nas-layout-v1:' + JSON.stringify([networkId, nas.id, nas.host]));
	const layout = $derived(draft ?? saved);

	onMount(() => {
		try {
			const data = JSON.parse(localStorage.getItem(key) ?? '{}');
			if (data && typeof data === 'object' && !Array.isArray(data)) saved = data;
		} catch {
			error = 'Could not read the storage layout in this browser.';
		}
	});

	function save() {
		if (!draft) return;
		try {
			localStorage.setItem(key, JSON.stringify(draft));
			saved = draft;
			draft = null;
			error = '';
		} catch {
			error = 'Could not save the layout. Check browser storage permissions.';
		}
	}

	// Table indexes can move between polls. Prefer physical slots and reported names.
	function diskKey(disk: NASDisk) {
		return 'disk:' + (disk.bay == null ? disk.name : [disk.enclosure_id, disk.bay].join('/'));
	}
	function volumeKey(volume: NASStorage) {
		return 'volume:' + volume.name;
	}
	function poolKey(pool: NASStorage) {
		return 'pool:' + pool.name;
	}

	const items = $derived([
		...nas.disks
			.filter((d) => d.pool_id == null && !d.storage_role)
			.map((disk) => ({ id: diskKey(disk), name: disk.name })),
		...nas.volumes
			.filter((v) => v.pool_id == null)
			.map((volume) => ({ id: volumeKey(volume), name: volume.name }))
	]);
	const automatic = $derived(nas.disks.length + nas.volumes.length - items.length);
	const description = $derived.by(() => {
		if (!nas.pools.length) return 'No storage pools reported.';
		if (!automatic)
			return 'Automatic mapping unavailable. Manual assignments are saved in this browser only.';
		if (items.length)
			return 'QTS reports part of this layout. Edit layout applies only to items QTS could not map.';
		return 'Disk and volume assignments refresh automatically from QTS.';
	});

	function group(name: string, pool: NASStorage | null = null) {
		return { name, pool, disks: [] as NASDisk[], volumes: [] as NASStorage[] };
	}

	const groups = $derived.by(() => {
		const pools = nas.pools.map((pool) => group(pool.name, pool));
		const cache = group('Cache');
		const spare = group('Spare disks');
		const unmapped = group('Unmapped');
		function destination(poolId: number | null | undefined, key: string) {
			return (
				pools.find(
					({ pool }) =>
						pool && (poolId != null ? pool.pool_id === poolId : poolKey(pool) === layout[key])
				) ?? unmapped
			);
		}
		for (const volume of nas.volumes) {
			destination(volume.pool_id, volumeKey(volume)).volumes.push(volume);
		}
		for (const disk of nas.disks) {
			if (disk.storage_role === 'cache') cache.disks.push(disk);
			else if (disk.storage_role === 'spare') spare.disks.push(disk);
			else destination(disk.pool_id, diskKey(disk)).disks.push(disk);
		}
		return [...pools, cache, spare, unmapped].filter(
			(g) => g.pool || g.disks.length || g.volumes.length
		);
	});
</script>

<Card title="Storage overview" level={3} meta={description}>
	{#snippet actions()}
		{#if draft}
			<Button variant="secondary" onclick={() => (draft = null)}>Cancel</Button>
			<Button variant="secondary" onclick={save}>Save layout</Button>
		{:else if nas.pools.length && items.length}
			<Button variant="secondary" onclick={() => (draft = { ...saved })}>Edit layout</Button>
		{/if}
	{/snippet}
	{#if error}<p role="alert">{error}</p>{/if}
	{#if draft}
		<div class="editor grid">
			{#each items as { id, name }}
				<label>
					{name}
					<select
						value={draft[id] ?? ''}
						onchange={(event) => {
							if (draft) draft[id] = event.currentTarget.value;
						}}
					>
						<option value="">Unmapped</option>
						{#each nas.pools as pool}
							<option value={poolKey(pool)}>{pool.name}</option>
						{/each}
					</select>
				</label>
			{/each}
		</div>
	{/if}
	<div class="grid groups">
		{#each groups as { name, pool, disks, volumes }}
			<section class={['group', { unmapped: name === 'Unmapped' }]} aria-label={name}>
				<div class="pool-heading">
					<h4>{name}</h4>
					{#if pool}<span>{formatBytes(pool.capacity_bytes)} total</span>{/if}
				</div>
				{#if volumes.length}
					<h5>Volumes</h5>
					<div class="grid">
						{#each volumes as volume}
							<div class="tile">
								<strong>{volume.name}</strong>{#if volume.pool_id == null && pool}<small>
										Manual
									</small>{/if}
								<span>
									{formatBytes(volume.capacity_bytes)}{volume.used_percent == null
										? ''
										: ' · ' + volume.used_percent + '% used'}
								</span>
								{#if volume.used_percent != null}
									<progress
										aria-label={volume.name + ' usage'}
										max="100"
										value={volume.used_percent}
									></progress>
								{/if}
							</div>
						{/each}
					</div>
				{:else if pool}<p>No volumes mapped</p>{/if}
				{#if disks.length}
					<h5>Physical disks</h5>
					<div class="grid">
						{#each disks as disk}
							<div class="tile">
								<strong>{disk.name}</strong>{#if disk.pool_id == null && pool}<small>
										Manual
									</small>{/if}
								<span>{formatBytes(disk.capacity_bytes)}</span>
							</div>
						{/each}
					</div>
				{:else if pool}<p>No disks mapped</p>{/if}
			</section>
		{:else}
			<p>No storage data available.</p>
		{/each}
	</div>
</Card>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 145px), 1fr));
		gap: var(--space-2);
		font-size: var(--text-sm);
		overflow-wrap: anywhere;
	}
	.groups {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr));
		gap: var(--space-4);
	}
	.group,
	.tile {
		padding: var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		background: var(--color-bg-surface);
	}
	.group {
		background: var(--color-accent-subtle);
		border-color: color-mix(in srgb, var(--color-accent) 50%, var(--color-border));
	}
	.unmapped {
		background: var(--color-bg-inset);
		border: 1px dashed var(--color-border);
	}
	.pool-heading {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: var(--space-2);
	}
	h4 {
		font-size: var(--text-base);
	}
	h5,
	p,
	span {
		color: var(--color-text-secondary);
	}
	h5,
	p {
		margin: var(--space-3) 0 var(--space-2);
		font-size: var(--text-sm);
	}
	.tile,
	label {
		display: grid;
		gap: var(--space-1);
		min-width: 0;
	}
	progress,
	select {
		width: 100%;
		min-width: 0;
	}
	progress {
		height: 7px;
		accent-color: var(--color-accent);
	}
	.editor {
		margin-bottom: var(--space-4);
	}
</style>
