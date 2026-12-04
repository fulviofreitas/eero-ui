<!--
  DetailHeader

  Header for the detail routes (devices/[id], profiles/[id], eeros/[id], network/[id]). Renders
  through PageHeader: title, status next to it, subtitle as the meta line, actions on the right.

  It no longer renders a "Back to ..." link: the breadcrumbs in the top bar show where the page
  sits. `backHref` and `backLabel` are still accepted so existing routes keep compiling, and are
  unused.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import PageHeader from './PageHeader.svelte';

	interface Props {
		/** @deprecated unused; breadcrumbs replace the back link. */
		backHref?: string;
		/** @deprecated unused; breadcrumbs replace the back link. */
		backLabel?: string;
		title: string;
		subtitle?: string;
		status?: Snippet;
		actions?: Snippet;
	}

	let { title, subtitle, status, actions }: Props = $props();
</script>

<PageHeader {title} meta={subtitle} {status} {actions} />
