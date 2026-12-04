<!--
  SettingRow

  One row per setting (app.css `.setting-row`): on the left the label, any safety tags and the
  help text; on the right the current value and the control. Every setting appears exactly once.

  - `value`: plain string or snippet. Left out (undefined), the row has no value column at all
    (a control-only row); passed as null or '', it renders one em dash (a missing value).
  - `help` (or the older name `hint`): one line under the label.
  - `safety`: tags shown next to the label ("Restarts network", "Not verified").
  - `readonly`: never renders `control`; shows a "Read-only" tag.
  - `disabledReason`: shown visibly under the help text. Its id, and the help text's, are passed
    to the `control` snippet as `describedBy`, so the control can set `aria-describedby`:
      {#snippet control({ describedBy })}<input aria-describedby={describedBy} ... />{/snippet}
-->
<script module lang="ts">
	export interface SettingControlContext {
		/** Space-separated ids of the help text and the disabled reason, if any. */
		describedBy: string | undefined;
		/** True when a `disabledReason` is set. */
		disabled: boolean;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import SafetyTag, { type SafetyKind } from './SafetyTag.svelte';

	interface Props {
		label: string;
		/** Secondary text under the label. */
		help?: string;
		/** @deprecated older name of `help`. */
		hint?: string;
		/** Undefined: no value column. null / '': an em dash. */
		value?: string | null | Snippet;
		control?: Snippet<[SettingControlContext]>;
		readonly?: boolean;
		safety?: SafetyKind[];
		/** Why the control is disabled ("Disabled by operator", "Fix 1 error"). */
		disabledReason?: string;
	}

	let {
		label,
		help,
		hint,
		value,
		control,
		readonly = false,
		safety = [],
		disabledReason
	}: Props = $props();

	const uid = $props.id();
	const helpId = `setting-help-${uid}`;
	const reasonId = `setting-reason-${uid}`;
	const helpText = $derived(help ?? hint);
	const describedBy = $derived(
		[helpText && helpId, disabledReason && reasonId].filter(Boolean).join(' ') || undefined
	);

	function isSnippet(candidate: unknown): candidate is Snippet {
		return typeof candidate === 'function';
	}
</script>

<div class={['setting-row', readonly && 'is-readonly'].filter(Boolean).join(' ')}>
	<div class="setting-text">
		<div class="setting-label">
			<span>{label}</span>
			{#each safety as kind (kind)}
				<SafetyTag {kind} />
			{/each}
		</div>
		{#if helpText}
			<span class="setting-help" id={helpId}>{helpText}</span>
		{/if}
		{#if disabledReason}
			<span class="disabled-reason" id={reasonId}>{disabledReason}</span>
		{/if}
	</div>
	<div class="setting-control">
		{#if value !== undefined}
			<span class="setting-value">
				{#if isSnippet(value)}
					{@render value()}
				{:else}
					{value === null || value === '' ? '—' : value}
				{/if}
			</span>
		{/if}
		{#if readonly}
			<span class="badge badge-neutral">Read-only</span>
		{:else if control}
			{@render control({ describedBy, disabled: !!disabledReason })}
		{/if}
	</div>
</div>
