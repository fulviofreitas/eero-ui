<!--
  NotificationsCard

  Members & notifications section, two cards: "Notifications" (the settings from `GET
  /networks/{id}/notifications`, each named for people with a short description instead of the
  raw key) and "Notification history" (the unread flag and the paginated history from
  `/notifications/history`).

  Write controls: toggling a setting sends the FULL
  settings map (read-first from the store) via `PUT /networks/{id}/
  notifications`; "Mark all read" hits `/notifications/mark-read`. Both
  unverified, non-settings writes - the toggle is gated on
  `EERO_DASHBOARD_EXPERIMENTAL_WRITES` (kept as a visible-but-disabled switch
  with "Disabled by operator" rather than removed), and "Mark all read" is
  wrapped in `ExperimentalGate` and only offered while something is unread. Every write goes through a `ConfirmDialog` naming
  "not verified end-to-end". `changed: false` (no requested value actually
  differed) surfaces as an info toast, not a success toast.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { notificationsStore, uiStore } from '$stores';
	import { experimentalWrites } from '$stores/entitlements';
	import Card from '$components/common/Card.svelte';
	import ErrorState from '$components/common/ErrorState.svelte';
	import EmptyState from '$components/common/EmptyState.svelte';
	import Skeleton from '$components/common/Skeleton.svelte';
	import SettingRow from '$components/common/SettingRow.svelte';
	import SafetyTag from '$components/common/SafetyTag.svelte';
	import ExperimentalGate from '$components/common/ExperimentalGate.svelte';
	import Button from '$components/common/Button.svelte';
	import { formatDateTime, humanize, notificationSetting } from './overview-format';

	interface Props {
		networkId: string;
	}

	let { networkId }: Props = $props();

	let cardState = $derived($notificationsStore);
	let settingsEntries = $derived(Object.entries(cardState.settings));
	let settingsReason = $derived(
		!$experimentalWrites
			? 'Disabled by operator'
			: cardState.applying
				? 'Another change is being applied'
				: undefined
	);

	const NOT_VERIFIED_DETAIL = 'This action is not verified end-to-end against the eero cloud.';

	/** "device.new" -> "New device joins"; unknown keys are humanised. */
	function settingLabel(key: string): string {
		return notificationSetting(key).label;
	}

	const MESSAGE_KEYS = ['message', 'title', 'text', 'body', 'description', 'type'];
	const TIME_KEYS = ['timestamp', 'time', 'created_at', 'created'];

	function firstString(entry: Record<string, unknown>, keys: string[]): string | null {
		for (const key of keys) {
			const value = entry[key];
			if (typeof value === 'string' && value.trim()) return value;
		}
		return null;
	}

	function historyMessage(entry: Record<string, unknown>): string {
		const message = firstString(entry, MESSAGE_KEYS);
		if (message) return /^[a-z0-9]+(_[a-z0-9]+)+$/.test(message) ? humanize(message) : message;
		return 'Notification';
	}

	function historyTime(entry: Record<string, unknown>): string | null {
		const time = firstString(entry, TIME_KEYS);
		return time ? formatDateTime(time) : null;
	}

	function load() {
		notificationsStore.fetch(networkId);
	}

	function loadMore() {
		notificationsStore.loadMore(networkId);
	}

	onMount(load);

	function requestToggleSetting(key: string, nextValue: boolean, input: HTMLInputElement) {
		const label = settingLabel(key);
		uiStore.confirm({
			title: 'Update notification setting',
			message: `${nextValue ? 'Turn on' : 'Turn off'} "${label}" notifications?`,
			details: [NOT_VERIFIED_DETAIL],
			changes: [{ label, current: nextValue ? 'Off' : 'On', next: nextValue ? 'On' : 'Off' }],
			confirmText: nextValue ? 'Turn on' : 'Turn off',
			onCancel: () => {
				input.checked = !nextValue;
			},
			onConfirm: async () => {
				try {
					const changed = await notificationsStore.updateSettings(networkId, {
						...cardState.settings,
						[key]: nextValue
					});
					if (!changed) {
						uiStore.info('No changes to apply.');
						return;
					}
					uiStore.success('Notification setting updated');
				} catch (err) {
					input.checked = !nextValue;
					uiStore.error(err instanceof Error ? err.message : 'Failed to update setting');
				}
			}
		});
	}

	function requestMarkRead() {
		uiStore.confirm({
			title: 'Mark all notifications read',
			message: 'Mark every notification on this network as read?',
			details: [NOT_VERIFIED_DETAIL],
			confirmText: 'Mark read',
			onConfirm: async () => {
				try {
					await notificationsStore.markRead(networkId);
					uiStore.success('Notifications marked read');
				} catch (err) {
					uiStore.error(err instanceof Error ? err.message : 'Failed to mark notifications read');
				}
			}
		});
	}
</script>

{#if cardState.loading && settingsEntries.length === 0 && cardState.history.length === 0}
	<Card title="Notifications" meta="What this network alerts you about">
		<Skeleton variant="table-rows" rows={4} columns={2} />
	</Card>
{:else if cardState.error && cardState.history.length === 0 && settingsEntries.length === 0}
	<Card title="Notifications" meta="What this network alerts you about">
		<ErrorState message={cardState.error} onRetry={load} />
	</Card>
{:else}
	<!-- flush: setting rows carry their own inset. Every toggle here is the same unverified write,
	     so one tag beside the list stands for all of them instead of one per row. -->
	<Card title="Notifications" meta="What this network alerts you about" flush>
		{#snippet actions()}
			{#if $experimentalWrites && settingsEntries.length > 0}
				<SafetyTag kind="unverified" />
			{/if}
		{/snippet}
		{#if settingsEntries.length === 0}
			<EmptyState
				compact
				title="No notification settings"
				description="The eero cloud reported no notification settings for this network."
			/>
		{:else}
			<div class="setting-list">
				{#each settingsEntries as [key, enabled] (key + ':' + cardState.revision)}
					{@const text = notificationSetting(key)}
					<SettingRow
						label={text.label}
						help={text.help}
						disabledReason={settingsReason}
						value={enabled ? 'On' : 'Off'}
					>
						{#snippet control(ctx)}
							<input
								class="switch"
								type="checkbox"
								role="switch"
								aria-label={text.label}
								aria-describedby={ctx.describedBy}
								checked={enabled}
								disabled={ctx.disabled}
								onchange={(e) => requestToggleSetting(key, !enabled, e.currentTarget)}
							/>
						{/snippet}
					</SettingRow>
				{/each}
			</div>
		{/if}
	</Card>

	<Card
		title="Notification history"
		meta="Alerts this network has sent, newest first"
		flush
		footer={!cardState.error && cardState.hasMore && cardState.history.length > 0
			? loadOlder
			: undefined}
	>
		{#snippet actions()}
			<span class="badge {cardState.hasUnread ? 'badge-warning' : 'badge-neutral'}">
				{cardState.hasUnread ? 'Unread notifications' : 'All caught up'}
			</span>
			{#if cardState.hasUnread}
				<ExperimentalGate silent>
					<SafetyTag kind="unverified" />
					<Button size="sm" onclick={requestMarkRead} disabled={cardState.applying}>
						Mark all read
					</Button>
				</ExperimentalGate>
			{/if}
		{/snippet}
		<div class="stack">
			{#if cardState.history.length === 0}
				<EmptyState
					compact
					title="No notification history"
					description="Alerts this network sends appear here."
				/>
			{:else}
				<ol class="setting-list history-list">
					{#each cardState.history as entry, i (i)}
						{@const time = historyTime(entry)}
						<li class="setting-row">
							<span>{historyMessage(entry)}</span>
							{#if time}
								<span class="t-meta">{time}</span>
							{/if}
						</li>
					{/each}
				</ol>
			{/if}
			{#if cardState.error}
				<ErrorState
					message={cardState.error}
					onRetry={loadMore}
					retryLabel="Try loading older again"
				/>
			{/if}
		</div>
	</Card>
{/if}

{#snippet loadOlder()}
	<Button type="button" onclick={loadMore} loading={cardState.loadingMore}>Load older</Button>
{/snippet}

<style>
	.history-list {
		margin: 0;
		padding: 0;
		list-style: none;
	}
</style>
