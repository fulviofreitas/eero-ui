<!--
  InfoRow

  Extracted from the `.info-row` pattern duplicated across 9 files. A label/value pair, with
  an optional monospace value (IPs, MACs, IDs) and an optional copy-to-clipboard action.

  Bug-fix follow-up (maintainer screenshot, 2026-09-25): several callers were
  passing `JSON.stringify(...)` for raw-envelope-passthrough object/array
  values, rendering a wall of JSON. `value` now accepts `unknown`; an
  object or array falls back to `NestedValue` instead of being stringified.
  `copyable` still copies the original value's string form.
-->
<script lang="ts">
	import Button from './Button.svelte';
	import NestedValue from './NestedValue.svelte';

	interface Props {
		label: string;
		value: unknown;
		mono?: boolean;
		copyable?: boolean;
	}

	let { label, value, mono = false, copyable = false }: Props = $props();

	let isNested = $derived(typeof value === 'object' && value !== null);

	let copied = $state(false);
	let copyTimeout: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		try {
			await navigator.clipboard.writeText(String(value));
			copied = true;
			clearTimeout(copyTimeout);
			copyTimeout = setTimeout(() => (copied = false), 1500);
		} catch {
			// Clipboard API can be denied/unavailable; fail silently, nothing to roll back.
		}
	}
</script>

<div class="info-row">
	<span class="info-label">{label}</span>
	<span class="info-value-wrapper">
		<span class="info-value" class:mono>
			{#if isNested}
				<NestedValue {value} />
			{:else}
				{value === null || value === undefined || value === '' ? '—' : value}
			{/if}
		</span>
		{#if copyable}
			<Button
				variant="ghost"
				size="sm"
				icon={copied ? 'check' : 'copy'}
				label={copied ? `${label} copied` : `Copy ${label}`}
				title={copied ? 'Copied' : 'Copy'}
				onclick={copy}
			/>
		{/if}
	</span>
</div>

<style>
	.info-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		min-height: var(--row-height-compact);
		padding: var(--space-1) 0;
		border-bottom: 1px solid var(--color-border-muted);
	}

	.info-row:last-child {
		border-bottom: none;
	}

	.info-label {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
	}

	.info-value-wrapper {
		display: flex;
		align-items: center;
		gap: var(--space-1);
		min-width: 0;
	}

	.info-value {
		text-align: right;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
