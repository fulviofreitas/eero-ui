<!--
  RestartCallout

  Section-level banner for sections where some settings restart every eero. Not every setting in
  such a section does (port forwards, reservations and content filters apply without a restart),
  so it points at the "Restarts network" tag that marks the ones that do. It adds no behaviour:
  each of those controls still confirms on its own, one setting at a time.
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
		<p class="callout-title">Some settings in this section restart every eero</p>
		<p>
			Those are marked “Restarts network” and ask before applying. {who} and you are disconnected for
			a short time.
		</p>
	</div>
</div>
