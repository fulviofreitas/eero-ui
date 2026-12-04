<!--
  MembersCard

  Members & notifications section, two cards. "Members": the current user's role and
  permissions, then the network's members (`GET /networks/{id}/{permissions,members}`), with
  the invite form in the card header; role and status columns show only when some member has
  one. "Pending invites" (`/invites`), each invite's Rename and Cancel in a row menu. Every
  read fails soft server-side to `partial: true` on a 403 rather than throwing, rendered here
  as one muted note rather than three.

  Write controls: create/rename/cancel
  invites and cancel every pending admin-promotion invite. All unverified,
  non-settings writes - wrapped in `ExperimentalGate`, every write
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
	import EmptyState from '$components/common/EmptyState.svelte';
	import Dropdown, { type DropdownItem } from '$components/common/Dropdown.svelte';
	import Icon from '$components/common/Icon.svelte';
	import RenameModal from '$components/common/RenameModal.svelte';
	import PermissionGroups from './PermissionGroups.svelte';
	import { formatDay, humanize } from './overview-format';
	import { groupPermissions } from './permission-groups';

	interface Props {
		networkId: string;
		actions?: Snippet;
	}

	let { networkId, actions: headerActions }: Props = $props();

	let cardState = $derived($membersStore);

	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';

	let inviteRole = $state<'owner' | 'admin'>('admin');
	let renamingInvite = $state<NetworkInvite | null>(null);

	let permissionGroups = $derived(
		groupPermissions(
			Object.entries(cardState.permissions)
				.filter(([, enabled]) => enabled)
				.map(([key]) => key)
		)
	);
	let permissionCount = $derived(permissionGroups.reduce((n, g) => n + g.count, 0));
	let permissionsOpen = $state(false);
	const PERMISSIONS_ID = 'members-permissions';

	let hasInvites = $derived(cardState.invites.length > 0);

	let partial = $derived(
		cardState.permissionsPartial || cardState.membersPartial || cardState.invitesPartial
	);

	/** A member value that says something (eero reports unknown ones as "none"/"unknown"). */
	function known(value: string | null | undefined): boolean {
		const text = value?.trim().toLowerCase();
		return !!text && text !== 'none' && text !== 'unknown' && text !== 'null';
	}

	// Columns empty for every member (role/status "—") are left out rather than shown blank.
	let memberColumns = $derived.by((): DataTableColumn<NetworkMember>[] => {
		const columns: DataTableColumn<NetworkMember>[] = [
			{
				key: 'name',
				header: 'Name',
				required: true,
				primary: true,
				accessor: (row) => row.name ?? '—'
			}
		];
		if (cardState.members.some((m) => known(m.role))) {
			columns.push({
				key: 'role',
				header: 'Role',
				accessor: (row) => (known(row.role) ? humanize(row.role) : '—')
			});
		}
		if (cardState.members.some((m) => known(m.status))) {
			columns.push({
				key: 'status',
				header: 'Status',
				accessor: (row) => (known(row.status) ? humanize(row.status) : '—')
			});
		}
		return columns;
	});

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
		renamingInvite = invite;
	}

	function cancelRenameInvite() {
		renamingInvite = null;
	}

	function requestRenameInvite(invite: NetworkInvite, name: string) {
		if (!invite.id) return;
		const inviteId = invite.id;
		const nickname = name.trim();
		if (!nickname) return;
		renamingInvite = null;
		uiStore.confirm({
			title: 'Rename invite',
			message: `Rename this invite to "${nickname}"?`,
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Rename',
			onConfirm: async () => {
				try {
					await membersStore.updateInvite(networkId, inviteId, nickname);
					uiStore.success('Invite renamed');
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to rename invite');
				}
			}
		});
	}

	function inviteLabel(invite: NetworkInvite): string {
		return known(invite.role) ? `${humanize(invite.role)} invite` : 'Invite';
	}

	function inviteMenu(invite: NetworkInvite): DropdownItem[] {
		return [
			{
				id: 'rename',
				label: 'Rename…',
				icon: 'edit',
				disabled: !invite.id,
				onSelect: () => startRenameInvite(invite)
			},
			{
				id: 'cancel',
				label: 'Cancel invite…',
				icon: 'trash',
				danger: true,
				disabled: !invite.id,
				onSelect: () => requestDeleteInvite(invite)
			}
		];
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

{#if cardState.loading && !cardState.role && cardState.members.length === 0}
	<Card title="Members" meta="Who can manage this network" actions={headerActions}>
		<Skeleton variant="table-rows" rows={3} columns={3} />
	</Card>
{:else if cardState.error}
	<Card title="Members" meta="Who can manage this network" actions={headerActions}>
		<ErrorState message={cardState.error} onRetry={load} />
	</Card>
{:else}
	<Card title="Members" meta="Who can manage this network" flush>
		{#snippet actions()}
			{@render headerActions?.()}
			<ExperimentalGate silent>
				<form class="row invite-form" onsubmit={handleInviteFormSubmit}>
					<label class="sr-only" for="invite-role">Invite role</label>
					<select
						id="invite-role"
						class="select select-sm select-auto"
						bind:value={inviteRole}
						disabled={cardState.applying}
					>
						<option value="admin">Admin</option>
						<option value="owner">Owner</option>
					</select>
					<SafetyTag kind="unverified" />
					<Button variant="secondary" type="submit" size="sm" disabled={cardState.applying}>
						Send invite
					</Button>
				</form>
			</ExperimentalGate>
		{/snippet}
		<div class="card-body stack">
			<dl class="kv">
				<div>
					<dt>Your role</dt>
					<dd>{cardState.role ? humanize(cardState.role) : 'Unknown'}</dd>
				</div>
				<div>
					<dt>Permissions</dt>
					<dd>
						{#if permissionCount === 0}
							No permissions granted
						{:else}
							<Button
								variant="ghost"
								size="sm"
								icon={permissionsOpen ? 'chevron-up' : 'chevron-down'}
								aria-expanded={permissionsOpen}
								aria-controls={PERMISSIONS_ID}
								onclick={() => (permissionsOpen = !permissionsOpen)}
							>
								{permissionCount}
								{permissionCount === 1 ? 'permission' : 'permissions'}
							</Button>
						{/if}
					</dd>
				</div>
			</dl>
			{#if permissionCount > 0}
				<PermissionGroups id={PERMISSIONS_ID} groups={permissionGroups} hidden={!permissionsOpen} />
			{/if}
			{#if partial}
				<p class="t-meta" role="note">Some data unavailable for this account.</p>
			{/if}
			<ExperimentalGate />
		</div>
		<DataTable
			id="network-members"
			label="Network members"
			columns={memberColumns}
			rows={cardState.members}
			getRowId={getMemberRowId}
			emptyTitle="No members"
			showColumnToggle={false}
		/>
	</Card>

	<Card title="Pending invites" meta="Invites not accepted yet" flush={hasInvites}>
		{#snippet actions()}
			{#if hasInvites}
				<ExperimentalGate silent>
					<SafetyTag kind="unverified" />
					<Button
						size="sm"
						variant="danger-outline"
						onclick={requestCancelPendingAdmin}
						disabled={cardState.applying}
					>
						Cancel pending admin invites
					</Button>
				</ExperimentalGate>
			{/if}
		{/snippet}
		{#if hasInvites}
			<DataTable
				id="network-invites"
				label="Pending invites"
				columns={inviteColumns}
				rows={cardState.invites}
				getRowId={getInviteRowId}
				emptyTitle="No pending invites"
				showColumnToggle={false}
			/>
		{:else}
			<EmptyState
				compact
				title="No pending invites"
				description="Invites you send appear here until they are accepted."
			/>
		{/if}
	</Card>
{/if}

{#snippet inviteActionsCell(row: NetworkInvite)}
	<ExperimentalGate silent>
		<Dropdown
			label="Actions for {inviteLabel(row)}"
			items={inviteMenu(row)}
			disabled={cardState.applying}
			triggerClass="btn btn-ghost btn-sm btn-icon btn-kebab"
		>
			{#snippet trigger()}
				<Icon name="more-vertical" />
			{/snippet}
		</Dropdown>
	</ExperimentalGate>
{/snippet}

<RenameModal
	open={renamingInvite !== null}
	title="Rename invite"
	label="Nickname"
	initialValue=""
	submitting={cardState.applying}
	notes={[{ kind: 'unverified', text: NOT_VERIFIED_DETAIL }]}
	onClose={cancelRenameInvite}
	onSubmit={(name) => renamingInvite && requestRenameInvite(renamingInvite, name)}
/>

<style>
	.invite-form {
		flex-wrap: wrap;
		gap: var(--space-2);
	}
</style>
