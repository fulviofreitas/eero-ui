<!--
  MembersCard

  Network Advanced tab card (phase-6.0-revamp.md § 7 WP6, deliverable 10):
  the current user's role/permissions on the network, its members and its
  pending invites (`GET /networks/{id}/{permissions,members,invites}`). Every
  read fails soft server-side to `partial: true` on a 403 rather than
  throwing, rendered here as one muted note rather than three.

  Write controls (phase-6.0-revamp.md § 7 WP7, family 2): create/rename/cancel
  invites and cancel every pending admin-promotion invite. All unverified,
  non-settings writes (plan § 5) - wrapped in `ExperimentalGate`, every write
  goes through a `ConfirmDialog` stating it is not verified end-to-end.
  `promoteMember`/`removeAdmin` are NOT wired here: `NetworkMember` carries no
  id (allowlisted server-side to name/role/status only), so there is no
  non-secret handle to promote/demote a specific member by - a contract gap,
  not an oversight. The `actions` snippet prop is a seam for a caller-supplied
  header action, rendered next to the card title like every other card.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { Snippet } from 'svelte';
	import type { NetworkInvite, NetworkMember } from '$api/types';
	import { membersStore, uiStore } from '$stores';
	import Card from '$components/common/Card.svelte';
	import DataTable, { type DataTableColumn } from '$components/common/DataTable.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import Button from '$components/common/Button.svelte';
	import SafetyTag from '$components/common/SafetyTag.svelte';
	import { formatDay, humanize, humanizePermission } from './overview-format';

	interface Props {
		networkId: string;
		actions?: Snippet;
	}

	let { networkId, actions }: Props = $props();

	let cardState = $derived($membersStore);

	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';

	let inviteRole = $state<'owner' | 'admin'>('admin');
	let renamingInviteId = $state<string | null>(null);
	let renameValue = $state('');

	let enabledPermissions = $derived(
		Object.entries(cardState.permissions)
			.filter(([, enabled]) => enabled)
			.map(([key]) => humanizePermission(key))
	);

	let hasInvites = $derived(cardState.invites.length > 0);

	let partial = $derived(
		cardState.permissionsPartial || cardState.membersPartial || cardState.invitesPartial
	);

	const memberColumns: DataTableColumn<NetworkMember>[] = [
		{
			key: 'name',
			header: 'Name',
			required: true,
			primary: true,
			accessor: (row) => row.name ?? '—'
		},
		{ key: 'role', header: 'Role', accessor: (row) => humanize(row.role) },
		{ key: 'status', header: 'Status', accessor: (row) => humanize(row.status) }
	];

	const inviteColumns: DataTableColumn<NetworkInvite>[] = [
		{
			key: 'role',
			header: 'Role',
			required: true,
			primary: true,
			accessor: (row) => humanize(row.role)
		},
		{ key: 'status', header: 'Status', accessor: (row) => humanize(row.status) },
		{ key: 'created', header: 'Created', accessor: (row) => formatDay(row.created) },
		{ key: 'expires', header: 'Expires', accessor: (row) => formatDay(row.expires) },
		{ key: 'actions', header: 'Actions', actions: true, render: inviteActionsCell }
	];

	function getMemberRowId(row: NetworkMember): string {
		return `${row.name ?? ''}:${row.role ?? ''}:${cardState.members.indexOf(row)}`;
	}

	function getInviteRowId(row: NetworkInvite): string {
		return row.id ?? String(cardState.invites.indexOf(row));
	}

	function load() {
		membersStore.fetch(networkId);
	}

	onMount(load);

	function handleInviteFormSubmit(event: SubmitEvent) {
		event.preventDefault();
		requestCreateInvite();
	}

	function requestCreateInvite() {
		const role = inviteRole;
		uiStore.confirm({
			title: 'Create invite',
			message: `Create an invite for the ${humanize(role)} role?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Create',
			onConfirm: async () => {
				try {
					await membersStore.createInvite(networkId, role);
					uiStore.success('Invite created');
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to create invite');
				}
			}
		});
	}

	function startRenameInvite(invite: NetworkInvite) {
		if (!invite.id) return;
		renamingInviteId = invite.id;
		renameValue = '';
	}

	function cancelRenameInvite() {
		renamingInviteId = null;
		renameValue = '';
	}

	function requestRenameInvite(invite: NetworkInvite) {
		if (!invite.id) return;
		const inviteId = invite.id;
		const nickname = renameValue.trim();
		if (!nickname) return;
		uiStore.confirm({
			title: 'Rename invite',
			message: `Rename this invite to "${nickname}"?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Rename',
			onConfirm: async () => {
				try {
					await membersStore.updateInvite(networkId, inviteId, nickname);
					uiStore.success('Invite renamed');
					cancelRenameInvite();
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to rename invite');
				}
			}
		});
	}

	function requestDeleteInvite(invite: NetworkInvite) {
		if (!invite.id) return;
		const inviteId = invite.id;
		uiStore.confirm({
			title: 'Cancel invite',
			message: 'Cancel this pending invite?',
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Cancel invite',
			danger: true,
			onConfirm: async () => {
				try {
					await membersStore.deleteInvite(networkId, inviteId);
					uiStore.success('Invite cancelled');
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to cancel invite');
				}
			}
		});
	}

	function requestCancelPendingAdmin() {
		uiStore.confirm({
			title: 'Cancel pending admin invites',
			message: 'Cancel every pending admin-promotion invite for this network?',
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Cancel all',
			danger: true,
			onConfirm: async () => {
				try {
					await membersStore.cancelPendingAdmin(networkId);
					uiStore.success('Pending admin invites cancelled');
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to cancel pending admins');
				}
			}
		});
	}
</script>

<Card title="Members & permissions" meta="Who can manage this network" {actions}>
	{#if cardState.loading && !cardState.role && cardState.members.length === 0}
		<Skeleton variant="table-rows" rows={3} columns={3} />
	{:else if cardState.error}
		<ErrorState message={cardState.error} onRetry={load} />
	{:else}
		<div class="stack">
			{#if partial}
				<p class="text-muted text-sm" role="note">Some data unavailable for this account.</p>
			{/if}

			<dl class="kv">
				<div>
					<dt>Your role</dt>
					<dd>{cardState.role ? humanize(cardState.role) : 'Unknown'}</dd>
				</div>
				<div>
					<dt>Permissions</dt>
					<dd>
						{#if enabledPermissions.length === 0}
							No permissions granted
						{:else}
							<details class="disclosure">
								<summary>
									{enabledPermissions.length}
									{enabledPermissions.length === 1 ? 'permission' : 'permissions'}
								</summary>
								<ul class="permission-list">
									{#each enabledPermissions as label (label)}
										<li>{label}</li>
									{/each}
								</ul>
							</details>
						{/if}
					</dd>
				</div>
			</dl>

			<section class="stack-sm" aria-labelledby="members-heading">
				<h3 id="members-heading" class="t-eyebrow">Members</h3>
				<DataTable
					id="network-members"
					label="Network members"
					columns={memberColumns}
					rows={cardState.members}
					getRowId={getMemberRowId}
					emptyTitle="No members"
					showColumnToggle={false}
				/>
			</section>

			<section class="stack-sm" aria-labelledby="invites-heading">
				<div class="row-between">
					<h3 id="invites-heading" class="t-eyebrow">Pending invites</h3>
					<SafetyTag kind="unverified" />
				</div>

				<ExperimentalGate>
					<form class="row invite-form" onsubmit={handleInviteFormSubmit}>
						<div class="field">
							<label class="field-label" for="invite-role">Invite role</label>
							<select
								id="invite-role"
								class="select select-auto"
								bind:value={inviteRole}
								disabled={cardState.applying}
							>
								<option value="admin">Admin</option>
								<option value="owner">Owner</option>
							</select>
						</div>
						<Button type="submit" variant="primary" disabled={cardState.applying}>
							Send invite
						</Button>
						{#if hasInvites}
							<Button
								variant="danger-outline"
								onclick={requestCancelPendingAdmin}
								disabled={cardState.applying}
							>
								Cancel pending admin invites
							</Button>
						{/if}
					</form>
				</ExperimentalGate>

				<DataTable
					id="network-invites"
					label="Pending invites"
					columns={inviteColumns}
					rows={cardState.invites}
					getRowId={getInviteRowId}
					emptyTitle="No pending invites"
					showColumnToggle={false}
				/>
			</section>
		</div>
	{/if}
</Card>

{#snippet inviteActionsCell(row: NetworkInvite)}
	<ExperimentalGate>
		{#if renamingInviteId === row.id}
			<span class="row row-actions">
				<input
					class="input"
					type="text"
					aria-label="Invite nickname"
					bind:value={renameValue}
					placeholder="New nickname"
				/>
				<Button
					size="sm"
					variant="primary"
					onclick={() => requestRenameInvite(row)}
					disabled={cardState.applying || !renameValue.trim()}
				>
					Save
				</Button>
				<Button size="sm" variant="ghost" onclick={cancelRenameInvite}>Cancel</Button>
			</span>
		{:else}
			<span class="row row-actions">
				<Button size="sm" onclick={() => startRenameInvite(row)} disabled={cardState.applying}>
					Rename
				</Button>
				<Button
					size="sm"
					variant="danger-outline"
					onclick={() => requestDeleteInvite(row)}
					disabled={cardState.applying}
				>
					Cancel
				</Button>
			</span>
		{/if}
	</ExperimentalGate>
{/snippet}

<style>
	.permission-list {
		margin: var(--space-2) 0 0;
		padding-left: var(--space-4);
	}

	.invite-form {
		align-items: flex-end;
		flex-wrap: wrap;
	}

	.row-actions {
		justify-content: flex-end;
		flex-wrap: nowrap;
	}
</style>
