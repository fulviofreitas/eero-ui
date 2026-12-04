<!--
  EeroLightsControls

  The rows of the eero detail "Lights" card: the status light switch and its brightness.
  Both are verified writes: the page updates optimistically and rolls back on failure; the
  brightness commit is debounced by the page.
-->
<script lang="ts">
	import SettingRow from '$components/common/SettingRow.svelte';

	interface Props {
		ledOn: boolean | null;
		/** `null` when the eero hasn't reported a brightness (older firmware). */
		ledBrightness?: number | null;
		loading: boolean;
		onToggleLed: () => void;
		/** Fired on every slider input; the page debounces the write. */
		onSetLedBrightness?: (brightness: number) => void;
	}

	let { ledOn, ledBrightness = null, loading, onToggleLed, onSetLedBrightness }: Props = $props();

	function handleSliderInput(event: Event) {
		onSetLedBrightness?.(Number((event.currentTarget as HTMLInputElement).value));
	}
</script>

<div class="setting-list">
	<SettingRow
		label="Status light"
		help="The LED on the front of the eero"
		value={ledOn === null ? '—' : ledOn ? 'On' : 'Off'}
	>
		{#snippet control({ describedBy })}
			<input
				type="checkbox"
				role="switch"
				class="switch"
				aria-label="Status light"
				aria-describedby={describedBy}
				checked={ledOn === true}
				disabled={loading}
				onchange={onToggleLed}
			/>
		{/snippet}
	</SettingRow>
	{#if onSetLedBrightness}
		<SettingRow
			label="Brightness"
			help="Applies when the light is on"
			value={`${ledBrightness ?? 0}%`}
		>
			{#snippet control({ describedBy })}
				<input
					type="range"
					class="range"
					min="0"
					max="100"
					step="1"
					aria-label="LED brightness"
					aria-describedby={describedBy}
					value={ledBrightness ?? 0}
					disabled={loading || !ledOn}
					oninput={handleSliderInput}
				/>
			{/snippet}
		</SettingRow>
	{/if}
</div>
