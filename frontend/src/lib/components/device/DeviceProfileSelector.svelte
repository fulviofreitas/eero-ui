<!--
  DeviceProfileSelector

  Device detail "Profile" field: an inline select. Changing it assigns the device at once
  (decision 2: instant, no confirm; the store write is optimistic with rollback). Removing a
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
		onSelect: (profileId: string | null, profileName: string) => void;
	}

	let { profileName, profileId, profiles, loadingProfiles, changingProfile, onSelect }: Props =
		$props();

	const uid = $props.id();

	let options = $derived(
		[...profiles]
			.filter((p): p is ProfileSummary & { id: string } => p.id !== null)
			.sort((a, b) => a.name.localeCompare(b.name))
	);

	function handleChange(event: Event) {
		const id = (event.currentTarget as HTMLSelectElement).value;
		const profile = options.find((p) => p.id === id);
		if (profile) onSelect(profile.id, profile.name);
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
