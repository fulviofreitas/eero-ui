import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import EeroLightsControls from './EeroLightsControls.svelte';

const base = { ledOn: true, loading: false, onToggleLed: () => {} };

describe('EeroLightsControls', () => {
	it('shows the status light as a switch reflecting the LED state', () => {
		render(EeroLightsControls, { props: { ...base, ledOn: true } });
		expect(screen.getByRole('switch', { name: 'Status light' })).toBeChecked();
	});

	it('shows the switch off when the LED is off', () => {
		render(EeroLightsControls, { props: { ...base, ledOn: false } });
		expect(screen.getByRole('switch', { name: 'Status light' })).not.toBeChecked();
	});

	it('calls onToggleLed when the switch changes', async () => {
		const onToggleLed = vi.fn();
		render(EeroLightsControls, { props: { ...base, onToggleLed } });
		await fireEvent.click(screen.getByRole('switch', { name: 'Status light' }));
		expect(onToggleLed).toHaveBeenCalledOnce();
	});

	it('disables the switch while an action is in flight', () => {
		render(EeroLightsControls, { props: { ...base, loading: true } });
		expect(screen.getByRole('switch', { name: 'Status light' })).toBeDisabled();
	});

	describe('LED brightness slider', () => {
		it('is not rendered when onSetLedBrightness is not supplied', () => {
			render(EeroLightsControls, { props: base });
			expect(screen.queryByRole('slider')).not.toBeInTheDocument();
		});

		it('renders the current brightness and calls onSetLedBrightness on input', async () => {
			const onSetLedBrightness = vi.fn();
			render(EeroLightsControls, {
				props: { ...base, ledBrightness: 40, onSetLedBrightness }
			});

			const slider = screen.getByRole('slider', { name: 'LED brightness' }) as HTMLInputElement;
			expect(slider.value).toBe('40');
			expect(screen.getByText('40%')).toBeInTheDocument();

			await fireEvent.input(slider, { target: { value: '75' } });
			expect(onSetLedBrightness).toHaveBeenCalledWith(75);
		});

		it('disables the slider while loading or while the LED is off', () => {
			render(EeroLightsControls, {
				props: { ...base, ledOn: false, ledBrightness: 40, onSetLedBrightness: () => {} }
			});
			expect(screen.getByRole('slider')).toBeDisabled();
		});
	});
});
