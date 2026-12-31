import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import EeroActionsCard from './EeroActionsCard.svelte';
import { entitlementsStore, uiStore, confirmDialog } from '$stores';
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

describe('EeroActionsCard (Danger zone)', () => {
	beforeEach(() => {
		entitlementsStore.clear();
		uiStore.closeConfirm();
	});

	it('renders as the Danger zone card with Reboot and the node action', () => {
		render(EeroActionsCard, {
			props: { eeroId: 'eero-1', loading: false, onReboot: () => {} }
		});
		const zone = screen.getByRole('region', { name: 'Danger zone' });
		expect(zone).toHaveClass('card-danger');
		expect(screen.getByRole('button', { name: /Reboot/ })).toBeInTheDocument();
		expect(screen.getByLabelText('Node Action')).toBeInTheDocument();
	});

	it('tags the node action "Restarts network" only (never also "Not verified")', () => {
		render(EeroActionsCard, {
			props: { eeroId: 'eero-1', loading: false, onReboot: () => {} }
		});
		expect(screen.getAllByText('Restarts network')).toHaveLength(1);
		expect(screen.queryByText('Not verified')).toBeNull();
	});

	it('calls onReboot (the page confirms) and disables Reboot while an action is in flight', async () => {
		const onReboot = vi.fn();
		const { rerender } = render(EeroActionsCard, {
			props: { eeroId: 'eero-1', loading: false, onReboot }
		});
		await fireEvent.click(screen.getByRole('button', { name: /Reboot/ }));
		expect(onReboot).toHaveBeenCalledOnce();

		await rerender({ eeroId: 'eero-1', loading: true, onReboot });
		expect(screen.getByRole('button', { name: /Reboot/ })).toBeDisabled();
	});

	it('warns that the gateway takes the whole network down', () => {
		render(EeroActionsCard, {
			props: { eeroId: 'eero-1', isGateway: true, loading: false, onReboot: () => {} }
		});
		expect(screen.getByText('This is the gateway')).toBeInTheDocument();
	});

	describe('node action', () => {
		it('disables the node action with a visible reason when the gate is off', async () => {
			mockEntitlements(false);
			await entitlementsStore.fetch('network-123');

			render(EeroActionsCard, {
				props: {
					eeroId: 'eero-1',
					loading: false,
					onReboot: () => {}
				}
			});

			expect(screen.getByLabelText('Node Action')).toBeDisabled();
			expect(screen.getByRole('button', { name: 'Run' })).toBeDisabled();
			expect(screen.getByText(/Disabled by operator/)).toBeInTheDocument();
			await fireEvent.click(screen.getByRole('button', { name: 'Run' }));
			expect(get(confirmDialog)).toBeNull();
		});

		it('gate-on: running a node action goes through ConfirmDialog naming "not verified end-to-end"', async () => {
			mockEntitlements(true);
			await entitlementsStore.fetch('network-123');

			render(EeroActionsCard, {
				props: {
					eeroId: 'eero-1',
					loading: false,
					onReboot: () => {}
				}
			});

			let postCalls = 0;
			server.use(
				http.post('/api/eeros/:eeroId/node-action', () => {
					postCalls++;
					return HttpResponse.json({
						success: true,
						eero_id: 'eero-1',
						action: 'POWER_CYCLE_ALL_PORTS',
						reboots_node: false
					});
				})
			);

			await fireEvent.click(screen.getByRole('button', { name: 'Run' }));

			const dialog = get(confirmDialog);
			expect(dialog).not.toBeNull();
			expect(dialog!.details).toContain(
				'This action is not verified end-to-end against the eero cloud.'
			);
			expect(postCalls).toBe(0);
		});

		it('names the reboot consequence for POWER_CYCLE_ALL_PORTS_AND_REBOOT', async () => {
			mockEntitlements(true);
			await entitlementsStore.fetch('network-123');

			render(EeroActionsCard, {
				props: {
					eeroId: 'eero-1',
					loading: false,
					onReboot: () => {}
				}
			});

			await fireEvent.change(screen.getByLabelText('Node Action'), {
				target: { value: 'POWER_CYCLE_ALL_PORTS_AND_REBOOT' }
			});
			await fireEvent.click(screen.getByRole('button', { name: 'Run' }));

			const dialog = get(confirmDialog);
			expect(dialog!.details).toContain('This action reboots this node.');
			expect(dialog!.danger).toBe(true);
		});

		it('a successful run shows a success toast', async () => {
			mockEntitlements(true);
			await entitlementsStore.fetch('network-123');

			render(EeroActionsCard, {
				props: {
					eeroId: 'eero-1',
					loading: false,
					onReboot: () => {}
				}
			});

			server.use(
				http.post('/api/eeros/:eeroId/node-action', () =>
					HttpResponse.json({
						success: true,
						eero_id: 'eero-1',
						action: 'POWER_CYCLE_ALL_PORTS',
						reboots_node: false
					})
				)
			);

			await fireEvent.click(screen.getByRole('button', { name: 'Run' }));
			const dialog = get(confirmDialog);
			await dialog!.onConfirm();

			await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'success')).toBe(true));
		});

		it('surfaces a failed run as an error toast', async () => {
			mockEntitlements(true);
			await entitlementsStore.fetch('network-123');

			render(EeroActionsCard, {
				props: {
					eeroId: 'eero-1',
					loading: false,
					onReboot: () => {}
				}
			});

			server.use(
				http.post('/api/eeros/:eeroId/node-action', () =>
					HttpResponse.json({ detail: 'boom' }, { status: 500 })
				)
			);

			await fireEvent.click(screen.getByRole('button', { name: 'Run' }));
			const dialog = get(confirmDialog);
			await dialog!.onConfirm();

			await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'error')).toBe(true));
		});
	});
});
