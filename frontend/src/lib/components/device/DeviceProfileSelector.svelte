<!--
  DeviceProfileSelector

  Device detail "Profile" field: an inline select. Changing it assigns the device at once
  (instant, no confirm; the store write is optimistic with rollback). When `onSelect` reports a
  failure (resolves `false` or throws), the select snaps back to the real profile. Removing a
  device from its profile is not supported by the endpoint, so "No profile" is only shown as
  the current state, never offered as a change.
-->
<script lang="ts">
	import type { ProfileSummary } from '$api/types';

	interface Props {
		profileName: string | null;
		profileId: string | null;
		profiles: ProfileSummary[];
		loadingProfiles: boolean;
		changingProfile: boolean;
		/** Resolve `false` (or throw) when the change failed, so the select can snap back. */
		onSelect: (
			profileId: string | null,
			profileName: string
		) => void | boolean | Promise<void | boolean>;
	}

	let { profileName, profileId, profiles, loadingProfiles, changingProfile, onSelect }: Props =
		$props();

	const uid = $props.id();

	let options = $derived(
		[...profiles]
			.filter((p): p is ProfileSummary & { id: string } => p.id !== null)
			.sort((a, b) => a.name.localeCompare(b.name))
	);

	async function handleChange(event: Event) {
		const select = event.currentTarget as HTMLSelectElement;
		const profile = options.find((p) => p.id === select.value);
		if (!profile) return;
		let ok = true;
		try {
			ok = (await onSelect(profile.id, profile.name)) !== false;
		} catch {
			ok = false;
		}
		// Failed: show the profile the device really has, not the rejected choice.
		if (!ok) select.value = profileId ?? '';
	}
</script>

<div class="field">
	<label class="field-label" for="profile-{uid}">Profile</label>
	<select
		id="profile-{uid}"
		class="select"
		value={profileId ?? ''}
		disabled={changingProfile || loadingProfiles}
		aria-describedby="profile-help-{uid}"
		onchange={handleChange}
	>
		{#if !profileId}
			<option value="">No profile</option>
		{/if}
		{#if profileId && !options.some((p) => p.id === profileId)}
			<option value={profileId}>{profileName ?? profileId}</option>
		{/if}
		{#each options as profile (profile.id)}
			<option value={profile.id}>{profile.name}</option>
		{/each}
	</select>
	<span class="field-help" id="profile-help-{uid}">
		{#if changingProfile}
			Updating…
		{:else if profileId}
			<a href="/profiles/{profileId}">View {profileName ?? 'profile'} profile</a>
		{:else}
			Applies the profile's schedules and filters to this device
		{/if}
	</span>
</div>
