import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/svelte';
import TopBar from './TopBar.svelte';
import { withSettingsLock, resetSettingsLock } from '#lib/stores/settingsLock.js';
import type { NetworkSummary } from '$api/types';

const home: NetworkSummary = {
	id: 'net-1',
	name: 'Home',
	status: 'online',
	guest_network_enabled: false,
	public_ip: null,
	isp_name: null
};
const cabin: NetworkSummary = { ...home, id: 'net-2', name: 'Cabin', status: 'offline' };

function props(selectedNetwork: NetworkSummary) {
	const noop = () => {};
	return {
		crumbs: [{ label: 'Dashboard' }],
		networks: [home, cabin],
		selectedNetwork,
		drawer: false,
		drawerOpen: false,
		drawerId: 'drawer',
		theme: 'light' as const,
		onOpenDrawer: noop,
		onNetworkChange: noop,
		onSearch: noop,
		onToggleTheme: noop,
		onAccount: noop,
		onShortcuts: noop,
		onSignOut: noop
	};
}

function switcher() {
	return screen.getByLabelText('Network').closest('.network-switcher') as HTMLElement;
}

describe('TopBar network pill', () => {
	beforeEach(() => resetSettingsLock());

	it('shows Online / Offline from the network status', () => {
		const { unmount } = render(TopBar, { props: props(home) });
		expect(switcher()).toHaveTextContent('Online');
		unmount();

		render(TopBar, { props: props(cabin) });
		expect(switcher()).toHaveTextContent('Offline');
	});

	it('shows a warning "Restarting…" badge while the selected network applies a settings write', async () => {
		render(TopBar, { props: props(home) });

		let release!: () => void;
		const pending = withSettingsLock('net-1', () => new Promise<void>((r) => (release = r)));

		await waitFor(() => expect(switcher()).toHaveTextContent('Restarting…'));
		expect(switcher()).not.toHaveTextContent('Online');
		expect(switcher().querySelector('.badge-warning')).not.toBeNull();

		release();
		await pending;
		await waitFor(() => expect(switcher()).toHaveTextContent('Online'));
		expect(switcher()).not.toHaveTextContent('Restarting…');
	});

	it('ignores a settings write on a network that is not selected', async () => {
		render(TopBar, { props: props(home) });

		let release!: () => void;
		const pending = withSettingsLock('net-2', () => new Promise<void>((r) => (release = r)));
		await Promise.resolve();

		expect(switcher()).toHaveTextContent('Online');
		release();
		await pending;
	});
});

describe('TopBar user menu', () => {
	it('shows Sign out with the log-out icon', async () => {
		render(TopBar, { props: { ...props(home), userName: 'Alex' } });
		await fireEvent.click(screen.getByRole('button', { name: /alex/i }));
		const signOut = screen.getByRole('menuitem', { name: 'Sign out' });
		expect(signOut.querySelector('use')?.getAttribute('href')).toBe('#icon-log-out');
	});
});
