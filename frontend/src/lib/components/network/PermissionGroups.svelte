<!--
  PermissionGroups

  The current user's granted permissions, grouped by area (`groupPermissions`): one block per
  area with its name and count, then its permissions as wrapping neutral badges. The "Subnets"
  area lists one line per subnet ("Guest", "Business") with that subnet's capabilities. Only
  granted permissions are passed in, so nothing here is status by colour. Left-aligned and
  wrapping, so it reflows at 320 px without sideways scroll.
-->
<script lang="ts">
	import type { PermissionGroup } from './permission-groups';

	interface Props {
		id: string;
		groups: PermissionGroup[];
		hidden?: boolean;
	}

	let { id, groups, hidden = false }: Props = $props();
</script>

<div {id} class="permission-groups" {hidden}>
	{#each groups as group (group.id)}
		{@const groupLabelId = `${id}-${group.id}`}
		<div class="permission-group">
			<p class="t-label permission-group-label" id={groupLabelId}>
				{group.label}
				<span class="t-meta">{group.count}</span>
			</p>
			{#if group.items.length > 0}
				<ul class="permission-chips" aria-labelledby={groupLabelId}>
					{#each group.items as item (item)}
						<li class="badge badge-neutral">{item}</li>
					{/each}
				</ul>
			{/if}
			{#if group.subgroups.length > 0}
				<div class="permission-subgroups">
					{#each group.subgroups as sub (sub.id)}
						{@const subLabelId = `${groupLabelId}-${sub.id}`}
						<span class="t-meta" id={subLabelId}>{sub.label}</span>
						<ul class="permission-chips" aria-labelledby="{groupLabelId} {subLabelId}">
							{#each sub.items as item (item)}
								<li class="badge badge-neutral">{item}</li>
							{/each}
						</ul>
					{/each}
				</div>
			{/if}
		</div>
	{/each}
</div>

<style>
	.permission-groups {
		display: flex;
		flex-direction: column;
	}

	.permission-groups[hidden] {
		display: none;
	}

	.permission-group {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding: var(--space-3) 0;
		border-top: 1px solid var(--color-border-muted);
	}

	.permission-group-label {
		display: flex;
		align-items: baseline;
		gap: var(--space-2);
		margin: 0;
	}

	.permission-chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-2);
		min-width: 0;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Subnet name, then its capabilities: a two-column matrix that keeps the names aligned. */
	.permission-subgroups {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		align-items: baseline;
		gap: var(--space-2) var(--space-3);
	}
</style>
