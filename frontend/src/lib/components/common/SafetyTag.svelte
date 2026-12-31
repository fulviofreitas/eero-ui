<!--
  SafetyTag

  Says on the control, before the click, what a write will do (app.css `.tag-safety`):
  - `restarts`: "Restarts network" for settings-class writes.
  - `unverified`: "Not verified" for writes not verified end-to-end.
-->
<script module lang="ts">
	export type SafetyKind = 'restarts' | 'unverified';

	export const SAFETY_LABELS: Record<SafetyKind, string> = {
		restarts: 'Restarts network',
		unverified: 'Not verified'
	};
</script>

<script lang="ts">
	import Icon from './Icon.svelte';

	interface Props {
		kind: SafetyKind;
	}

	let { kind }: Props = $props();
</script>

<span class={['tag-safety', kind === 'unverified' && 'tag-unverified'].filter(Boolean).join(' ')}>
	<Icon name={kind === 'restarts' ? 'refresh' : 'help-circle'} size={14} />
	{SAFETY_LABELS[kind]}
</span>
