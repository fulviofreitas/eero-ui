/**
 * Tests for PowerSavingScheduleModal: incoming days (capitalised, legacy
 * `mon`..`sun`, lowercase full names) tick the right boxes, and submit
 * always writes capitalised full names.
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import PowerSavingScheduleModal from './PowerSavingScheduleModal.svelte';

const BASE = {
	id: 'schedule-1',
	name: 'Overnight',
	start_time: '01:00',
	end_time: '06:00',
	enabled: true
};

function renderModal(days: string[], onSubmit = vi.fn()) {
	render(PowerSavingScheduleModal, {
		props: {
			open: true,
			schedule: { ...BASE, days },
			submitting: false,
			onClose: vi.fn(),
			onSubmit
		}
	});
	return onSubmit;
}

describe('PowerSavingScheduleModal', () => {
	it('ticks boxes for legacy three-letter days', async () => {
		renderModal(['mon', 'wed']);
		await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Mon' })).toBeChecked());
		expect(screen.getByRole('checkbox', { name: 'Wed' })).toBeChecked();
		expect(screen.getByRole('checkbox', { name: 'Tue' })).not.toBeChecked();
	});

	it('ticks boxes for capitalised and lowercase full names', async () => {
		renderModal(['Friday', 'sunday']);
		await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Fri' })).toBeChecked());
		expect(screen.getByRole('checkbox', { name: 'Sun' })).toBeChecked();
		expect(screen.getByRole('checkbox', { name: 'Sat' })).not.toBeChecked();
	});

	it('submits capitalised full names, including for legacy input', async () => {
		const onSubmit = renderModal(['mon']);
		await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Mon' })).toBeChecked());
		await fireEvent.click(screen.getByRole('checkbox', { name: 'Tue' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
		expect(onSubmit).toHaveBeenCalledWith(
			expect.objectContaining({ days: ['Monday', 'Tuesday'], name: 'Overnight' })
		);
	});

	it('submits Monday when a fresh schedule ticks Mon', async () => {
		const onSubmit = vi.fn();
		render(PowerSavingScheduleModal, {
			props: { open: true, schedule: null, submitting: false, onClose: vi.fn(), onSubmit }
		});
		await fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'Nights' } });
		await fireEvent.click(screen.getByRole('checkbox', { name: 'Mon' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
		expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ days: ['Monday'] }));
	});
});
