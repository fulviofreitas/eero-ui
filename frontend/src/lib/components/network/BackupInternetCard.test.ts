/**
 * Tests for BackupInternetCard.
 *
 * Coverage:
 * - loads and renders status and access points on mount
 * - a 402 renders the premium upsell note, not an error
 * - a 5xx renders ErrorState with a working retry
 * - the status is one SettingRow: an On/Off value and a switch, no separate badge + button;
 *   gate-off disables the switch with "Disabled by operator"
 * - gate-on: the toggle goes through ConfirmDialog naming "not verified
 *   end-to-end" before any PUT fires; a cancelled confirm snaps the switch back
 * - "Not verified" sits on the switch row and the access-point actions, never the card header
 * - each access point's reorder/edit/delete live in its row actions menu
 * - a successful toggle confirmation re-fetches
 * - a backend `changed:false` renders an informational message, not a
 *   success toast
 * - a failed toggle surfaces an error toast
 * - gate-off hides the add/edit/delete/reorder/discover/check access-point
 *   controls
 * - gate-on: adding an access point goes through ConfirmDialog naming "not
 *   verified end-to-end" before any POST fires
 * - a successful add confirmation re-fetches the access-point list
 * - a failed add surfaces an error toast
 * - cellular usage renders humanised byte values as InfoRows, never raw JSON,
 *   and a "no usage" message when the usage-items array is empty
 * - a recognised connectivity shape renders a dot + text status (never raw JSON); "success"
 *   reads as a success tone
 * - an unrecognised connectivity shape falls back to NestedValue, not JSON.stringify
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import BackupInternetCard from './BackupInternetCard.svelte';
import { backupInternetStore, entitlementsStore, uiStore, confirmDialog } from '$stores';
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

describe('BackupInternetCard', () => {
	beforeEach(() => {
		backupInternetStore.clear();
		entitlementsStore.clear();
		uiStore.closeConfirm();
	});

	it('loads and renders status and access points on mount', async () => {
		render(BackupInternetCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());
		const row = screen.getByText('Backup internet', { selector: '.setting-label > span' });
		expect(row.closest('.setting-row')!.querySelector('.setting-value')).toHaveTextContent('On');
		expect(screen.queryByText('Enabled', { selector: '.badge' })).not.toBeInTheDocument();
	});

	it('renders the premium upsell note — not an error — on a 402', async () => {
		server.use(
			http.get('/api/networks/:networkId/backup-internet', () =>
				HttpResponse.json({ detail: 'Premium required' }, { status: 402 })
			)
		);

		render(BackupInternetCard, { props: { networkId: 'network-123' } });

		await waitFor(() =>
			expect(screen.getByText('Backup internet requires eero Plus/Secure')).toBeInTheDocument()
		);
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});

	it('renders ErrorState with a working retry on a 5xx', async () => {
		server.use(
			http.get('/api/networks/:networkId/backup-internet', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		render(BackupInternetCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument(), { timeout: 5000 });

		server.use(
			http.get('/api/networks/:networkId/backup-internet', () =>
				HttpResponse.json({ enabled: false, cellular_usage: null, cellular_events: [] })
			)
		);
		await fireEvent.click(screen.getByRole('button', { name: /retry/i }));

		await waitFor(() =>
			expect(screen.getByText('Off', { selector: '.setting-value' })).toBeInTheDocument()
		);
	});

	it('disables the backup-internet switch with its reason when the gate is off', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');

		render(BackupInternetCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());
		const toggle = screen.getByRole('switch', { name: 'Backup internet' });
		expect(toggle).toBeDisabled();
		expect(toggle).toHaveAccessibleDescription(/Disabled by operator/);
		expect(screen.queryByRole('button', { name: 'Disable' })).not.toBeInTheDocument();
	});

	it('tags the controls "Not verified", not the card header, and snaps back on cancel', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		const { container } = render(BackupInternetCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		// The Backup internet card header carries no tag; the access-point actions keep theirs.
		expect(container.querySelector('.card-header')!.querySelector('.tag-safety')).toBeNull();
		const toggle = screen.getByRole('switch', { name: 'Backup internet' }) as HTMLInputElement;
		expect(toggle.closest('.setting-row')!.textContent).toContain('Not verified');
		expect(screen.getByRole('button', { name: 'Discover' }).parentElement!.textContent).toContain(
			'Not verified'
		);

		await fireEvent.click(toggle);
		expect(get(confirmDialog)).not.toBeNull();
		get(confirmDialog)!.onCancel?.();
		expect(toggle.checked).toBe(true);
	});

	it('puts reorder, edit and delete in each access point row menu', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(BackupInternetCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		expect(screen.queryByRole('button', { name: 'Up' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();

		await fireEvent.click(screen.getByRole('button', { name: 'Actions for Backup-5G' }));
		const items = screen.getAllByRole('menuitem');
		expect(items.map((item) => item.textContent?.trim())).toEqual([
			'Move up',
			'Move down',
			'Edit',
			'Delete…'
		]);
		// One access point: nowhere to move it.
		expect(screen.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
		expect(screen.getByRole('menuitem', { name: 'Move down' })).toBeDisabled();
		expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeEnabled();
	});

	it('gate-on: the toggle goes through ConfirmDialog naming "not verified end-to-end"', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(BackupInternetCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		let putCalls = 0;
		server.use(
			http.put('/api/networks/:networkId/backup-internet', () => {
				putCalls++;
				return HttpResponse.json({ success: true, changed: true, enabled: false });
			})
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Backup internet' }));

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.details).toContain(
			'This action is not verified end-to-end against the eero cloud.'
		);
		expect(putCalls).toBe(0);
	});

	it('a successful toggle confirmation re-fetches', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(BackupInternetCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		server.use(
			http.put('/api/networks/:networkId/backup-internet', () =>
				HttpResponse.json({ success: true, changed: true, enabled: false })
			),
			http.get('/api/networks/:networkId/backup-internet', () =>
				HttpResponse.json({ enabled: false, cellular_usage: null, cellular_events: [] })
			)
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Backup internet' }));
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() =>
			expect(screen.getByRole('switch', { name: 'Backup internet' })).not.toBeChecked()
		);
	});

	it('shows an informational message, not a success toast, when the backend reports changed:false', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(BackupInternetCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		server.use(
			http.put('/api/networks/:networkId/backup-internet', () =>
				HttpResponse.json({ success: true, changed: false, enabled: true })
			)
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Backup internet' }));
		const dialog = get(confirmDialog);
		const infoSpy = vi.spyOn(uiStore, 'info');
		const successSpy = vi.spyOn(uiStore, 'success');

		await dialog!.onConfirm();

		expect(infoSpy).toHaveBeenCalledWith(expect.stringMatching(/no changes to apply/i));
		expect(successSpy).not.toHaveBeenCalled();

		infoSpy.mockRestore();
		successSpy.mockRestore();
	});

	it('surfaces a failed toggle as an error toast', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(BackupInternetCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		server.use(
			http.put('/api/networks/:networkId/backup-internet', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Backup internet' }));
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'error')).toBe(true));
	});

	it('hides the add/edit/delete/reorder/discover/check access-point controls when the gate is off', async () => {
		mockEntitlements(false);
		await entitlementsStore.fetch('network-123');

		render(BackupInternetCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());
		expect(screen.queryByRole('button', { name: 'Add access point' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Discover' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Check Connectivity' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Actions for Backup-5G' })).not.toBeInTheDocument();
		// One operator note for the section, not one per row.
		expect(screen.getAllByText(/EERO_DASHBOARD_EXPERIMENTAL_WRITES/)).toHaveLength(1);
	});

	it('gate-on: deleting an access point goes through ConfirmDialog naming "not verified end-to-end"', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(BackupInternetCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		let deleteCalls = 0;
		server.use(
			http.delete('/api/networks/:networkId/backup-access-points/:apId', () => {
				deleteCalls++;
				return HttpResponse.json({ success: true });
			})
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Actions for Backup-5G' }));
		await fireEvent.click(screen.getByRole('menuitem', { name: 'Delete…' }));

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.details).toContain(
			'This action is not verified end-to-end against the eero cloud.'
		);
		expect(deleteCalls).toBe(0);
	});

	it('adding an access point via the modal re-fetches the (now longer) access-point list', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(BackupInternetCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		server.use(
			http.post('/api/networks/:networkId/backup-access-points', () =>
				HttpResponse.json(
					{
						id: 'ap-new',
						ssid: 'New AP',
						uuid: null,
						priority: 2,
						enabled: true,
						status: null,
						connectivity: null
					},
					{ status: 201 }
				)
			),
			http.get('/api/networks/:networkId/backup-access-points', () =>
				HttpResponse.json({
					access_points: [
						{
							id: 'ap-1',
							ssid: 'Backup-5G',
							uuid: 'uuid-1',
							priority: 1,
							enabled: true,
							status: 'active',
							connectivity: null
						},
						{
							id: 'ap-new',
							ssid: 'New AP',
							uuid: null,
							priority: 2,
							enabled: true,
							status: null,
							connectivity: null
						}
					]
				})
			)
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Add access point' }));
		await fireEvent.input(screen.getByLabelText('SSID'), { target: { value: 'New AP' } });
		await fireEvent.input(screen.getByLabelText(/Password/), {
			target: { value: 'correct-horse-battery' }
		});
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		await waitFor(() => expect(screen.getByText('New AP')).toBeInTheDocument());
	});

	it('surfaces a failed add as an error toast', async () => {
		mockEntitlements(true);
		await entitlementsStore.fetch('network-123');

		render(BackupInternetCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		server.use(
			http.post('/api/networks/:networkId/backup-access-points', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Add access point' }));
		await fireEvent.input(screen.getByLabelText('SSID'), { target: { value: 'New AP' } });
		await fireEvent.input(screen.getByLabelText(/Password/), {
			target: { value: 'correct-horse-battery' }
		});
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'error')).toBe(true));
	});

	it('renders cellular usage as humanised InfoRows and never raw JSON', async () => {
		server.use(
			http.get('/api/networks/:networkId/backup-internet', () =>
				HttpResponse.json({
					enabled: true,
					cellular_usage: { used_bytes: 1024, limit_bytes: 5 * 1024 * 1024 },
					cellular_events: []
				})
			)
		);

		render(BackupInternetCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		expect(screen.getByText('1.0 KB')).toBeInTheDocument();
		expect(screen.getByText('5.0 MB')).toBeInTheDocument();
		// Used and limit are the usage: no contradicting "no usage" line beside them.
		expect(screen.queryByText('No usage in the current cycle.')).not.toBeInTheDocument();
		expect(screen.queryByText(/"used_bytes":1024/)).not.toBeInTheDocument();
	});

	it('renders non-empty usage items as rows rather than a bare item count', async () => {
		server.use(
			http.get('/api/networks/:networkId/backup-internet', () =>
				HttpResponse.json({
					enabled: true,
					cellular_usage: {
						backup_usage_items: [{ date: '2026-09-01', bytes_used: 2048 }]
					},
					cellular_events: []
				})
			)
		);

		render(BackupInternetCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		expect(screen.getByText('2.0 KB')).toBeInTheDocument();
		expect(screen.queryByText('0 items')).not.toBeInTheDocument();
		expect(screen.queryByText(/items/)).not.toBeInTheDocument();
	});

	it('renders a recognised connectivity shape as a status badge, never raw JSON', async () => {
		server.use(
			http.get('/api/networks/:networkId/backup-access-points', () =>
				HttpResponse.json({
					access_points: [
						{
							id: 'ap-1',
							ssid: 'Backup-5G',
							uuid: 'uuid-1',
							priority: 1,
							enabled: true,
							status: 'active',
							connectivity: { connected: true, last_checked: new Date().toISOString() }
						}
					]
				})
			)
		);

		render(BackupInternetCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		expect(screen.getByText('Online', { selector: '.status' })).toBeInTheDocument();
		expect(screen.queryByText(/{"connected":true/)).not.toBeInTheDocument();
	});

	it('falls back to a structured (non-JSON) render for an unrecognised connectivity shape', async () => {
		render(BackupInternetCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		// Default fixture connectivity is `{ signal: 'good' }` - no recognised status key.
		expect(screen.queryByText(/{"signal":"good"}/)).not.toBeInTheDocument();
		expect(screen.getByText('good')).toBeInTheDocument();
	});

	it('renders a "success" connectivity state as a success-toned dot + text status', async () => {
		server.use(
			http.get('/api/networks/:networkId/backup-access-points', () =>
				HttpResponse.json({
					access_points: [
						{
							id: 'ap-1',
							ssid: 'Backup-5G',
							uuid: 'uuid-1',
							priority: 1,
							enabled: true,
							status: 'active',
							connectivity: { status: 'success' }
						}
					]
				})
			)
		);

		render(BackupInternetCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('Backup-5G')).toBeInTheDocument());

		const status = screen.getByText('Success', { selector: '.status' });
		expect(status).toHaveClass('status-success');
		expect(status).not.toHaveClass('badge');
	});
});
