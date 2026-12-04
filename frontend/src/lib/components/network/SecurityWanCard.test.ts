/**
 * Tests for SecurityWanCard (consistency pass, 2026-10-07).
 *
 * Coverage:
 * - loads and renders every family section with its `data-family` attribute
 * - `section` renders only that section's cards; settings-class rows carry SafetyTags
 * - a 5xx renders ErrorState with a working retry
 * - gate-off shows every gated row control disabled with "Disabled by operator" (SQM
 *   excepted), and the Thread buttons disabled with the same reason
 * - gate-on: the DDNS/Thread toggles go through ConfirmDialog naming "not
 *   verified end-to-end" before any PUT fires; a successful toggle re-fetches;
 *   `changed:false` renders an informational message, not a success toast;
 *   a failed toggle surfaces an error toast
 * - every setting renders exactly once (no duplicate read-only + control rows)
 * - WPA3 per-band select is pre-selected from lower-case API values; one
 *   field per PUT, 6 GHz stays read-only
 * - a cancelled confirm snaps a toggle back to the store's value
 * - DHCP & NAT tri-state initialises correctly from the API (Automatic,
 *   Manual IP, Bridge) and derives the IP address prefix
 * - an unmodified DHCP & NAT Save is disabled and issues no request; a
 *   modified manual range issues exactly one PUT /dhcp with mode manual
 * - subnets table drops id columns, shows flags as plain text in one Access column, and offers
 *   Edit/Delete in a row menu on non-main subnets (gate on)
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { http, HttpResponse } from 'msw';
import SecurityWanCard from './SecurityWanCard.svelte';
import type { NetworkDetail } from '$api/types';
import { securityWanStore, entitlementsStore, uiStore, confirmDialog } from '$stores';
import { resetSettingsLock } from '#lib/stores/settingsLock.js';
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

async function renderWithWrites(enabled: boolean) {
	mockEntitlements(enabled);
	await entitlementsStore.fetch('network-123');
	const result = render(SecurityWanCard, { props: { networkId: 'network-123' } });
	await waitFor(() => expect(screen.getByText('UPnP')).toBeInTheDocument());
	return result;
}

describe('SecurityWanCard', () => {
	beforeEach(() => {
		securityWanStore.clear();
		entitlementsStore.clear();
		uiStore.closeConfirm();
		resetSettingsLock();
	});

	it('loads and renders every family section with its data-family attribute', async () => {
		const { container } = render(SecurityWanCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByText('UPnP')).toBeInTheDocument());

		for (const family of [
			'wifi-security',
			'network',
			'power-thread',
			'updates',
			'subnets',
			'wan'
		]) {
			expect(container.querySelector(`[data-family="${family}"]`)).toBeInTheDocument();
		}
	});

	it('renders only the cards of the requested section', async () => {
		render(SecurityWanCard, { props: { networkId: 'network-123', section: 'wifi' } });

		await waitFor(() =>
			expect(screen.getByRole('heading', { name: 'Wi-Fi security' })).toBeInTheDocument()
		);
		expect(screen.queryByRole('heading', { name: 'Internet settings' })).toBeNull();
		expect(screen.queryByRole('heading', { name: 'DHCP & NAT' })).toBeNull();
		expect(screen.queryByRole('heading', { name: 'Firmware' })).toBeNull();
	});

	it.each([
		['wifi', ['Wi-Fi security']],
		['internet', ['Internet settings', 'Secondary WAN access']],
		['lan', ['DHCP & NAT', 'Subnets']],
		['system', ['Firmware', 'Power saving', 'Thread']]
	] as const)('section %s renders its cards', async (section, titles) => {
		render(SecurityWanCard, { props: { networkId: 'network-123', section } });
		for (const title of titles) {
			expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
		}
	});

	it('keeps DHCP & NAT (a LAN setting) out of Internet & WAN, which shows the WAN type as a setting', async () => {
		const network = { wan_type: 'DHCP', public_ip: '203.0.113.7' } as unknown as NetworkDetail;
		const { unmount } = render(SecurityWanCard, {
			props: { networkId: 'network-123', section: 'internet', network }
		});
		await screen.findByRole('heading', { name: 'Internet settings' });
		expect(screen.queryByRole('radio', { name: 'Bridge' })).toBeNull();
		expect(screen.queryByText('Connection mode')).toBeNull();
		const wanRow = screen.getByText('WAN type').closest('.setting-row')!;
		expect(wanRow.textContent).not.toContain('Read-only');
		const dhcp = screen.getByRole('button', { name: 'DHCP' });
		expect(dhcp).toHaveAttribute('aria-pressed', 'true');
		for (const name of ['DHCP', 'Static IP', 'PPPoE']) {
			expect(screen.getByRole('button', { name })).toBeDisabled();
		}
		expect(wanRow.textContent).toContain('eero-api has no write for the WAN type yet');
		expect(screen.getByText('203.0.113.7')).toBeInTheDocument();
		unmount();

		render(SecurityWanCard, { props: { networkId: 'network-123', section: 'lan' } });
		const card = (await screen.findByRole('heading', { name: 'DHCP & NAT' })).closest('.card')!;
		for (const name of ['Automatic', 'Manual IP', 'Bridge']) {
			expect(card.querySelector(`input[type="radio"][aria-label="${name}"]`)).not.toBeNull();
		}
	});

	it('tags each restarting control "Restarts network" only, and unverified-only controls "Not verified"', async () => {
		await renderWithWrites(true);
		for (const label of [
			'WPA3',
			'Band steering',
			'Fast transition',
			'Passpoint',
			'UPnP',
			'IPv6',
			'SQM',
			'NAT port randomisation'
		]) {
			const row = screen
				.getByText(label, { selector: '.setting-label > span' })
				.closest('.setting-row')!;
			expect(row.querySelectorAll('.tag-safety')).toHaveLength(1);
			expect(row.textContent).toContain('Restarts network');
			expect(row.textContent).not.toContain('Not verified');
		}
		for (const label of ['Hide 5 GHz', 'Dynamic DNS', 'Preferred update hour']) {
			const row = screen
				.getByText(label, { selector: '.setting-label > span' })
				.closest('.setting-row')!;
			expect(row.querySelectorAll('.tag-safety')).toHaveLength(1);
			expect(row.textContent).toContain('Not verified');
		}
		// Read-only rows carry no tag.
		const sixGhz = screen
			.getByText('WPA3 on 6 GHz', { selector: '.setting-label > span' })
			.closest('.setting-row')!;
		expect(sixGhz.querySelector('.tag-safety')).toBeNull();
	});

	it('never puts a safety tag on a card header', async () => {
		const { container } = await renderWithWrites(true);
		for (const title of [
			'Wi-Fi security',
			'Internet settings',
			'Secondary WAN access',
			'DHCP & NAT',
			'Subnets',
			'Firmware',
			'Power saving',
			'Thread'
		]) {
			const card = screen.getByRole('heading', { name: title }).closest('.card')!;
			expect(card.querySelector('.card-header .tag-safety')).toBeNull();
		}
		expect(container.textContent).not.toContain('Applying an update restarts every eero');
	});

	it('puts the "not verified" note in the confirm dialog of a restarting, unverified control', async () => {
		await renderWithWrites(true);
		await fireEvent.click(screen.getByRole('switch', { name: 'UPnP' }));
		const upnp = get(confirmDialog);
		expect(upnp!.details?.some((d) => /not verified end-to-end/i.test(d))).toBe(true);
		uiStore.closeConfirm();

		// SQM is verified upstream: its dialog names the restart only.
		await fireEvent.click(screen.getByRole('switch', { name: 'SQM' }));
		const sqm = get(confirmDialog);
		expect(sqm!.details?.some((d) => /restart/i.test(d))).toBe(true);
		expect(sqm!.details?.some((d) => /not verified/i.test(d))).toBe(false);
	});

	it('tags the Thread buttons "Not verified" beside them', async () => {
		await renderWithWrites(true);
		const thread = screen.getByRole('heading', { name: 'Thread' }).closest('.card')!;
		const button = screen.getByRole('button', { name: /enable thread|disable thread/i });
		expect(button.parentElement!.textContent).toContain('Not verified');
		expect(thread.querySelectorAll('.tag-safety')).toHaveLength(1);
	});

	it('renders ErrorState with a working retry on a 5xx', async () => {
		server.use(
			http.get('/api/networks/:networkId/security', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		render(SecurityWanCard, { props: { networkId: 'network-123' } });

		await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument(), { timeout: 5000 });

		server.use(
			http.get('/api/networks/:networkId/security', () =>
				HttpResponse.json({
					wpa3: false,
					band_steering: false,
					upnp: false,
					ipv6: null,
					wpa3_per_band: null,
					fast_transition: null,
					sqm: false,
					thread: null,
					updates: null
				})
			)
		);
		await fireEvent.click(screen.getByRole('button', { name: /retry/i }));

		await waitFor(() => expect(screen.getByText('UPnP')).toBeInTheDocument());
	});

	it('disables the DDNS switch with a reason when the experimental-writes gate is off', async () => {
		await renderWithWrites(false);
		const toggle = screen.getByRole('switch', { name: 'Dynamic DNS' });
		expect(toggle).toBeDisabled();
		expect(toggle.closest('.setting-row')!.textContent).toContain('Disabled by operator');
	});

	it('gate-on: the DDNS toggle goes through ConfirmDialog naming "not verified end-to-end"', async () => {
		await renderWithWrites(true);

		let putCalls = 0;
		server.use(
			http.put('/api/networks/:networkId/ddns', () => {
				putCalls++;
				return HttpResponse.json({ success: true, changed: true, ddns: { enabled: true } });
			})
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Dynamic DNS' }));

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.details).toContain(
			'This action is not verified end-to-end against the eero cloud.'
		);
		expect(putCalls).toBe(0);
	});

	it('a successful toggle confirmation re-fetches the security/WAN state', async () => {
		await renderWithWrites(true);

		server.use(
			http.put('/api/networks/:networkId/ddns', () =>
				HttpResponse.json({ success: true, changed: true, ddns: { enabled: true } })
			),
			http.get('/api/networks/:networkId/advanced', () =>
				HttpResponse.json({
					dhcp: { starting_address: '10.0.0.10', ending_address: '10.0.0.254', mode: 'automatic' },
					connection_mode: 'router',
					power_saving: false,
					ddns: { enabled: true }
				})
			)
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Dynamic DNS' }));
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(screen.getByRole('switch', { name: 'Dynamic DNS' })).toBeChecked());
	});

	it('shows an informational message, not a success toast, when the backend reports changed:false', async () => {
		await renderWithWrites(true);

		server.use(
			http.put('/api/networks/:networkId/ddns', () =>
				HttpResponse.json({ success: true, changed: false, ddns: { enabled: false } })
			)
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Dynamic DNS' }));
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
		await renderWithWrites(true);

		server.use(
			http.put('/api/networks/:networkId/ddns', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		await fireEvent.click(screen.getByRole('switch', { name: 'Dynamic DNS' }));
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'error')).toBe(true));
	});

	it('disables the Thread buttons with a reason when the gate is off', async () => {
		await renderWithWrites(false);
		expect(screen.getByRole('button', { name: /able thread/i })).toBeDisabled();
		const regenerate = screen.getByRole('button', { name: 'Regenerate credentials' });
		expect(regenerate).toBeDisabled();
		expect(regenerate).toHaveAttribute('aria-describedby', 'thread-reason');
		expect(document.getElementById('thread-reason')?.textContent).toBe('Disabled by operator');
	});

	it('gate-on: toggling Thread goes through ConfirmDialog naming "not verified end-to-end"', async () => {
		await renderWithWrites(true);

		let putCalls = 0;
		server.use(
			http.put('/api/networks/:networkId/thread', () => {
				putCalls++;
				return HttpResponse.json({ success: true, changed: true, thread: { enabled: false } });
			})
		);

		await fireEvent.click(screen.getByRole('button', { name: /disable thread/i }));

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.details).toContain(
			'This action is not verified end-to-end against the eero cloud.'
		);
		expect(putCalls).toBe(0);
	});

	it('a successful Thread toggle confirmation re-fetches the security/WAN state', async () => {
		await renderWithWrites(true);

		server.use(
			http.put('/api/networks/:networkId/thread', () =>
				HttpResponse.json({
					success: true,
					changed: true,
					thread: { enabled: false, name: 'thread-net', channel: 15, pan_id: '0x1234' }
				})
			),
			http.get('/api/networks/:networkId/security', () =>
				HttpResponse.json({
					wpa3: true,
					band_steering: true,
					upnp: false,
					ipv6: 'enabled',
					wpa3_per_band: null,
					fast_transition: null,
					sqm: false,
					thread: { enabled: false, name: 'thread-net', channel: 15, pan_id: '0x1234' },
					updates: null
				})
			)
		);

		await fireEvent.click(screen.getByRole('button', { name: /disable thread/i }));
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() =>
			expect(screen.getByRole('button', { name: /enable thread/i })).toBeInTheDocument()
		);
	});

	it('surfaces a failed Thread toggle as an error toast', async () => {
		await renderWithWrites(true);

		server.use(
			http.put('/api/networks/:networkId/thread', () =>
				HttpResponse.json({ detail: 'boom' }, { status: 500 })
			)
		);

		await fireEvent.click(screen.getByRole('button', { name: /disable thread/i }));
		const dialog = get(confirmDialog);
		await dialog!.onConfirm();

		await waitFor(() => expect(get(uiStore).toasts.some((t) => t.type === 'error')).toBe(true));
	});

	it('renders WPA3 per band as three labelled rows, 2.4/5 GHz editable and 6 GHz read-only', async () => {
		render(SecurityWanCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('UPnP')).toBeInTheDocument());

		expect(screen.getByText('WPA3 on 2.4 GHz')).toBeInTheDocument();
		expect(screen.getByText('WPA3 on 5 GHz')).toBeInTheDocument();
		expect(screen.getByText('WPA3 on 6 GHz')).toBeInTheDocument();

		const row24 = screen.getByText('WPA3 on 2.4 GHz').closest('.setting-row');
		const row6 = screen.getByText('WPA3 on 6 GHz').closest('.setting-row');
		expect(row24).not.toBeNull();
		expect(row6).not.toBeNull();
		expect(row24!.querySelector('select')).not.toBeNull();
		expect(row6!.querySelector('.setting-value')?.textContent?.trim()).toBe('WPA2 only');
		expect(row6!.querySelector('select')).toBeNull();
		expect(row6).toHaveClass('is-readonly');
	});

	it('renders fast transition as Off from {fast_transition: false}', async () => {
		server.use(
			http.get('/api/networks/:networkId/security', () =>
				HttpResponse.json({
					wpa3: true,
					band_steering: true,
					upnp: false,
					ipv6: null,
					wpa3_per_band: null,
					fast_transition: { fast_transition: false },
					sqm: false,
					thread: null,
					updates: null
				})
			)
		);

		render(SecurityWanCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('UPnP')).toBeInTheDocument());

		const row = screen.getByText('Fast transition').closest('.setting-row');
		expect(row).not.toBeNull();
		expect(row!.querySelector('.setting-value')?.textContent?.trim()).toBe('Off');
	});

	it('lists IPv6 custom name servers in a mono list, read-only', async () => {
		server.use(
			http.get('/api/networks/:networkId/security', () =>
				HttpResponse.json({
					wpa3: true,
					band_steering: true,
					upnp: false,
					ipv6: { name_servers: { mode: 'custom', custom: ['1.1.1.1', '8.8.8.8'] } },
					wpa3_per_band: null,
					fast_transition: null,
					sqm: false,
					thread: null,
					updates: null
				})
			)
		);

		render(SecurityWanCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('UPnP')).toBeInTheDocument());

		const row = screen.getByText('IPv6 name servers').closest('.setting-row');
		expect(row).not.toBeNull();
		expect(row).toHaveClass('is-readonly');
		expect(screen.getByText('1.1.1.1, 8.8.8.8')).toBeInTheDocument();
	});

	it('shows a release-notes link only when manifest_resource is an http(s) URL', async () => {
		server.use(
			http.get('/api/networks/:networkId/security', () =>
				HttpResponse.json({
					wpa3: true,
					band_steering: true,
					upnp: false,
					ipv6: null,
					wpa3_per_band: null,
					fast_transition: null,
					sqm: false,
					thread: null,
					updates: { has_update: false, manifest_resource: 'https://example.com/notes' }
				})
			)
		);

		render(SecurityWanCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('UPnP')).toBeInTheDocument());

		const link = screen.getByRole('link', { name: /view release notes/i });
		expect(link).toHaveAttribute('href', 'https://example.com/notes');
		expect(link).toHaveAttribute('rel', 'noopener noreferrer');
	});

	it('hides the release-notes link when manifest_resource is not an http(s) URL', async () => {
		server.use(
			http.get('/api/networks/:networkId/security', () =>
				HttpResponse.json({
					wpa3: true,
					band_steering: true,
					upnp: false,
					ipv6: null,
					wpa3_per_band: null,
					fast_transition: null,
					sqm: false,
					thread: null,
					updates: { has_update: false, manifest_resource: 's3://internal-bucket/notes' }
				})
			)
		);

		render(SecurityWanCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('UPnP')).toBeInTheDocument());

		expect(screen.queryByRole('link', { name: /view release notes/i })).not.toBeInTheDocument();
	});

	it('gives every gated row the visible reason "Disabled by operator" when the gate is off', async () => {
		await renderWithWrites(false);
		const reasons = screen.getAllByText('Disabled by operator', { selector: '.disabled-reason' });
		// WPA3, 2.4/5 GHz, band steering, FT, MLO, hide 5 GHz, Passpoint, proxied nodes, IPv6,
		// UPnP, NAT, DDNS, preferred update hour, the DHCP save, the Thread buttons.
		expect(reasons.length).toBeGreaterThanOrEqual(15);
	});

	it('renders no "Disabled by operator" note when the gate is on', async () => {
		await renderWithWrites(true);
		expect(screen.queryByText(/disabled by operator/i)).not.toBeInTheDocument();
	});

	it('drops id columns from the subnets table', async () => {
		server.use(
			http.get('/api/networks/:networkId/subnets', () =>
				HttpResponse.json({
					subnets: [
						{
							subnet_id: 'sub-1',
							network_id: 'network-123',
							name: 'guest',
							enabled: true,
							wan_access: true,
							lan_access: false,
							nat_port_randomization: true,
							password_set: true
						}
					]
				})
			)
		);

		render(SecurityWanCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('UPnP')).toBeInTheDocument());

		const subnetsSection = document.querySelector('[data-family="subnets"]');
		expect(subnetsSection).not.toBeNull();
		expect(subnetsSection!.textContent).not.toMatch(/subnet id/i);
		expect(subnetsSection!.textContent).not.toMatch(/network id/i);
		expect(subnetsSection!.querySelector('th')?.textContent?.toLowerCase()).not.toContain('id');
	});

	it('renders subnet flags as plain text, merging access flags into one column', async () => {
		server.use(
			http.get('/api/networks/:networkId/subnets', () =>
				HttpResponse.json({
					subnets: [
						{
							subnet_type: 'guest_network',
							name: 'guest',
							enabled: true,
							wan_access: true,
							lan_access: false,
							open_network: true
						},
						{ subnet_type: 'iot', name: 'IoT', enabled: false, wan_access: false }
					]
				})
			)
		);

		render(SecurityWanCard, { props: { networkId: 'network-123' } });
		await waitFor(() => expect(screen.getByText('UPnP')).toBeInTheDocument());

		const subnetsSection = document.querySelector('[data-family="subnets"]')!;
		await waitFor(() => expect(subnetsSection.textContent).toContain('WAN access, Open network'));
		expect(subnetsSection.querySelector('td .badge')).toBeNull();
		const headers = Array.from(subnetsSection.querySelectorAll('th')).map((th) =>
			th.textContent?.trim()
		);
		expect(headers).toEqual(expect.arrayContaining(['Name', 'Type', 'Enabled', 'Access']));
		expect(headers).not.toContain('WAN access');
		expect(headers).not.toContain('Open network');
		// Types read as words, so a long one wraps instead of widening the table.
		expect(subnetsSection.textContent).toContain('Guest network');
		expect(subnetsSection.textContent).toContain('None');
	});

	it('gate-on: each non-main subnet row has a menu that edits or deletes it', async () => {
		server.use(
			http.get('/api/networks/:networkId/subnets', () =>
				HttpResponse.json({
					subnets: [
						{ subnet_type: 'main', name: 'Main', enabled: true },
						{ subnet_type: 'iot', name: 'IoT', enabled: true, wan_access: true }
					]
				})
			)
		);
		await renderWithWrites(true);

		const subnetsSection = document.querySelector<HTMLElement>('[data-family="subnets"]')!;
		const trigger = await waitFor(() => screen.getByRole('button', { name: 'Actions for IoT' }));
		expect(screen.queryByRole('button', { name: 'Actions for Main' })).not.toBeInTheDocument();
		// No separate subnet picker under the table.
		expect(subnetsSection.querySelector('select')).toBeNull();

		await fireEvent.click(trigger);
		await fireEvent.click(screen.getByRole('menuitem', { name: /Edit/ }));
		const dialog = await screen.findByRole('dialog');
		expect(dialog.textContent).toContain('Restarts network');
		await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

		await fireEvent.click(screen.getByRole('button', { name: 'Actions for IoT' }));
		await fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }));
		const confirm = get(confirmDialog);
		expect(confirm!.title).toMatch(/delete subnet/i);
		expect(confirm!.details?.some((d) => /not verified end-to-end/i.test(d))).toBe(true);
	});

	it('gate-off: subnet rows have no menu', async () => {
		server.use(
			http.get('/api/networks/:networkId/subnets', () =>
				HttpResponse.json({ subnets: [{ subnet_type: 'iot', name: 'IoT', enabled: true }] })
			)
		);
		await renderWithWrites(false);
		await waitFor(() =>
			expect(document.querySelector('[data-family="subnets"]')!.textContent).toContain('IoT')
		);
		expect(screen.queryByRole('button', { name: 'Actions for IoT' })).not.toBeInTheDocument();
	});

	it('gate-on: regenerating Thread credentials names the re-commissioning consequence', async () => {
		await renderWithWrites(true);

		let postCalls = 0;
		server.use(
			http.post('/api/networks/:networkId/thread/regenerate', () => {
				postCalls++;
				return HttpResponse.json({ success: true });
			})
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Regenerate credentials' }));

		const dialog = get(confirmDialog);
		expect(dialog).not.toBeNull();
		expect(dialog!.details).toContain(
			'This action is not verified end-to-end against the eero cloud.'
		);
		expect(dialog!.details).toContain(
			'Thread and Matter devices must be re-commissioned after this change.'
		);
		expect(postCalls).toBe(0);

		await dialog!.onConfirm();
		expect(postCalls).toBe(1);
	});

	// ==================================================================
	// Consistency pass, 2026-10-07: one row per setting + inline controls.
	// ==================================================================

	describe('one row per setting', () => {
		it('renders UPnP exactly once', async () => {
			await renderWithWrites(true);
			expect(screen.getAllByText('UPnP')).toHaveLength(1);
		});

		it('renders SQM exactly once', async () => {
			await renderWithWrites(true);
			expect(screen.getAllByText('SQM', { selector: '.setting-label > span' })).toHaveLength(1);
		});

		it('renders Band steering exactly once', async () => {
			await renderWithWrites(true);
			expect(screen.getAllByText('Band steering')).toHaveLength(1);
		});
	});

	describe('experimental gate off: disabled controls with a reason', () => {
		it('disables every checkbox/select/radio in the wifi-security and network sections', async () => {
			const { container } = await renderWithWrites(false);

			const wifiSection = container.querySelector('[data-family="wifi-security"]');
			const networkSection = container.querySelector('[data-family="network"]');
			const controls = (el: Element | null) =>
				Array.from(el!.querySelectorAll('input, select')) as (
					HTMLInputElement | HTMLSelectElement
				)[];
			expect(controls(wifiSection).length).toBeGreaterThan(0);
			expect(controls(wifiSection).every((c) => c.disabled)).toBe(true);
			expect(controls(networkSection).every((c) => c.disabled)).toBe(true);

			// Values are still shown.
			expect(screen.getByText('UPnP')).toBeInTheDocument();
		});
	});

	describe('handler guard: gated handlers never write while the gate is off', () => {
		// The controls are disabled when the gate is off; these tests force a control back on
		// to prove the handler itself refuses to open a confirm or call the store.
		it('a forced UPnP toggle opens no confirm and snaps the switch back', async () => {
			await renderWithWrites(false);
			const spy = vi.spyOn(securityWanStore, 'updateSecurityField');
			const upnp = screen.getByRole('switch', { name: 'UPnP' }) as HTMLInputElement;
			const before = upnp.checked;
			upnp.disabled = false;
			await fireEvent.click(upnp);
			expect(get(confirmDialog)).toBeNull();
			expect(spy).not.toHaveBeenCalled();
			expect(upnp.checked).toBe(before);
			spy.mockRestore();
		});

		it('forced Thread buttons open no confirm', async () => {
			await renderWithWrites(false);
			const toggle = vi.spyOn(securityWanStore, 'updateThread');
			const regen = vi.spyOn(securityWanStore, 'regenerateThreadCredentials');
			for (const name of [/(en|dis)able thread/i, 'Regenerate credentials']) {
				const button = screen.getByRole('button', { name }) as HTMLButtonElement;
				button.disabled = false;
				await fireEvent.click(button);
			}
			expect(get(confirmDialog)).toBeNull();
			expect(toggle).not.toHaveBeenCalled();
			expect(regen).not.toHaveBeenCalled();
			toggle.mockRestore();
			regen.mockRestore();
		});
	});

	describe('SQM (verified upstream, not experimental-gated)', () => {
		it('keeps the SQM switch enabled with the experimental-writes gate off, but not UPnP', async () => {
			await renderWithWrites(false);

			expect(screen.getByRole('switch', { name: 'SQM' })).not.toBeDisabled();
			expect(screen.getByRole('switch', { name: 'UPnP' })).toBeDisabled();
		});

		it('gate-off: toggling SQM still opens the reboot confirm and PUTs only after confirm', async () => {
			await renderWithWrites(false);

			let putCalls = 0;
			server.use(
				http.put('/api/networks/:networkId/sqm', () => {
					putCalls++;
					return HttpResponse.json({ success: true, changed: true, enabled: true });
				})
			);

			await fireEvent.click(screen.getByRole('switch', { name: 'SQM' }));

			const dialog = get(confirmDialog);
			expect(dialog).not.toBeNull();
			expect(dialog!.danger).toBe(true);
			expect(dialog!.details?.join(' ')).toMatch(/will restart/);
			expect(putCalls).toBe(0);

			await dialog!.onConfirm();
			expect(putCalls).toBe(1);
		});
	});

	describe('WPA3 per band (editable)', () => {
		beforeEach(() => {
			server.use(
				http.get('/api/networks/:networkId/security', () =>
					HttpResponse.json({
						wpa3: true,
						band_steering: true,
						upnp: false,
						ipv6: 'enabled',
						wpa3_per_band: { band_2_4_ghz: 'wpa2', band_5_ghz: 'wpa3', band_6_ghz: 'wpa2' },
						fast_transition: null,
						sqm: false,
						thread: null,
						updates: null
					})
				)
			);
		});

		it('pre-selects the 2.4/5 GHz selects from lower-case API values', async () => {
			await renderWithWrites(true);

			const select24 = screen.getByRole('combobox', {
				name: 'WPA3 on 2.4 GHz'
			}) as HTMLSelectElement;
			const select5 = screen.getByRole('combobox', { name: 'WPA3 on 5 GHz' }) as HTMLSelectElement;
			expect(select24.value).toBe('WPA2');
			expect(select5.value).toBe('WPA3');
		});

		it('sends exactly one field in the PUT /wpa3 body when changed', async () => {
			await renderWithWrites(true);

			let receivedBody: Record<string, unknown> | null = null;
			server.use(
				http.put('/api/networks/:networkId/wpa3', async ({ request }) => {
					receivedBody = (await request.json()) as Record<string, unknown>;
					return HttpResponse.json({
						success: true,
						changed: true,
						reboot_expected: true,
						band_2_4_ghz: 'WPA2_WPA3',
						band_5_ghz: 'WPA3'
					});
				})
			);

			const select24 = screen.getByRole('combobox', { name: 'WPA3 on 2.4 GHz' });
			await fireEvent.change(select24, { target: { value: 'WPA2_WPA3' } });

			const dialog = get(confirmDialog);
			expect(dialog).not.toBeNull();
			expect(receivedBody).toBeNull();

			await dialog!.onConfirm();

			expect(receivedBody).toEqual({ band_2_4_ghz: 'WPA2_WPA3' });
			expect(Object.keys(receivedBody!)).toHaveLength(1);
		});
	});

	describe('cancelling a confirm snaps the control back', () => {
		it('reverts the UPnP toggle on cancel', async () => {
			await renderWithWrites(true);

			const toggle = screen.getByRole('switch', { name: 'UPnP' }) as HTMLInputElement;
			expect(toggle.checked).toBe(false);

			await fireEvent.click(toggle);
			expect(toggle.checked).toBe(true);

			const dialog = get(confirmDialog);
			expect(dialog).not.toBeNull();
			dialog!.onCancel?.();

			expect(toggle.checked).toBe(false);
		});
	});

	describe('preferred update hour (eero-api 8.3.0)', () => {
		function securityWithHour(hour: unknown) {
			return http.get('/api/networks/:networkId/security', () =>
				HttpResponse.json({
					wpa3: true,
					band_steering: true,
					upnp: false,
					ipv6: null,
					wpa3_per_band: null,
					fast_transition: null,
					sqm: false,
					thread: null,
					updates: { has_update: false, preferred_update_hour: hour }
				})
			);
		}

		it('renders the hour as a one-hour window, disabled with the gate off', async () => {
			server.use(securityWithHour(3));

			await renderWithWrites(false);

			const select = screen.getByRole('combobox', {
				name: 'Preferred update hour'
			}) as HTMLSelectElement;
			expect(select).toBeDisabled();
			expect(select.selectedOptions[0].textContent).toBe('03:00–04:00');
			// The select is the only place the value shows: no duplicate value text beside it.
			const row = select.closest('.setting-row')!;
			expect(row.querySelector('.setting-value')).toBeNull();
		});

		it('gate-on: a new hour is confirmed first, then PUT once with that hour', async () => {
			server.use(securityWithHour(3));
			let receivedBody: unknown = null;
			server.use(
				http.put('/api/networks/:networkId/updates/preferred-hour', async ({ request }) => {
					receivedBody = await request.json();
					return HttpResponse.json({
						success: true,
						changed: true,
						reboot_expected: false,
						hour: 22
					});
				})
			);

			await renderWithWrites(true);
			const select = screen.getByRole('combobox', {
				name: 'Preferred update hour'
			}) as HTMLSelectElement;
			expect(select.value).toBe('3');

			await fireEvent.change(select, { target: { value: '22' } });

			const dialog = get(confirmDialog);
			expect(dialog).not.toBeNull();
			expect(dialog!.danger).toBeFalsy();
			expect(receivedBody).toBeNull();

			await dialog!.onConfirm();

			expect(receivedBody).toEqual({ hour: 22 });
		});

		it('cancelling snaps the select back to the current hour', async () => {
			server.use(securityWithHour(3));

			await renderWithWrites(true);
			const select = screen.getByRole('combobox', {
				name: 'Preferred update hour'
			}) as HTMLSelectElement;

			await fireEvent.change(select, { target: { value: '22' } });
			get(confirmDialog)!.onCancel?.();

			expect(select.value).toBe('3');
		});
	});

	describe('hide 5 GHz (eero-api 8.3.0)', () => {
		function advancedWithHide5g(hide5g: boolean | null, expiration: string | null = null) {
			return http.get('/api/networks/:networkId/advanced', () =>
				HttpResponse.json({
					dhcp: null,
					connection_mode: 'router',
					power_saving: false,
					ddns: { enabled: false },
					hide_5g: hide5g,
					hide_5g_expiration: expiration
				})
			);
		}

		it('shows Hidden and disables the switch when the gate is off', async () => {
			server.use(advancedWithHide5g(true));

			await renderWithWrites(false);

			await waitFor(() => expect(screen.getByText('Hidden')).toBeInTheDocument());
			expect(screen.getByRole('switch', { name: 'Hide 5 GHz' })).toBeDisabled();
		});

		it('gate-on: hiding is a danger confirm naming the 5 GHz disconnect', async () => {
			server.use(advancedWithHide5g(false));
			let receivedBody: unknown = null;
			server.use(
				http.put('/api/networks/:networkId/hide-5g', async ({ request }) => {
					receivedBody = await request.json();
					return HttpResponse.json({
						success: true,
						changed: true,
						reboot_expected: false,
						disconnects_clients: true,
						enabled: true
					});
				})
			);

			await renderWithWrites(true);
			const toggle = (await screen.findByRole('switch', {
				name: 'Hide 5 GHz'
			})) as HTMLInputElement;
			expect(toggle.checked).toBe(false);

			await fireEvent.click(toggle);

			const dialog = get(confirmDialog);
			expect(dialog).not.toBeNull();
			expect(dialog!.danger).toBe(true);
			expect(dialog!.details?.join(' ')).toMatch(/5 GHz will disconnect/);
			expect(receivedBody).toBeNull();

			await dialog!.onConfirm();

			expect(receivedBody).toEqual({ enabled: true });
		});

		it('cancelling snaps the switch back', async () => {
			server.use(advancedWithHide5g(false));

			await renderWithWrites(true);
			const toggle = (await screen.findByRole('switch', {
				name: 'Hide 5 GHz'
			})) as HTMLInputElement;

			await fireEvent.click(toggle);
			get(confirmDialog)!.onCancel?.();

			expect(toggle.checked).toBe(false);
		});
	});

	describe('DHCP & NAT tri-state', () => {
		function advancedHandler(connectionMode: string, dhcp: Record<string, unknown>) {
			return http.get('/api/networks/:networkId/advanced', () =>
				HttpResponse.json({
					dhcp,
					connection_mode: connectionMode,
					power_saving: false,
					ddns: { enabled: false }
				})
			);
		}

		it('initialises to Manual IP for a "custom" dhcp mode under NAT, with the IP prefix derived', async () => {
			server.use(
				advancedHandler('NAT', {
					mode: 'custom',
					subnet_ip: '10.0.4.0',
					subnet_mask: '255.255.252.0',
					starting_address: '10.0.4.20',
					ending_address: '10.0.5.254',
					lease_time_seconds: 86400
				})
			);

			await renderWithWrites(true);

			const manualRadio = screen.getByRole('radio', { name: 'Manual IP' }) as HTMLInputElement;
			expect(manualRadio.checked).toBe(true);
			expect(screen.getByText('10.0.0.0/8')).toBeInTheDocument();
		});

		it('initialises to Bridge when connection mode is BRIDGE', async () => {
			server.use(advancedHandler('BRIDGE', { mode: 'automatic' }));

			await renderWithWrites(true);

			const bridgeRadio = screen.getByRole('radio', { name: 'Bridge' }) as HTMLInputElement;
			expect(bridgeRadio.checked).toBe(true);
		});

		it('initialises to Automatic for an automatic dhcp mode under NAT', async () => {
			server.use(advancedHandler('NAT', { mode: 'automatic' }));

			await renderWithWrites(true);

			const autoRadio = screen.getByRole('radio', { name: 'Automatic' }) as HTMLInputElement;
			expect(autoRadio.checked).toBe(true);
		});

		it('shows no Discard / Save footer and issues no request for an unmodified form', async () => {
			server.use(
				advancedHandler('NAT', {
					mode: 'custom',
					subnet_ip: '10.0.4.0',
					subnet_mask: '255.255.252.0',
					starting_address: '10.0.4.20',
					ending_address: '10.0.5.254'
				})
			);

			let dhcpCalls = 0;
			server.use(
				http.put('/api/networks/:networkId/dhcp', () => {
					dhcpCalls++;
					return HttpResponse.json({
						success: true,
						changed: true,
						reboot_expected: true,
						dhcp: null
					});
				})
			);

			await renderWithWrites(true);

			expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
			expect(screen.queryByRole('button', { name: 'Review change' })).not.toBeInTheDocument();
			expect(screen.queryByRole('button', { name: 'Discard changes' })).not.toBeInTheDocument();
			expect(screen.queryByText('No changes')).not.toBeInTheDocument();
			expect(dhcpCalls).toBe(0);
		});

		it('Discard changes puts an edited range back and hides the footer', async () => {
			server.use(
				advancedHandler('NAT', {
					mode: 'custom',
					subnet_ip: '10.0.4.0',
					subnet_mask: '255.255.252.0',
					starting_address: '10.0.4.20',
					ending_address: '10.0.5.254'
				})
			);
			await renderWithWrites(true);

			const endIpInput = screen.getByRole('textbox', { name: 'Ending IP' }) as HTMLInputElement;
			await fireEvent.input(endIpInput, { target: { value: '10.0.6.254' } });
			const dhcpCard = screen.getByRole('heading', { name: 'DHCP & NAT' }).closest('.card')!;
			expect(dhcpCard.querySelector('.card-footer')!.textContent).toContain('Restarts network');

			await fireEvent.click(screen.getAllByRole('button', { name: 'Discard changes' })[0]);
			expect((screen.getByRole('textbox', { name: 'Ending IP' }) as HTMLInputElement).value).toBe(
				'10.0.5.254'
			);
			expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
		});

		it('a modified manual range issues exactly one PUT /dhcp with mode manual', async () => {
			server.use(
				advancedHandler('NAT', {
					mode: 'custom',
					subnet_ip: '10.0.4.0',
					subnet_mask: '255.255.252.0',
					starting_address: '10.0.4.20',
					ending_address: '10.0.5.254'
				})
			);

			let dhcpCalls = 0;
			let receivedBody: Record<string, unknown> | null = null;
			server.use(
				http.put('/api/networks/:networkId/dhcp', async ({ request }) => {
					dhcpCalls++;
					receivedBody = (await request.json()) as Record<string, unknown>;
					return HttpResponse.json({
						success: true,
						changed: true,
						reboot_expected: true,
						dhcp: null
					});
				})
			);

			await renderWithWrites(true);

			const endIpInput = screen.getByRole('textbox', { name: 'Ending IP' }) as HTMLInputElement;
			await fireEvent.input(endIpInput, { target: { value: '10.0.6.254' } });

			const saveButton = screen.getByRole('button', { name: 'Save' });
			expect(saveButton).not.toBeDisabled();
			await fireEvent.click(saveButton);

			const dialog = get(confirmDialog);
			expect(dialog).not.toBeNull();
			await dialog!.onConfirm();

			expect(dhcpCalls).toBe(1);
			expect(receivedBody).toEqual({
				mode: 'manual',
				custom: {
					start_ip: '10.0.4.20',
					end_ip: '10.0.6.254',
					subnet_ip: '10.0.4.0',
					subnet_mask: '255.255.252.0'
				}
			});
		});
	});
});
