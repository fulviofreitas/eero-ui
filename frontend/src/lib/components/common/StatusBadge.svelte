<!--
  StatusBadge

  Thin wrapper over the global `.badge` / `.status` classes (app.css section 11). A status is
  always a dot plus a text label, never colour alone. Labels are Sentence case and humanised
  (`"connected"` -> "Connected", `"update_available"` -> "Update available").

  - `variant="badge"` (default): tinted pill, for tables and headers.
  - `variant="status"`: plain dot + text, for key/value rows and dense lists.
  - `label` overrides the derived text; `tone` overrides the derived colour. An unknown, "None"
    or missing status is neutral grey, never info blue.
  - `size` is accepted for older call sites and ignored: there is one dot size.
-->
<script module lang="ts">
	export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

	const TONES: Record<string, StatusTone> = {
		online: 'success',
		connected: 'success',
		green: 'success',
		active: 'success',
		enabled: 'success',
		offline: 'neutral',
		disconnected: 'neutral',
		red: 'neutral',
		inactive: 'neutral',
		disabled: 'neutral',
		none: 'neutral',
		unknown: 'neutral',
		blocked: 'danger',
		error: 'danger',
		failed: 'danger',
		paused: 'warning',
		warning: 'warning',
		yellow: 'warning',
		pending: 'info',
		updating: 'info'
	};

	const LABELS: Record<string, string> = {
		green: 'Online',
		red: 'Offline',
		yellow: 'Warning'
	};

	/**
	 * Tone for a status value. Anything not listed (an unknown enum, "None", an empty or missing
	 * value) is neutral: info blue is kept for states that are actually in progress.
	 */
	export function statusTone(status: string | null | undefined): StatusTone {
		return TONES[(status ?? '').trim().toLowerCase()] ?? 'neutral';
	}

	/** Sentence case, with separators turned into spaces. Empty input gives an em dash. */
	export function statusLabel(status: string | null | undefined): string {
		const normalized = (status ?? '').trim().toLowerCase();
		if (LABELS[normalized]) return LABELS[normalized];
		const words = normalized.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
		if (!words) return '—';
		return words.charAt(0).toUpperCase() + words.slice(1);
	}
</script>

<script lang="ts">
	interface Props {
		status:
			| 'online'
			| 'offline'
			| 'connected'
			| 'disconnected'
			| 'blocked'
			| 'paused'
			| 'warning'
			| string
			| null
			| undefined;
		label?: string;
		tone?: StatusTone;
		variant?: 'badge' | 'status';
		showDot?: boolean;
		/** @deprecated one dot size only; accepted and ignored. */
		size?: 'sm' | 'md';
	}

	let { status, label, tone, variant = 'badge', showDot = true }: Props = $props();

	const resolvedTone = $derived(tone ?? statusTone(status));
	const text = $derived(label ?? statusLabel(status));
</script>

{#if variant === 'status'}
	<span class="status status-{resolvedTone}">
		<span class="dot" aria-hidden="true"></span>
		{text}
	</span>
{:else}
	<span class="badge badge-{resolvedTone} status-{resolvedTone}">
		{#if showDot}
			<span class="dot" aria-hidden="true"></span>
		{/if}
		{text}
	</span>
{/if}
