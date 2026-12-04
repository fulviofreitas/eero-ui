/**
 * Tests for ProfileDevicesSection.svelte:
 * - the shared DataTable is the only view control (no List / Grid toggle of its own)
 * - the device name is a link to the device page; the row itself carries no interactive role
 * - the manufacturer shows under the name only when the name does not already carry it
 * - row actions are secondary small buttons, paused or not
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import ProfileDevicesSection from './ProfileDevicesSection.svelte';
import type { ProfileDevice } from '$api/types';

function makeDevice(overrides: Partial<ProfileDevice> = {}): ProfileDevice {
	return {
		id: 'dev-1',
		url: null,
		mac: 'AA:BB:CC:DD:EE:01',
		ip: '192.168.1.100',
		nickname: 'iPhone',
		hostname: 'iphone',
		display_name: 'iPhone',
		manufacturer: 'Apple',
		connected: true,
		wireless: true,
		paused: false,
		...overrides
	};
}

function renderSection(devices: ProfileDevice[], onPauseDevice = vi.fn()) {
	const utils = render(ProfileDevicesSection, {
		props: {
			devices,
			deviceCount: devices.length,
			loading: false,
			onPauseDevice,
			onRefresh: vi.fn()
		}
	});
	return { ...utils, onPauseDevice };
}

describe('ProfileDevicesSection', () => {
	it('renders the table with no List / Grid toggle of its own', () => {
		renderSection([makeDevice()]);
		expect(screen.getByRole('table')).toBeInTheDocument();
		expect(screen.queryByRole('group', { name: 'Devices layout' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Grid' })).toBeNull();
	});

	it('links the device name to its page from a row with no interactive role', () => {
		renderSection([makeDevice()]);
		const link = screen.getByRole('link', { name: 'iPhone' });
		expect(link).toHaveAttribute('href', '/devices/dev-1');
		const row = link.closest('tr')!;
		expect(row).not.toHaveAttribute('role');
		expect(row).not.toHaveAttribute('tabindex');
	});

	it('shows the manufacturer only when the name does not already say it', () => {
		renderSection([
			makeDevice(),
			makeDevice({
				id: 'dev-2',
				mac: 'AA:BB:CC:DD:EE:02',
				display_name: 'Amazon',
				manufacturer: 'Amazon'
			}),
			makeDevice({
				id: 'dev-3',
				mac: 'AA:BB:CC:DD:EE:03',
				display_name: 'Google Nest Mini',
				manufacturer: 'Google'
			})
		]);
		expect(screen.getByText('Apple')).toBeInTheDocument();
		expect(screen.getAllByText('Amazon')).toHaveLength(1);
		expect(screen.queryByText('Google')).toBeNull();
	});

	it('marks the row offline while the status badge cell is excluded from the dimming', () => {
		renderSection([makeDevice({ connected: false, id: 'dev-2' })]);

		const badge = screen.getByText('Offline');
		expect(badge).toHaveClass('status-neutral');

		const row = badge.closest('tr')!;
		expect(row).toHaveClass('offline');
		const badgeCell = badge.closest('td')!;
		expect(badgeCell.className).not.toMatch(/paused|offline/);
	});

	it('gives Pause and Resume the same secondary small button and hands off to the page', async () => {
		const { onPauseDevice } = renderSection([
			makeDevice(),
			makeDevice({ id: 'dev-2', mac: 'AA:BB:CC:DD:EE:02', display_name: 'TV', paused: true })
		]);
		const pause = screen.getByRole('button', { name: 'Pause' });
		const resume = screen.getByRole('button', { name: 'Resume' });
		for (const button of [pause, resume]) expect(button).toHaveClass('btn-secondary', 'btn-sm');

		await fireEvent.click(pause);
		expect(onPauseDevice).toHaveBeenCalledWith(expect.objectContaining({ id: 'dev-1' }));
	});
});
