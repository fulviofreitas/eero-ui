import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import GuestNetworkCard from './GuestNetworkCard.svelte';

describe('GuestNetworkCard', () => {
	it('shows a checked switch and "Guests can join" when the guest network is on', () => {
		render(GuestNetworkCard, { props: { enabled: true, loading: false, onToggle: () => {} } });
		expect(screen.getByRole('switch', { name: 'Guest network' })).toBeChecked();
		expect(screen.getByText('Guests can join')).toBeInTheDocument();
	});

	it('shows an unchecked switch when the guest network is off', () => {
		render(GuestNetworkCard, { props: { enabled: false, loading: false, onToggle: () => {} } });
		expect(screen.getByRole('switch', { name: 'Guest network' })).not.toBeChecked();
		expect(screen.getByText('Guest network is off')).toBeInTheDocument();
	});

	it('calls onToggle when the switch changes', async () => {
		const onToggle = vi.fn();
		render(GuestNetworkCard, { props: { enabled: true, loading: false, onToggle } });
		await fireEvent.click(screen.getByRole('switch', { name: 'Guest network' }));
		expect(onToggle).toHaveBeenCalledOnce();
	});

	it('disables the switch while a toggle is in flight', () => {
		render(GuestNetworkCard, { props: { enabled: true, loading: true, onToggle: () => {} } });
		expect(screen.getByRole('switch', { name: 'Guest network' })).toBeDisabled();
	});
});
