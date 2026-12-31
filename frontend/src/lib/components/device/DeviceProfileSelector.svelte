<!--
  DeviceProfileSelector

  Device detail "Profile" field: an inline select. Changing it moves the device at once
  (instant, no confirm; the store write is optimistic with rollback). "No profile" is always
  offered: choosing it calls `onSelect(null, 'No profile')`, which takes the device out of its
  profile. When `onSelect` reports a failure (resolves `false` or throws), the select snaps back
  to the real profile.
-->
<script lang="ts">
	import type { ProfileSummary } from '$api/types';

	interface Props {
		profileName: string | null;
		profileId: string | null;
		profiles: ProfileSummary[];
		loadingProfiles: boolean;
		changingProfile: boolean;
		/**
		 * `profileId` is `null` for "No profile". Resolve `false` (or throw) when the change
		 * failed, so the select can snap back.
		 */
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
		const chosen = select.value;
		if (chosen === (profileId ?? '')) return;
		const profile = options.find((p) => p.id === chosen);
		if (chosen !== '' && !profile) return;
		let ok = true;
		try {
			ok = (await onSelect(profile?.id ?? null, profile?.name ?? 'No profile')) !== false;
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
		<option value="">No profile</option>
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
