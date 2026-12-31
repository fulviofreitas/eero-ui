import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import DeviceProfileSelector from './DeviceProfileSelector.svelte';

const profiles = [
	{
		id: 'p1',
		url: null,
		name: 'Kids',
		device_count: 2,
		paused: false,
		device_ids: [],
		devices: []
	},
	{
		id: 'p2',
		url: null,
		name: 'Guests',
		device_count: 1,
		paused: false,
		device_ids: [],
		devices: []
	}
];

describe('DeviceProfileSelector', () => {
	it('shows the current profile in the select', () => {
		render(DeviceProfileSelector, {
			props: {
				profileName: 'Kids',
				profileId: 'p1',
				profiles,
				loadingProfiles: false,
				changingProfile: false,
				onSelect: () => {}
			}
		});
		expect(screen.getByLabelText('Profile')).toHaveValue('p1');
	});

	it('falls back to "No profile" when unassigned', () => {
		render(DeviceProfileSelector, {
			props: {
				profileName: null,
				profileId: null,
				profiles,
				loadingProfiles: false,
				changingProfile: false,
				onSelect: () => {}
			}
		});
		expect(screen.getByLabelText('Profile')).toHaveValue('');
		expect(screen.getByRole('option', { name: 'No profile' })).toBeInTheDocument();
	});

	it('calls onSelect at once with the chosen profile id and name (no confirm)', async () => {
		const onSelect = vi.fn();
		render(DeviceProfileSelector, {
			props: {
				profileName: 'No Profile',
				profileId: null,
				profiles,
				loadingProfiles: false,
				changingProfile: false,
				onSelect
			}
		});
		await fireEvent.change(screen.getByLabelText('Profile'), { target: { value: 'p1' } });
		expect(onSelect).toHaveBeenCalledWith('p1', 'Kids');
	});

	it('snaps the select back to the real profile when the change fails', async () => {
		const onSelect = vi.fn().mockResolvedValue(false);
		render(DeviceProfileSelector, {
			props: {
				profileName: 'Kids',
				profileId: 'p1',
				profiles,
				loadingProfiles: false,
				changingProfile: false,
				onSelect
			}
		});
		const select = screen.getByLabelText('Profile');
		await fireEvent.change(select, { target: { value: 'p2' } });
		expect(onSelect).toHaveBeenCalledWith('p2', 'Guests');
		await waitFor(() => expect(select).toHaveValue('p1'));
	});

	it('snaps back when onSelect throws, and keeps the choice when it succeeds', async () => {
		const onSelect = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(true);
		render(DeviceProfileSelector, {
			props: {
				profileName: 'Kids',
				profileId: 'p1',
				profiles,
				loadingProfiles: false,
				changingProfile: false,
				onSelect
			}
		});
		const select = screen.getByLabelText('Profile');
		await fireEvent.change(select, { target: { value: 'p2' } });
		await waitFor(() => expect(select).toHaveValue('p1'));

		await fireEvent.change(select, { target: { value: 'p2' } });
		await Promise.resolve();
		expect(select).toHaveValue('p2');
	});

	it('offers "No profile" on an assigned device and calls onSelect(null) for it', async () => {
		const onSelect = vi.fn().mockResolvedValue(true);
		render(DeviceProfileSelector, {
			props: {
				profileName: 'Kids',
				profileId: 'p1',
				profiles,
				loadingProfiles: false,
				changingProfile: false,
				onSelect
			}
		});
		expect(screen.getByRole('option', { name: 'No profile' })).toBeInTheDocument();
		await fireEvent.change(screen.getByLabelText('Profile'), { target: { value: '' } });
		expect(onSelect).toHaveBeenCalledWith(null, 'No profile');
	});

	it('does not call onSelect when the choice is the current profile', async () => {
		const onSelect = vi.fn();
		render(DeviceProfileSelector, {
			props: {
				profileName: null,
				profileId: null,
				profiles,
				loadingProfiles: false,
				changingProfile: false,
				onSelect
			}
		});
		await fireEvent.change(screen.getByLabelText('Profile'), { target: { value: '' } });
		expect(onSelect).not.toHaveBeenCalled();
	});

	it('renders the profile link only when a profile is assigned', () => {
		render(DeviceProfileSelector, {
			props: {
				profileName: 'Kids',
				profileId: 'p1',
				profiles,
				loadingProfiles: false,
				changingProfile: false,
				onSelect: () => {}
			}
		});
		expect(screen.getByRole('link', { name: /View Kids profile/ })).toHaveAttribute(
			'href',
			'/profiles/p1'
		);
	});
});
