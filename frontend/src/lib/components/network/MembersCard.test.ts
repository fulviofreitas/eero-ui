/**
 * Tests for MembersCard.
 *
 * Coverage:
 * - loads and renders role, permissions, members and invites on mount
 * - permissions sit behind a disclosure button (aria-expanded) and render grouped by area
 * - the partial note renders when any one source reports partial:true
 * - a 5xx renders ErrorState with a working retry
 * - gate-off hides every invite/admin write control
 * - gate-on: cancelling an invite goes through ConfirmDialog naming
 *   "not verified end-to-end" before any DELETE fires
 * - a successful invite create/delete confirmation re-lists
 * - a failed write surfaces an error toast
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import MembersCard from './MembersCard.svelte';
import { membersStore, entitlementsStore, uiStore, confirmDialog } from '$stores';
import { server } from '../../../../tests/mocks/server';

function mockEntitlements(experimentalWrites: boolean) {
	server.use(
		http.get('/api/networks/:networkId/entitlements', () =>
			HttpResponse.json({
				features: [],
				upsell_features: [],
				is_premium: null,
				premium_status: null,
				capabilities: [],
				experimental_writes: experimentalWrites
			})
		)
	);
}

/** Open the invite row's menu and pick one of its items. */
async function openInviteMenuItem(name: RegExp) {
	await fireEvent.click(screen.getByRole('button', { name: 'Actions for Member invite' }));
	await fireEvent.click(screen.getByRole('menuitem', { name }));
}

describe('MembersCard', () => {
	beforeEach(() => {
		membersStore.clear();
		entitlementsStore.clear();
		uiStore.closeConfirm();
	});

	it('loads and renders role, permissions, members and invites on mount', async () => {
		render(MembersCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getAllByText('Owner').length).toBeGreaterThan(0));
		expect(screen.getByText('Manage devices')).toBeInTheDocument();
		expect(screen.getByText('Alice')).toBeInTheDocument();
		expect(screen.getByText('Pending')).toBeInTheDocument();
	});

	it('renders permissions as readable labels in a collapsed list, never raw keys', async () => {
		server.use(
			http.get('/api/networks/:networkId/permissions', () =>
				HttpResponse.json({
					permissions: {
						can_manage_devices: true,
						can_manage_members: true,
						can_manage_guest_network: true
					},
					role: 'owner',
					partial: false
				})
			)
		);

		const { container } = render(MembersCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Manage devices')).toBeInTheDocument());
		expect(screen.getByText('Manage members')).toBeInTheDocument();
		expect(screen.getByText('Manage guest network')).toBeInTheDocument();
		expect(screen.getByText('3 permissions')).toBeInTheDocument();
		expect(container.textContent).not.toContain('can_manage');

		// Collapsed by default behind a real disclosure button that controls the panel.
		const toggle = screen.getByRole('button', { name: '3 permissions' });
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		const panel = container.querySelector(`#${toggle.getAttribute('aria-controls')}`);
		expect(panel).not.toBeNull();
		expect(panel!.hasAttribute('hidden')).toBe(true);
		expect(panel!.querySelectorAll('li').length).toBe(3);

		await fireEvent.click(toggle);
		expect(toggle).toHaveAttribute('aria-expanded', 'true');
		expect(panel!.hasAttribute('hidden')).toBe(false);

		await fireEvent.click(toggle);
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
	});

	it('groups dotted permission keys by area with readable labels', async () => {
		server.use(
			http.get('/api/networks/:networkId/permissions', () =>
				HttpResponse.json({
					permissions: {
						network: true,
						'network.admin_invites': true,
						'network.subnets.guest.multi_ssid': true,
						'network.subnets.business.bandwidth_limit': true,
						'amazon.account': true,
						'user.conversations_token': true,
						'network.reboot': false
					},
					role: 'owner',
					partial: false
				})
			)
		);

		const { container } = render(MembersCard, { props: { networkId: 'network-123' } });

		const toggle = await screen.findByRole('button', { name: '6 permissions' });
		await fireEvent.click(toggle);

		const network = screen.getByRole('list', { name: /^Network/ });
		expect(within(network).getByText('Access')).toBeInTheDocument();
		expect(within(network).getByText('Admin invites')).toBeInTheDocument();
		expect(screen.getByRole('list', { name: /Subnets.*Guest/ })).toHaveTextContent('Multi SSID');
		expect(screen.getByRole('list', { name: /Subnets.*Business/ })).toHaveTextContent(
			'Bandwidth limit'
		);
		expect(screen.getByRole('list', { name: /^Amazon/ })).toHaveTextContent('Account');
		expect(screen.getByRole('list', { name: /^Your account/ })).toHaveTextContent(
			'Conversations token'
		);
		// Denied permissions and raw dotted keys never render.
		expect(container.textContent).not.toContain('Reboot');
		expect(container.textContent).not.toMatch(/\w\.\w/);
	});

	it('renders the partial note when any one source reports partial:true', async () => {
		server.use(
			http.get('/api/networks/:networkId/invites', () =>
				HttpResponse.json({ invites: [], partial: true })
			)
		);

		render(MembersCard, { props: { networkId: 'network-123' } });

		await waitFor(() =>
			expect(screen.getByText('Some data unavailable for this account.')).toBeInTheDocument()
		);
	});

	it('renders ErrorState with a working retry when every one of the three sources fails', async () => {
		server.use(
			http.get('/api/networks/:networkId/permissions', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			),
			http.get('/api/networks/:networkId/members', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			),
			http.get('/api/networks/:networkId/invites', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		render(MembersCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument(), { timeout: 5000 });

		server.use(
			http.get('/api/networks/:networkId/permissions', () =>
				HttpResponse.json({ permissions: {}, role: 'recovered', partial: false })
			),
			http.get('/api/networks/:networkId/members', () =>
				HttpResponse.json({ members: [], partial: false })
			),
			http.get('/api/networks/:networkId/invites', () =>
				HttpResponse.json({ invites: [], partial: false })
			)
		);
		await fireEvent.click(screen.getByRole('button', { name: /retry/i }));

		await waitFor(() => expect(screen.getByText('Recovered')).toBeInTheDocument());
	});

	it('renders role and permissions with a muted note instead of erroring when only one source fails (bug-fix follow-up)', async () => {
		server.use(
			http.get('/api/networks/:networkId/invites', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		render(MembersCard, { props: { networkId: 'network-123' } });

		// The invites source 5xxs, so the API client's GET retry/backoff (2
		// retries, exponential) runs to exhaustion before Promise.allSettled
		// resolves - same real-time cost as the "every source fails" retry
		// test above, hence the same extended timeout.
		await waitFor(
			() => expect(screen.getByText('Some data unavailable for this account.')).toBeInTheDocument(),
			{ timeout: 5000 }
		);
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
		expect(screen.getAllByText('Owner').length).toBeGreaterThan(0);
		expect(screen.getByText('Manage devices')).toBeInTheDocument();
	});

	it('hides every invite/admin write control when the experimental-writes gate is off', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');

		render(MembersCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Pending')).toBeInTheDocument());

		expect(screen.queryByRole('button', { name: 'Send invite' })).not.toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: 'Cancel pending admin invites' })
		).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /^Actions for/ })).not.toBeInTheDocument();
		expect(screen.getAllByRole('note').length).toBeGreaterThan(0);
	});

	it('gate-on: cancelling an invite goes through ConfirmDialog naming "not verified end-to-end"', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(MembersCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Pending')).toBeInTheDocument());

		let deleteCalls = 0;
		server.use(
			http.delete('/api/networks/:networkId/invites/:inviteId', () => {
				deleteCalls++;
				return HttpResponse.json({ success: true });
			})
		);

		await openInviteMenuItem(/Cancel invite/);

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.details).toContain(
			'This action is not verified end-to-end against the eero cloud.'
		);
		expect(deleteCalls).toBe(0);
	});

	it('a successful invite cancel confirmation re-lists the (now empty) invites', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(MembersCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Pending')).toBeInTheDocument());

		server.use(
			http.delete('/api/networks/:networkId/invites/:inviteId', () =>
				HttpResponse.json({ success: true })
			),
			http.get('/api/networks/:networkId/invites', () =>
				HttpResponse.json({ invites: [], partial: false })
			)
		);

		await openInviteMenuItem(/Cancel invite/);
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(screen.queryByText('Pending')).not.toBeInTheDocument());
	});

	it('offers "Cancel pending admin invites" only while there are invites', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(MembersCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Pending')).toBeInTheDocument());
		expect(
			screen.getByRole('button', { name: 'Cancel pending admin invites' })
		).toBeInTheDocument();

		membersStore.clear();
		server.use(
			http.get('/api/networks/:networkId/invites', () =>
				HttpResponse.json({ invites: [], partial: false })
			)
		);
		await membersStore.fetch('network-123');

		await waitFor(() => expect(screen.getByText('No pending invites')).toBeInTheDocument());
		expect(screen.getByRole('button', { name: 'Send invite' })).toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: 'Cancel pending admin invites' })
		).not.toBeInTheDocument();
	});

	it('surfaces a failed invite cancel as an error toast, leaving the stale row in place', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(MembersCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Pending')).toBeInTheDocument());

		server.use(
			http.delete('/api/networks/:networkId/invites/:inviteId', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		await openInviteMenuItem(/Cancel invite/);
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'error')).toBe(true));
		expect(screen.getByText('Pending')).toBeInTheDocument();
	});

	it('splits members and pending invites into standard cards, with no eyebrow sub-headings', async () => {
		render(MembersCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Alice')).toBeInTheDocument());
		expect(screen.getByRole('heading', { name: 'Members' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Pending invites' })).toBeInTheDocument();
		expect(document.querySelector('.t-eyebrow')).toBeNull();
	});

	it('hides member columns that are empty for every member', async () => {
		server.use(
			http.get('/api/networks/:networkId/members', () =>
				HttpResponse.json({
					members: [
						{ name: 'Alice', role: null, status: 'none' },
						{ name: 'Bob', role: 'unknown', status: null }
					],
					partial: false
				})
			)
		);

		render(MembersCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Bob')).toBeInTheDocument());
		const members = screen.getByRole('table', { name: 'Network members' });
		expect(within(members).queryByRole('columnheader', { name: /Role/ })).not.toBeInTheDocument();
		expect(within(members).queryByRole('columnheader', { name: /Status/ })).not.toBeInTheDocument();
	});

	it('renames an invite from its row menu through a dialog and the not-verified confirm', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(MembersCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Pending')).toBeInTheDocument());

		await openInviteMenuItem(/Rename/);
		await fireEvent.input(await screen.findByLabelText('Nickname'), {
			target: { value: 'Guest room' }
		});
		await fireEvent.submit(screen.getByLabelText('Nickname').closest('form')!);

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.message).toContain('Guest room');
		expect(dialog!.details).toContain(
			'This action is not verified end-to-end against the eero cloud.'
		);
	});
});
