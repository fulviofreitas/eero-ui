<!--
  RestartCallout

  Section-level banner for sections whose settings restart every eero (ux-wireframes § 3.3).
  It adds no behaviour: each control still confirms on its own, one setting at a time.
-->
<script lang="ts">
	import Icon from '$components/common/Icon.svelte';

	interface Props {
		eeroCount?: number | null;
	}

	let { eeroCount = null }: Props = $props();

	let who = $derived(
		typeof eeroCount === 'number' && eeroCount > 1
			? `All ${eeroCount} eeros restart`
			: 'Every eero restarts'
	);
</script>

<div class="callout callout-warning" role="note">
	<Icon name="alert-triangle" size={16} />
	<div>
		<p class="callout-title">Changes in this section restart every eero</p>
		<p>
			{who} and you are disconnected for a short time. Each change asks for confirmation first, one setting
			at a time.
		</p>
	</div>
</div>
