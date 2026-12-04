/**
 * Tests for DnsSettingsCard.
 *
 * DNS caching merged into this card (consistency pass, 2026-10-07) - the former sibling
 * DnsCachingCard is gone, along with its own Save button. One Save now covers both halves of
 * the form; still only one PUT per submit.
 *
 * Coverage:
 * - A clean form shows no footer (no Discard, no Save, no "No changes" hint); once dirty the
 *   footer shows Discard changes and Save, with the one "Restarts network" tag beside Save
 *   (none on the card header or the caching row). Save is enabled when servers are
 *   dirty + valid, and disabled again when dirty but invalid.
 * - Save is enabled by a caching-only change, even while an in-progress, not-yet-valid
 *   servers edit sits in the form.
 * - Saving requires going through `uiStore.confirm()` - no PUT fires until the confirmation
 *   is actually acknowledged.
 * - A caching-only change sends `{caching}` alone, with no `ipv4`/`ipv6` keys.
 * - A servers-only change sends `{ipv4, ipv6}`, with no `caching` key.
 * - When both changed, Save is disabled with its reason (never two settings writes in one
 *   Save), and "Discard changes" resets the form.
 * - The review dialog receives one current -> new row per changed value.
 * - `changed: false` renders an informational message, not a success toast.
 * - A 422 response renders inline instead of only as a toast.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import DnsSettingsCard from './DnsSettingsCard.svelte';
import { dnsStore, uiStore, confirmDialog } from '$stores';
import { server } from '../../../../tests/mocks/server';
import type { DnsSettings } from '$api/types';

const automaticSettings = {
	ipv4: { mode: 'automatic' as const, servers: [] },
	ipv6: { mode: 'automatic' as const, servers: [] },
	caching: true,
	parent_ips: ['203.0.113.1'],
	providers: []
};

async function renderLoaded(settings: DnsSettings = automaticSettings) {
	server.use(http.get('/api/networks/:networkId/dns', () => HttpResponse.json(settings)));
	const utils = render(DnsSettingsCard, { props: { networkId: 'network-123' } });
	await waitFor(() => expect(screen.getByText('ISP DNS (default)')).toBeInTheDocument());
	return utils;
}

describe('DnsSettingsCard', () => {
	beforeEach(() => {
		dnsStore.clear();
		uiStore.closeConfirm();
	});

	it("shows the ISP's resolvers in automatic mode", async () => {
		await renderLoaded();

		const row = screen.getByText('ISP upstream DNS').closest('div')!;
		expect(row.textContent).toContain('203.0.113.1');
	});

	it('keeps the ISP upstream DNS hidden after switching to ISP DNS until the network restarts', async () => {
		await renderLoaded({
			...automaticSettings,
			ipv4: { mode: 'custom', servers: ['1.1.1.1', '1.0.0.1'] },
			parent_ips: ['1.1.1.1', '1.0.0.1']
		});
		server.use(
			http.put('/api/networks/:networkId/dns', () =>
				HttpResponse.json({
					success: true,
					changed: true,
					dns: { ...automaticSettings, parent_ips: ['1.1.1.1', '1.0.0.1'] }
				})
			)
		);

		await fireEvent.click(screen.getByLabelText('ISP DNS (default)'));
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
		await get(confirmDialog)!.onConfirm();

		await waitFor(() =>
			expect(screen.getByText('Applying — your network will restart shortly.')).toBeInTheDocument()
		);
		expect(screen.queryByText('ISP upstream DNS')).not.toBeInTheDocument();

		// The read after the restart fails (mesh still offline): the save's stale resolvers stay hidden.
		server.use(http.get('/api/networks/:networkId/dns', () => HttpResponse.error()));
		await fireEvent.click(screen.getByRole('button', { name: 'Refresh status' }));
		await waitFor(() => expect(screen.getByText('ISP DNS (default)')).toBeInTheDocument());
		expect(screen.queryByText('ISP upstream DNS')).not.toBeInTheDocument();

		// Once a read succeeds, the ISP's resolvers show.
		server.use(
			http.get('/api/networks/:networkId/dns', () => HttpResponse.json(automaticSettings))
		);
		await dnsStore.fetchDns('network-123');
		await waitFor(() => expect(screen.getByText('ISP upstream DNS')).toBeInTheDocument());
		expect(screen.getByText('203.0.113.1')).toBeInTheDocument();
	});

	it('hides the ISP upstream DNS while custom DNS is on', async () => {
		// eero echoes the custom servers in dns.parent.ips while custom DNS is on.
		await renderLoaded({
			...automaticSettings,
			ipv4: { mode: 'custom', servers: ['1.1.1.1', '1.0.0.1'] },
			parent_ips: ['1.1.1.1', '1.0.0.1']
		});

		expect(screen.queryByText('ISP upstream DNS')).not.toBeInTheDocument();
	});

	it('shows no footer while the form is clean', async () => {
		await renderLoaded();

		expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Discard changes' })).not.toBeInTheDocument();
		expect(screen.queryByText('No changes')).not.toBeInTheDocument();
		expect(screen.queryByText('Restarts network')).not.toBeInTheDocument();
	});

	it('tags only Save "Restarts network" once the form is dirty', async () => {
		const { container } = await renderLoaded();

		await fireEvent.click(screen.getByLabelText('DNS caching'));

		const save = screen.getByRole('button', { name: 'Save' });
		expect(screen.getAllByText('Restarts network')).toHaveLength(1);
		expect(save.parentElement!.textContent).toContain('Restarts network');
		expect(container.querySelector('.card-header .tag-safety')).toBeNull();
		const cachingRow = screen.getByLabelText('DNS caching').closest('.setting-row')!;
		expect(cachingRow.querySelector('.tag-safety')).toBeNull();
		expect(screen.getByRole('button', { name: 'Discard changes' })).toBeEnabled();
	});

	it('enables Save once the servers form is dirty and valid, and disables it again when invalid', async () => {
		await renderLoaded();

		await fireEvent.click(screen.getByLabelText('Custom DNS'));
		const ipv4Primary = screen.getByLabelText('IPv4 primary') as HTMLInputElement;
		await fireEvent.input(ipv4Primary, { target: { value: '1.1.1.1' } });

		const saveButton = screen.getByRole('button', { name: 'Save' });
		await waitFor(() => expect(saveButton).not.toBeDisabled());

		await fireEvent.input(ipv4Primary, { target: { value: 'not-an-ip' } });
		await waitFor(() => expect(saveButton).toBeDisabled());
	});

	it('enables Save from a caching-only change, even with an in-progress invalid servers edit', async () => {
		await renderLoaded();

		// Start an in-progress, invalid servers edit - this alone must not enable Save, and
		// must not block the caching-only save below either.
		await fireEvent.click(screen.getByLabelText('Custom DNS'));
		await fireEvent.input(screen.getByLabelText('IPv4 primary'), {
			target: { value: 'not-an-ip' }
		});
		const saveButton = screen.getByRole('button', { name: 'Save' });
		expect(saveButton).toBeDisabled();

		await fireEvent.click(screen.getByLabelText('DNS caching'));
		await waitFor(() => expect(saveButton).not.toBeDisabled());
	});

	it('does not fire a PUT request until the confirmation is acknowledged', async () => {
		await renderLoaded();

		let putCalls = 0;
		server.use(
			http.put('/api/networks/:networkId/dns', () => {
				putCalls++;
				return HttpResponse.json({ success: true, changed: true, dns: automaticSettings });
			})
		);

		await fireEvent.click(screen.getByLabelText('Custom DNS'));
		await fireEvent.input(screen.getByLabelText('IPv4 primary'), {
			target: { value: '1.1.1.1' }
		});

		const saveButton = screen.getByRole('button', { name: 'Save' });
		await waitFor(() => expect(saveButton).not.toBeDisabled());
		await fireEvent.click(saveButton);

		// Confirmation is pending; cancelling must not have issued a request.
		expect(get(confirmDialog)).not.toBeNull();
		expect(putCalls).toBe(0);

		uiStore.closeConfirm();
		expect(putCalls).toBe(0);
	});

	it('sends caching alone, with no ipv4/ipv6 keys, on a caching-only change', async () => {
		await renderLoaded();

		let requestBody: unknown = null;
		server.use(
			http.put('/api/networks/:networkId/dns', async ({ request }) => {
				requestBody = await request.json();
				return HttpResponse.json({
					success: true,
					changed: true,
					dns: { ...automaticSettings, caching: false }
				});
			})
		);

		await fireEvent.click(screen.getByLabelText('DNS caching'));

		const saveButton = screen.getByRole('button', { name: 'Save' });
		await waitFor(() => expect(saveButton).not.toBeDisabled());
		await fireEvent.click(saveButton);

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		await dialog!.onConfirm();

		expect(requestBody).toEqual({ caching: false });
	});

	it('sends servers alone, with no caching key, on a servers-only change', async () => {
		await renderLoaded();

		let requestBody: unknown = null;
		server.use(
			http.put('/api/networks/:networkId/dns', async ({ request }) => {
				requestBody = await request.json();
				return HttpResponse.json({
					success: true,
					changed: true,
					dns: { ...automaticSettings, ipv4: { mode: 'custom' as const, servers: ['1.1.1.1'] } }
				});
			})
		);

		await fireEvent.click(screen.getByLabelText('Custom DNS'));
		await fireEvent.input(screen.getByLabelText('IPv4 primary'), {
			target: { value: '1.1.1.1' }
		});

		const saveButton = screen.getByRole('button', { name: 'Save' });
		await waitFor(() => expect(saveButton).not.toBeDisabled());
		await fireEvent.click(saveButton);

		const dialog = get(confirmDialog);
		expect(dialog?.details?.some((d) => /two separate/i.test(d))).toBe(false);
		await dialog!.onConfirm();

		expect(requestBody).not.toHaveProperty('caching');
		expect(requestBody).toEqual({
			ipv4: { mode: 'custom', servers: ['1.1.1.1'] },
			ipv6: { mode: 'custom', servers: [] }
		});
	});

	it('disables Save with a reason when both servers and caching changed, and sends nothing', async () => {
		await renderLoaded();

		let putCalls = 0;
		server.use(
			http.put('/api/networks/:networkId/dns', () => {
				putCalls++;
				return HttpResponse.json({ success: true, changed: true, dns: automaticSettings });
			})
		);

		await fireEvent.click(screen.getByLabelText('Custom DNS'));
		await fireEvent.input(screen.getByLabelText('IPv4 primary'), {
			target: { value: '1.1.1.1' }
		});
		await fireEvent.click(screen.getByLabelText('DNS caching'));

		const saveButton = screen.getByRole('button', { name: 'Save' });
		await waitFor(() => expect(saveButton).toBeDisabled());
		expect(
			screen.getByText('Servers and caching changed: save them one at a time')
		).toBeInTheDocument();
		await fireEvent.click(saveButton);
		expect(get(confirmDialog)).toBeNull();
		expect(putCalls).toBe(0);

		await fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
		expect((screen.getByLabelText('DNS caching') as HTMLInputElement).checked).toBe(true);
		expect(screen.queryByLabelText('IPv4 primary')).not.toBeInTheDocument();
	});

	it('passes current -> new rows and the restart consequence to the review dialog', async () => {
		await renderLoaded();

		await fireEvent.click(screen.getByLabelText('Custom DNS'));
		await fireEvent.input(screen.getByLabelText('IPv4 primary'), {
			target: { value: '9.9.9.9' }
		});
		const saveButton = screen.getByRole('button', { name: 'Save' });
		await waitFor(() => expect(saveButton).not.toBeDisabled());
		await fireEvent.click(saveButton);

		const dialog = get(confirmDialog);
		expect(dialog?.changes).toEqual([
			{ label: 'DNS mode', current: 'ISP DNS (default)', next: 'Custom DNS' },
			{ label: 'IPv4 servers', current: 'From your provider', next: '9.9.9.9' },
			{ label: 'IPv6 servers', current: 'From your provider', next: '' }
		]);
		expect(dialog?.details?.some((d) => /for a short time/.test(d))).toBe(true);
	});

	it('reviews a caching-only change as one On -> Off row', async () => {
		await renderLoaded();

		await fireEvent.click(screen.getByLabelText('DNS caching'));
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(get(confirmDialog)?.changes).toEqual([
			{ label: 'DNS caching', current: 'On', next: 'Off' }
		]);
	});

	it('fires the PUT only after the confirmation is accepted', async () => {
		await renderLoaded();

		let putCalls = 0;
		server.use(
			http.put('/api/networks/:networkId/dns', () => {
				putCalls++;
				return HttpResponse.json({
					success: true,
					changed: true,
					dns: {
						...automaticSettings,
						ipv4: { mode: 'custom' as const, servers: ['1.1.1.1'] }
					}
				});
			})
		);

		await fireEvent.click(screen.getByLabelText('Custom DNS'));
		await fireEvent.input(screen.getByLabelText('IPv4 primary'), {
			target: { value: '1.1.1.1' }
		});

		const saveButton = screen.getByRole('button', { name: 'Save' });
		await waitFor(() => expect(saveButton).not.toBeDisabled());
		await fireEvent.click(saveButton);

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog?.details?.length).toBeGreaterThanOrEqual(2);

		await dialog!.onConfirm();

		expect(putCalls).toBe(1);
		await waitFor(() =>
			expect(screen.getByText(/applying — your network will restart shortly/i)).toBeInTheDocument()
		);
	});

	it('shows an informational message, not a success toast, when nothing changed', async () => {
		await renderLoaded();

		server.use(
			http.put('/api/networks/:networkId/dns', () =>
				HttpResponse.json({ success: true, changed: false, dns: automaticSettings })
			)
		);

		await fireEvent.click(screen.getByLabelText('Custom DNS'));
		await fireEvent.input(screen.getByLabelText('IPv4 primary'), {
			target: { value: '1.1.1.1' }
		});

		const saveButton = screen.getByRole('button', { name: 'Save' });
		await waitFor(() => expect(saveButton).not.toBeDisabled());
		await fireEvent.click(saveButton);

		const dialog = get(confirmDialog);
		const infoSpy = vi.spyOn(uiStore, 'info');
		const successSpy = vi.spyOn(uiStore, 'success');

		await dialog!.onConfirm();

		expect(infoSpy).toHaveBeenCalledWith(expect.stringMatching(/no changes to apply/i));
		expect(successSpy).not.toHaveBeenCalled();

		infoSpy.mockRestore();
		successSpy.mockRestore();
	});

	it('renders a 422 validation error inline', async () => {
		await renderLoaded();

		server.use(
			http.put('/api/networks/:networkId/dns', () =>
				HttpResponse.json(
					{ detail: { field: 'ipv4', message: 'At most 2 ipv4 DNS servers are supported' } },
					{ status: 422 }
				)
			)
		);

		await fireEvent.click(screen.getByLabelText('Custom DNS'));
		await fireEvent.input(screen.getByLabelText('IPv4 primary'), {
			target: { value: '1.1.1.1' }
		});

		const saveButton = screen.getByRole('button', { name: 'Save' });
		await waitFor(() => expect(saveButton).not.toBeDisabled());
		await fireEvent.click(saveButton);

		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() =>
			expect(screen.getByText('At most 2 ipv4 DNS servers are supported')).toBeInTheDocument()
		);
	});
});
