<!--
  DeviceTypePicker

  Device detail "Type" card. A dropdown built on
  the shared Dropdown primitive, offering the union of device types currently present across the
  device list (from devicesStore) plus a small static catalogue (eero-api ships no device-type
  catalogue of its own - backend/app/routes/devices.py validates against
  `^[a-z0-9_]{1,40}$` rather than a fixed enum), plus a free-text "Custom…" entry validated by
  that same pattern. Presentational only - the optimistic write-with-rollback (a verified
  write) lives in the parent route, matching DeviceProfileSelector's split.
-->
<script lang="ts">
	import { deviceTypeLabel } from './device-type';
	import { devicesStore } from '$stores';
	import Dropdown, { type DropdownItem } from '$components/common/Dropdown.svelte';
	import Button from '$components/common/Button.svelte';

	interface Props {
		deviceType: string | null;
		changing: boolean;
		onSelect: (deviceType: string) => void;
	}

	let { deviceType, changing, onSelect }: Props = $props();

	const DEVICE_TYPE_PATTERN = /^[a-z0-9_]{1,40}$/;

	const STATIC_TYPES = [
		'computer',
		'phone',
		'tablet',
		'tv',
		'game_console',
		'speaker',
		'camera',
		'printer',
		'iot',
		'other'
	];

	let customOpen = $state(false);
	let customValue = $state('');
	let customError: string | null = $state(null);

	// Union of the static catalogue and every device_type value currently present in the
	// device list, so a type set previously (by this UI or by the eero app) is always selectable.
	let knownTypes = $derived.by(() => {
		const fromList = $devicesStore.devices
			.map((d) => d.device_type)
			.filter((t): t is string => !!t);
		return Array.from(new Set([...STATIC_TYPES, ...fromList])).sort();
	});

	const label = deviceTypeLabel;

	let items = $derived<DropdownItem[]>([
		...knownTypes.map((type) => ({
			id: type,
			label: deviceType === type ? `✓ ${label(type)}` : label(type),
			onSelect: () => onSelect(type)
		})),
		{
			id: '__custom__',
			label: 'Custom…',
			onSelect: () => {
				customOpen = true;
				customValue = deviceType ?? '';
				customError = null;
			}
		}
	]);

	function submitCustom() {
		const value = customValue.trim().toLowerCase();
		if (!DEVICE_TYPE_PATTERN.test(value)) {
			customError = 'Must be lowercase letters, digits, or underscores (1-40 characters).';
			return;
		}
		customOpen = false;
		onSelect(value);
	}
</script>

<div class="field">
	<span class="field-label">Device type</span>
	<div class="device-type-control">
		{#if !customOpen}
			<Dropdown
				label={changing ? 'Updating…' : deviceType ? label(deviceType) : 'Not set'}
				{items}
				disabled={changing}
				align="left"
			/>
		{/if}
	</div>

	{#if customOpen}
		<div class="device-type-custom">
			<label for="device-type-custom-input" class="sr-only">Custom device type</label>
			<input
				id="device-type-custom-input"
				class="input"
				type="text"
				bind:value={customValue}
				placeholder="e.g. smart_speaker"
				disabled={changing}
			/>
			<Button type="button" variant="primary" onclick={submitCustom} disabled={changing}>
				Save
			</Button>
			<Button
				type="button"
				variant="secondary"
				onclick={() => (customOpen = false)}
				disabled={changing}
			>
				Cancel
			</Button>
		</div>
		{#if customError}
			<p class="field-error" role="alert">{customError}</p>
		{/if}
	{/if}
	<span class="field-help">Sets the icon in lists and topology</span>
</div>

<style>
	.device-type-custom {
		display: flex;
		gap: var(--space-2);
	}

	.device-type-custom input {
		flex: 1;
		min-width: 0;
	}
</style>
