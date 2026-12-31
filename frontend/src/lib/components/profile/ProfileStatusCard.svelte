<!--
  ProfileStatusCard

  Warning callout under the profile header while the profile is paused. Renders nothing while
  internet access is active: the header badge already says so.
-->
<script lang="ts">
	import Icon from '$components/common/Icon.svelte';

	interface Props {
		paused: boolean;
		name?: string;
	}

	let { paused, name }: Props = $props();
</script>

{#if paused}
	<div class="callout callout-warning" role="status">
		<Icon name="pause" size={16} />
		<div>
			<p class="callout-title">Internet access paused</p>
			<p>
				Every device in {name ? `the ${name} profile` : 'this profile'} is blocked from the internet until
				you resume it.
			</p>
		</div>
	</div>
{/if}

<style>
	p {
		margin: 0;
	}
</style>
