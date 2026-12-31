/**
 * MSW request handlers for API mocking.
 *
 * These handlers define default API responses for tests, rebuilt from the
 * backend's actual models (`backend/app/routes/*.py`, `transformers.py`) per
 * plan § 8.2 - the previous version drifted (`ip` vs `ip_address`, `name`
 * vs `location`, a `NetworkDetail` that was not one, a health payload
 * missing both version fields). Individual tests can still override any
 * handler using `server.use()`.
 */

import { http, HttpResponse } from 'msw';
import type { RoamingResponse, WanThroughputResponse } from '#lib/api/types.js';
import type { MetricsResponse } from '#lib/api/metrics.js';

/**
 * Build a VictoriaMetrics range result from `[secondsAgo, mbps]` pairs (oldest first), with
 * timestamps relative to `Date.now()`. An empty list is the absent-series shape (`result: []`).
 */
export function wanVmResult(points: Array<[number, number]>): MetricsResponse {
	const nowSeconds = Math.floor(Date.now() / 1000);
	return {
		status: 'success',
		data: {
			resultType: 'matrix',
			result:
				points.length === 0
					? []
					: [
							{
								metric: {},
								values: points.map(([ago, v]): [number, string] => [nowSeconds - ago, String(v)])
							}
						]
		}
	};
}

/** Default fixture for `GET /api/metrics/network/wan`: enabled, non-empty, latest point 30 s old. */
export function wanFixture(): WanThroughputResponse {
	return {
		enabled: true,
		download: wanVmResult([
			[900, 410.2],
			[450, 120.5],
			[30, 87.3]
		]),
		upload: wanVmResult([
			[900, 22.1],
			[450, 15.4],
			[30, 9.8]
		])
	};
}

/**
 * Default fixture for `GET /api/metrics/roaming` (eero-ui#431). Covers all
 * three event types, including a `reconnect` (no `from_node`), a
 * `disconnect` (no `to_node`) and a `move` through a node that has since
 * been removed from the network (`to_node.eero_id: null`).
 */
export const roamingFixture: RoamingResponse = {
	network_id: 'network-123',
	range: '24h',
	// Epoch seconds (backend contract): 2026-10-05T12:00:00Z .. 2026-10-06T12:00:00Z,
	// the window the events below (which stay ISO) fall within.
	start: 1791201600,
	end: 1791288000,
	resolution_seconds: 60,
	total_events: 5,
	truncated: false,
	events: [
		{
			timestamp: '2026-10-06T11:58:00Z',
			previous_seen: '2026-10-06T11:57:00Z',
			device_id: 'd1',
			device_name: 'Kitchen iPad',
			mac: 'aa:bb:cc:dd:ee:01',
			event_type: 'move',
			from_node: { name: 'Living Room', eero_id: 'e1' },
			to_node: { name: 'Office', eero_id: null }
		},
		{
			timestamp: '2026-10-06T11:40:00Z',
			previous_seen: '2026-10-06T11:35:00Z',
			device_id: 'd2',
			device_name: 'Laptop',
			mac: 'aa:bb:cc:dd:ee:02',
			event_type: 'disconnect',
			from_node: { name: 'Office', eero_id: 'e2' },
			to_node: null
		},
		{
			timestamp: '2026-10-06T11:20:00Z',
			previous_seen: '2026-10-06T10:00:00Z',
			device_id: 'd2',
			device_name: 'Laptop',
			mac: 'aa:bb:cc:dd:ee:02',
			event_type: 'reconnect',
			from_node: null,
			to_node: { name: 'Office', eero_id: 'e2' }
		},
		{
			timestamp: '2026-10-06T10:00:00Z',
			previous_seen: '2026-10-06T09:30:00Z',
			device_id: 'd1',
			device_name: 'Kitchen iPad',
			mac: 'aa:bb:cc:dd:ee:01',
			event_type: 'move',
			from_node: { name: 'Bedroom', eero_id: 'e3' },
			to_node: { name: 'Living Room', eero_id: 'e1' }
		},
		{
			timestamp: '2026-10-06T08:00:00Z',
			previous_seen: '2026-10-06T07:00:00Z',
			device_id: 'd3',
			device_name: 'Smart TV',
			mac: null,
			event_type: 'move',
			from_node: { name: 'Living Room', eero_id: 'e1' },
			to_node: { name: 'Bedroom', eero_id: 'e3' }
		}
	],
	top_roamers: [
		{ device_id: 'd1', device_name: 'Kitchen iPad', moves: 14 },
		{ device_id: 'd3', device_name: 'Smart TV', moves: 6 },
		{ device_id: 'd2', device_name: 'Laptop', moves: 2 }
	]
};

const emptyVirtualization = {
	configured: false,
	refreshing: false,
	collected_at: null,
	attempted_at: null,
	stale: false,
	error: null,
	nodes: [],
	background_interval_seconds: 600,
	visible_interval_seconds: 60
};
const emptyVirtualizationConnection = {
	configured: false,
	url: '',
	token_id: '',
	has_token: false,
	has_ca_certificate: false,
	docker_enabled: false,
	docker_port: 2376,
	has_docker_certificates: false
};

export const handlers = [
	http.get('/api/plugins', () =>
		HttpResponse.json([{ id: 'nas' }, { id: 'vpn' }, { id: 'virtualization' }])
	),
	http.get('/api/vpn', () =>
		HttpResponse.json({
			host: '192.168.4.10',
			interface: 'tun0',
			control_available: true,
			provider: 'NordVPN',
			status: 'connected',
			reachable: true,
			connected_clients: 3,
			download_mbps: 12.5,
			upload_mbps: 2.25,
			rx_bytes: 1000000,
			tx_bytes: 500000,
			collected_at: '2026-10-13T12:00:00Z',
			last_success_at: '2026-10-13T12:00:00Z',
			stale: false,
			error: null,
			warnings: [],
			history_error: null,
			interval_seconds: 30
		})
	),
	http.get('/api/vpn/connection', () =>
		HttpResponse.json({
			enabled: true,
			host: '192.168.4.10',
			port: 22,
			username: 'root',
			interface: 'tun0',
			control_mode: 'openvpn',
			control_target: 'nordvpn',
			password_set: true,
			host_key: 'SHA256:fixture'
		})
	),
	http.put('/api/vpn/connection', () =>
		HttpResponse.json({
			enabled: true,
			host: '192.168.4.10',
			port: 22,
			username: 'root',
			interface: 'tun0',
			control_mode: 'openvpn',
			control_target: 'nordvpn',
			password_set: true,
			host_key: 'SHA256:fixture'
		})
	),
	http.post('/api/vpn/tunnels', () =>
		HttpResponse.json([{ name: 'nordvpn', control_mode: 'openvpn' }])
	),
	http.post('/api/vpn/tunnel', async ({ request }) => {
		const { action } = (await request.json()) as { action: string };
		return HttpResponse.json({
			host: '192.168.4.10',
			interface: 'tun0',
			provider: 'NordVPN',
			status: action === 'disconnect' ? 'disconnected' : 'connected',
			reachable: true,
			stale: false,
			control_available: true,
			connected_clients: 0,
			download_mbps: 0,
			upload_mbps: 0,
			warnings: [],
			interval_seconds: 30
		});
	}),
	http.get('/api/vpn/history', () =>
		HttpResponse.json({
			download_mbps: [],
			upload_mbps: [],
			connected_clients: [],
			connection_status: []
		})
	),
	http.get('/api/networks/:networkId/virtualization', () => HttpResponse.json(emptyVirtualization)),
	http.get('/api/networks/:networkId/virtualization/connection', () =>
		HttpResponse.json(emptyVirtualizationConnection)
	),
	http.put('/api/networks/:networkId/virtualization/connection', () =>
		HttpResponse.json({ ...emptyVirtualizationConnection, configured: true, has_token: true })
	),
	http.post('/api/networks/:networkId/virtualization/refresh', () =>
		HttpResponse.json(emptyVirtualization)
	),
	http.get('/api/nas', () => HttpResponse.json([])),
	http.get('/api/switches', () => HttpResponse.json([])),
	http.get('/api/switches/settings', () =>
		HttpResponse.json({ network_id: 'network-123', revision: '0'.repeat(64), switches: [] })
	),
	http.put('/api/switches/settings', () =>
		HttpResponse.json({ network_id: 'network-123', revision: '1'.repeat(64), switches: [] })
	),
	http.get('/api/discovery', () =>
		HttpResponse.json({
			status: 'disabled',
			subnet: null,
			interval_seconds: 3600,
			last_scan: null,
			next_scan: null,
			warning: null,
			devices: []
		})
	),
	http.get('/api/mqtt', () =>
		HttpResponse.json({
			enabled: false,
			broker_address: '',
			username: '',
			password_set: false,
			home_assistant_discovery: true,
			discovery_prefix: 'homeassistant',
			connection_status: 'disabled',
			message: null
		})
	),
	http.put('/api/mqtt', async ({ request }) => {
		const settings = (await request.json()) as Record<string, unknown>;
		const { password, ...publicSettings } = settings;
		return HttpResponse.json({
			...publicSettings,
			password_set: Boolean(password),
			connection_status: settings.enabled ? 'connecting' : 'disabled',
			message: null
		});
	}),
	// ============================================
	// Auth endpoints
	// ============================================
	http.get('/api/auth/status', () => {
		return HttpResponse.json({
			authenticated: false,
			reason: 'none',
			preferred_network_id: null,
			user_email: null,
			user_name: null,
			user_phone: null,
			user_role: null,
			account_id: null,
			premium_status: null,
			marketing_emails_consent: null
		});
	}),

	http.post('/api/auth/login', async ({ request }) => {
		const body = (await request.json()) as { identifier: string };

		// Simulate failure for specific test email
		if (body.identifier === 'invalid@test.com') {
			return HttpResponse.json({ detail: 'Invalid credentials' }, { status: 401 });
		}

		return HttpResponse.json({
			success: true,
			message: 'Verification code sent. Check your email or phone.'
		});
	}),

	http.post('/api/auth/verify', async ({ request }) => {
		const body = (await request.json()) as { code: string };

		// Simulate failure for specific test code
		if (body.code === 'invalid') {
			return HttpResponse.json({ detail: 'Invalid verification code' }, { status: 401 });
		}

		return HttpResponse.json({
			success: true,
			message: 'Login successful!',
			preferred_network_id: 'network-123'
		});
	}),

	http.post('/api/auth/logout', () => {
		return HttpResponse.json({
			success: true,
			message: 'Logged out successfully.'
		});
	}),

	// ============================================
	// Network endpoints
	// ============================================
	http.get('/api/networks', () => {
		return HttpResponse.json([
			{
				id: 'network-123',
				name: 'Home Network',
				status: 'online',
				guest_network_enabled: false,
				public_ip: '203.0.113.1',
				isp_name: 'Example ISP'
			}
		]);
	}),

	http.get('/api/networks/:networkId', ({ params }) => {
		return HttpResponse.json({
			id: params.networkId,
			name: 'Home Network',
			status: 'online',
			guest_network_enabled: false,
			public_ip: '203.0.113.1',
			isp_name: 'Example ISP',
			device_count: 15,
			eero_count: 3,
			speed_test: null,
			health: null,
			settings: null,
			owner: null,
			display_name: null,
			network_customer_type: null,
			premium_status: null,
			created_at: null,
			gateway: null,
			wan_type: null,
			gateway_ip: null,
			connection_mode: null,
			backup_internet_enabled: false,
			power_saving: false,
			sqm: false,
			upnp: false,
			thread: false,
			band_steering: false,
			wpa3: false,
			ipv6_upstream: false,
			ipv6: null,
			dns: null,
			premium_dns: null,
			geo_ip: null,
			updates: null,
			dhcp: null,
			ddns: null,
			homekit: null,
			ip_settings: null,
			premium_details: null,
			amazon_account_linked: false,
			alexa_skill: false,
			last_reboot: null
		});
	}),

	http.post('/api/networks/:networkId/set-preferred', ({ params }) => {
		return HttpResponse.json({ success: true, preferred_network_id: params.networkId });
	}),

	// Starts a speed test - result is fetched separately via `speedtests` (decision 4).
	// `started_at` is the server's clock; the store MUST use it, not the browser's.
	http.post('/api/networks/:networkId/speedtest', () => {
		return HttpResponse.json(
			{ status: 'started', started_at: new Date().toISOString() },
			{ status: 202 }
		);
	}),

	http.get('/api/networks/:networkId/speedtests', ({ request }) => {
		const url = new URL(request.url);
		const limit = Number(url.searchParams.get('limit') ?? '1') || 1;
		const now = Date.now();
		const results = Array.from({ length: Math.min(limit, 50) }, (_, i) => ({
			download_mbps: 480.2 - i * 5,
			upload_mbps: 95.6 - i,
			latency_ms: 12 + i,
			timestamp: new Date(now - i * 60 * 60 * 1000).toISOString()
		}));
		return HttpResponse.json(results);
	}),

	http.put('/api/networks/:networkId/guest-network', () => {
		return HttpResponse.json({ success: true, guest_network_enabled: true });
	}),

	http.put('/api/networks/:networkId/name', async ({ params, request }) => {
		const body = (await request.json()) as { name: string };
		return HttpResponse.json({
			success: true,
			changed: true,
			network_id: params.networkId,
			name: body.name
		});
	}),

	http.get('/api/networks/:networkId/dns', () => {
		return HttpResponse.json({
			ipv4: { mode: 'automatic', servers: [] },
			ipv6: { mode: 'automatic', servers: [] },
			caching: true,
			parent_ips: ['203.0.113.1'],
			providers: [
				{
					name: 'Cloudflare',
					ipv4: ['1.1.1.1', '1.0.0.1'],
					ipv6: ['2606:4700:4700::1111', '2606:4700:4700::1001']
				}
			]
		});
	}),

	http.put('/api/networks/:networkId/dns', async ({ request }) => {
		const body = (await request.json()) as {
			ipv4?: { mode: string; servers: string[] };
			ipv6?: { mode: string; servers: string[] };
			caching?: boolean;
		};
		return HttpResponse.json({
			success: true,
			changed: true,
			dns: {
				ipv4: body.ipv4 ?? { mode: 'automatic', servers: [] },
				ipv6: body.ipv6 ?? { mode: 'automatic', servers: [] },
				caching: body.caching ?? true,
				parent_ips: ['203.0.113.1'],
				providers: []
			}
		});
	}),

	http.get('/api/networks/:networkId/guest', () => {
		return HttpResponse.json({ enabled: true, name: 'Guest Network', has_password: true });
	}),

	http.put('/api/networks/:networkId/guest/password', () => {
		return HttpResponse.json({
			success: true,
			guest_network: { enabled: true, name: 'Guest Network', has_password: true }
		});
	}),

	http.delete('/api/networks/:networkId/guest/password', () => {
		return HttpResponse.json({
			success: true,
			guest_network: { enabled: true, name: 'Guest Network', has_password: false }
		});
	}),

	http.get('/api/networks/:networkId/scan', () => {
		return HttpResponse.json({
			scan: [
				{ channel: 6, band: '2.4GHz', ssid: 'Neighbor-WiFi', rssi: -70 },
				{ channel: 44, band: '5GHz', ssid: 'Another-Network', rssi: -65 }
			]
		});
	}),

	http.get('/api/networks/:networkId/entitlements', () => {
		return HttpResponse.json({
			features: [],
			upsell_features: [],
			is_premium: false,
			premium_status: { active: false, eero_plus: null, premium_dns: null },
			capabilities: [],
			experimental_writes: false
		});
	}),

	// ============================================
	// Insights (phase-6.0-revamp.md § 7 WP6, deliverable 6)
	// ============================================
	http.get('/api/networks/:networkId/insights', ({ request }) => {
		const url = new URL(request.url);
		const insightType = url.searchParams.get('insight_type') ?? 'blocked';
		return HttpResponse.json({
			series: [
				{
					insight_type: insightType,
					sum: 42,
					values: [
						{ time: '2026-01-01T00:00:00Z', value: 10 },
						{ time: '2026-01-02T00:00:00Z', value: 32 }
					]
				}
			]
		});
	}),

	http.get('/api/devices/:deviceId/insights', ({ request }) => {
		const url = new URL(request.url);
		const insightType = url.searchParams.get('insight_type') ?? 'blocked';
		return HttpResponse.json({
			series: [
				{ insight_type: insightType, sum: 7, values: [{ time: '2026-01-01T00:00:00Z', value: 7 }] }
			]
		});
	}),

	http.get('/api/profiles/:profileId/insights', ({ request }) => {
		const url = new URL(request.url);
		const insightType = url.searchParams.get('insight_type') ?? 'blocked';
		return HttpResponse.json({
			series: [
				{ insight_type: insightType, sum: 3, values: [{ time: '2026-01-01T00:00:00Z', value: 3 }] }
			]
		});
	}),

	// ============================================
	// Data usage (phase-6.0-revamp.md § 7 WP6, deliverable 7)
	// ============================================
	http.get('/api/networks/:networkId/data-usage', () => {
		return HttpResponse.json({
			download_bytes: 1073741824,
			upload_bytes: 104857600,
			values: [
				{ time: '2026-01-01T00:00:00Z', download: 536870912, upload: 52428800 },
				{ time: '2026-01-02T00:00:00Z', download: 536870912, upload: 52428800 }
			],
			raw: {}
		});
	}),

	http.get('/api/networks/:networkId/data-usage/breakdown', () => {
		return HttpResponse.json({
			download_bytes: null,
			upload_bytes: null,
			values: [{ category: 'streaming', download: 400000000, upload: 1000000 }],
			raw: {}
		});
	}),

	http.get('/api/networks/:networkId/data-usage/devices', () => {
		return HttpResponse.json({
			download_bytes: null,
			upload_bytes: null,
			values: [
				{ mac: 'AA:BB:CC:DD:EE:01', nickname: 'iPhone', download: 300000000, upload: 20000000 },
				{ mac: 'AA:BB:CC:DD:EE:02', nickname: 'Laptop', download: 700000000, upload: 30000000 }
			],
			raw: {}
		});
	}),

	http.get('/api/networks/:networkId/data-usage/devices/:mac', () => {
		return HttpResponse.json({
			download_bytes: 300000000,
			upload_bytes: 20000000,
			values: [{ time: '2026-01-01T00:00:00Z', download: 300000000, upload: 20000000 }],
			raw: {}
		});
	}),

	http.get('/api/networks/:networkId/data-usage/eeros/summary', () => {
		return HttpResponse.json({
			download_bytes: 1073741824,
			upload_bytes: 104857600,
			values: [],
			raw: {}
		});
	}),

	http.get('/api/networks/:networkId/data-usage/eeros/:eeroId', () => {
		return HttpResponse.json({
			download_bytes: 500000000,
			upload_bytes: 50000000,
			values: [{ time: '2026-01-01T00:00:00Z', download: 500000000, upload: 50000000 }],
			raw: {}
		});
	}),

	http.get('/api/networks/:networkId/data-usage/profiles/:profileId', () => {
		return HttpResponse.json({
			download_bytes: 200000000,
			upload_bytes: 10000000,
			values: [{ time: '2026-01-01T00:00:00Z', download: 200000000, upload: 10000000 }],
			raw: {}
		});
	}),

	// ============================================
	// Events + channel utilisation (phase-6.0-revamp.md § 7 WP6, deliverable 8)
	// ============================================
	http.get('/api/networks/:networkId/events', () => {
		return HttpResponse.json({
			events: [
				{
					timestamp: '2026-01-02T00:00:00Z',
					type: 'device_connected',
					message: 'iPhone connected'
				},
				{
					timestamp: '2026-01-01T00:00:00Z',
					type: 'device_disconnected',
					message: 'Laptop disconnected'
				}
			]
		});
	}),

	http.get('/api/networks/:networkId/channel-utilization', () => {
		return HttpResponse.json({
			band: 'band_2_4GHz',
			series: [
				{ channel: 1, utilization: 0.2 },
				{ channel: 6, utilization: 0.4 }
			]
		});
	}),

	// ============================================
	// Members / permissions / invites (phase-6.0-revamp.md § 7 WP6, deliverable 10)
	// ============================================
	http.get('/api/networks/:networkId/permissions', () => {
		return HttpResponse.json({
			permissions: { can_manage_devices: true, can_manage_members: false },
			role: 'owner',
			partial: false
		});
	}),

	http.get('/api/networks/:networkId/members', () => {
		return HttpResponse.json({
			members: [{ name: 'Alice', role: 'owner', status: 'active' }],
			partial: false
		});
	}),

	http.get('/api/networks/:networkId/invites', () => {
		return HttpResponse.json({
			invites: [
				{
					id: 'invite-1',
					role: 'member',
					status: 'pending',
					created: '2026-01-01T00:00:00Z',
					expires: '2026-02-01T00:00:00Z'
				}
			],
			partial: false
		});
	}),

	// Members/invites writes (phase-6.0-revamp.md § 7 WP7, family 2). Default
	// here simulates the gate open - individual tests override with a 403
	// `experimental_disabled` variant to exercise the gate-off path.
	http.post('/api/networks/:networkId/invites', async ({ request }) => {
		const body = (await request.json()) as { role: string };
		return HttpResponse.json({ success: true, role: body.role }, { status: 201 });
	}),

	http.put('/api/networks/:networkId/invites/:inviteId', async ({ params, request }) => {
		const body = (await request.json()) as { nickname: string };
		return HttpResponse.json({
			id: params.inviteId,
			role: 'admin',
			status: 'pending',
			created: '2026-01-01T00:00:00Z',
			expires: '2026-02-01T00:00:00Z',
			nickname: body.nickname
		});
	}),

	http.delete('/api/networks/:networkId/invites/:inviteId', () => {
		return HttpResponse.json({ success: true });
	}),

	http.post('/api/networks/:networkId/pending-admin/cancel', () => {
		return HttpResponse.json({ success: true });
	}),

	// ============================================
	// Backup internet (phase-6.0-revamp.md § 7 WP6, deliverable 11)
	// ============================================
	http.get('/api/networks/:networkId/backup-internet', () => {
		return HttpResponse.json({
			enabled: true,
			cellular_usage: { used_bytes: 1000, limit_bytes: 5000 },
			cellular_events: [{ timestamp: '2026-01-01T00:00:00Z', type: 'failover_started' }]
		});
	}),

	// Backup-internet toggle (phase-6.0-revamp.md § 7 WP7, family 11).
	http.put('/api/networks/:networkId/backup-internet', async ({ request }) => {
		const body = (await request.json()) as { enabled: boolean };
		return HttpResponse.json({ success: true, changed: true, enabled: body.enabled });
	}),

	http.get('/api/networks/:networkId/backup-access-points', () => {
		return HttpResponse.json({
			access_points: [
				{
					id: 'ap-1',
					ssid: 'Backup-5G',
					uuid: 'uuid-1',
					priority: 1,
					enabled: true,
					status: 'active',
					connectivity: { signal: 'good' }
				}
			]
		});
	}),

	// ============================================
	// Security / WAN (phase-6.0-revamp.md § 7 WP6, deliverable 12)
	// ============================================
	http.get('/api/networks/:networkId/security', () => {
		return HttpResponse.json({
			wpa3: true,
			band_steering: true,
			upnp: false,
			ipv6: 'enabled',
			wpa3_per_band: { band_2_4_ghz: true, band_5_ghz: true, band_6_ghz: false },
			fast_transition: { enabled: false },
			sqm: false,
			thread: { enabled: true, name: 'thread-net', channel: 15, pan_id: '0x1234' },
			updates: { has_update: false }
		});
	}),

	http.get('/api/networks/:networkId/subnets', () => {
		return HttpResponse.json({
			subnets: [{ name: 'guest', cidr: '10.0.1.0/24', dhcp_enabled: true }]
		});
	}),

	http.get('/api/networks/:networkId/multistaticip', () => {
		return HttpResponse.json({ configured: false, config: null });
	}),

	http.get('/api/networks/:networkId/advanced', () => {
		return HttpResponse.json({
			dhcp: { starting_address: '10.0.0.10', ending_address: '10.0.0.254' },
			connection_mode: 'router',
			power_saving: false,
			ddns: { enabled: false }
		});
	}),

	// DDNS toggle (phase-6.0-revamp.md § 7 WP7, family 4). Default here
	// simulates the gate open and a real change - individual tests override
	// with a 403 `experimental_disabled` or `changed: false` variant.
	http.put('/api/networks/:networkId/ddns', async ({ request }) => {
		const body = (await request.json()) as { enabled: boolean };
		return HttpResponse.json({ success: true, changed: true, ddns: { enabled: body.enabled } });
	}),

	// ============================================
	// WP8: settings-class write controls (phase-6.0-revamp.md § 5, § 7 WP8).
	// Defaults here simulate the gate open and a real change (`changed:
	// true`) - individual tests override with 403 `experimental_disabled`,
	// `changed: false`, 409, or 429 variants via `server.use()`.
	// ============================================
	http.put('/api/networks/:networkId/sqm', async ({ request }) => {
		const body = (await request.json()) as { enabled: boolean };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			enabled: body.enabled
		});
	}),

	http.put('/api/networks/:networkId/dhcp', async ({ request }) => {
		const body = (await request.json()) as { mode?: string; custom?: Record<string, unknown> };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			dhcp: { mode: body.mode ?? 'automatic', custom: body.custom ?? null }
		});
	}),

	http.put('/api/networks/:networkId/connection-mode', async ({ request }) => {
		const body = (await request.json()) as { mode: 'BRIDGE' | 'NAT' };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			mode: body.mode,
			disables_dhcp_nat: body.mode === 'BRIDGE'
		});
	}),

	http.put('/api/networks/:networkId/nat-port-randomization', async ({ request }) => {
		const body = (await request.json()) as { enabled: boolean };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			enabled: body.enabled
		});
	}),

	http.put('/api/networks/:networkId/wpa3', async ({ request }) => {
		const body = (await request.json()) as { band_2_4_ghz?: string; band_5_ghz?: string };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			band_2_4_ghz: body.band_2_4_ghz ?? 'WPA2_WPA3',
			band_5_ghz: body.band_5_ghz ?? 'WPA2_WPA3'
		});
	}),

	http.put('/api/networks/:networkId/security', async ({ request }) => {
		const body = (await request.json()) as Record<string, boolean>;
		const [field, value] = Object.entries(body)[0];
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			field,
			value
		});
	}),

	http.put('/api/networks/:networkId/mlo', async ({ request }) => {
		const body = (await request.json()) as { mode: string };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			mode: body.mode
		});
	}),

	http.put('/api/networks/:networkId/fast-transition', async ({ request }) => {
		const body = (await request.json()) as { enabled: boolean };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			enabled: body.enabled
		});
	}),

	http.put('/api/networks/:networkId/passpoint', async ({ request }) => {
		const body = (await request.json()) as { enabled: boolean };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			enabled: body.enabled
		});
	}),

	http.put('/api/networks/:networkId/proxied-nodes', async ({ request }) => {
		const body = (await request.json()) as { enabled: boolean };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			enabled: body.enabled
		});
	}),

	// ============================================
	// WP8 part 2: power saving, subnets, WAN, firmware, network password
	// (phase-6.0-revamp.md § 5, § 7 WP8 part 2). Same default-open-gate,
	// `changed: true` convention as the block above.
	// ============================================
	http.put('/api/networks/:networkId/power-saving', async ({ request }) => {
		const body = (await request.json()) as { enable?: boolean; schedule_enabled?: boolean };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			enable: body.enable ?? null,
			schedule_enabled: body.schedule_enabled ?? null
		});
	}),

	http.get('/api/networks/:networkId/power-saving/schedules', () => {
		return HttpResponse.json({
			schedules: [
				{
					id: 'schedule-1',
					name: 'Overnight',
					days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
					start_time: '01:00',
					end_time: '06:00',
					enabled: true
				}
			]
		});
	}),

	http.post('/api/networks/:networkId/power-saving/schedules', async ({ request }) => {
		const body = (await request.json()) as Record<string, unknown>;
		return HttpResponse.json({ success: true, schedule: { id: 'schedule-new', ...body } });
	}),

	http.put(
		'/api/networks/:networkId/power-saving/schedules/:scheduleId',
		async ({ request, params }) => {
			const body = (await request.json()) as Record<string, unknown>;
			return HttpResponse.json({
				success: true,
				schedule: { id: params.scheduleId, ...body }
			});
		}
	),

	http.delete('/api/networks/:networkId/power-saving/schedules/:scheduleId', () => {
		return HttpResponse.json({ success: true, schedule: null });
	}),

	http.put('/api/networks/:networkId/subnets', async ({ request }) => {
		const body = (await request.json()) as Record<string, unknown>;
		const { password: _password, ...rest } = body;
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			subnet: rest
		});
	}),

	http.delete('/api/networks/:networkId/subnets/:subnetType', ({ params }) => {
		if (params.subnetType === 'main') {
			return HttpResponse.json(
				{ type: 'subnet_protected', detail: 'The main subnet cannot be deleted.' },
				{ status: 409 }
			);
		}
		return HttpResponse.json({ success: true, changed: true, reboot_expected: true, subnet: null });
	}),

	http.put('/api/networks/:networkId/multistaticip', async ({ request }) => {
		const body = (await request.json()) as Record<string, unknown>;
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			config: body
		});
	}),

	http.put('/api/networks/:networkId/secondary-wan', async ({ request }) => {
		const body = (await request.json()) as Record<string, unknown>;
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			config: body
		});
	}),

	http.post('/api/networks/:networkId/updates/apply', () => {
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			scope: 'all_nodes'
		});
	}),

	http.put('/api/networks/:networkId/updates/preferred-hour', async ({ request }) => {
		const body = (await request.json()) as { hour: number };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: false,
			hour: body.hour
		});
	}),

	http.put('/api/networks/:networkId/hide-5g', async ({ request }) => {
		const body = (await request.json()) as { enabled: boolean };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: false,
			disconnects_clients: true,
			enabled: body.enabled
		});
	}),

	http.put('/api/networks/:networkId/password', async () => {
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: false,
			disconnects_clients: true,
			open_network: false
		});
	}),

	http.delete('/api/networks/:networkId/password', () => {
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: false,
			disconnects_clients: true,
			open_network: true
		});
	}),

	// ============================================
	// Notifications (phase-6.0-revamp.md § 7 WP6, deliverable 13)
	// ============================================
	http.get('/api/networks/:networkId/notifications', () => {
		return HttpResponse.json({
			settings: { device_connected: true, device_disconnected: false },
			has_unread: true
		});
	}),

	http.get('/api/networks/:networkId/notifications/history', () => {
		return HttpResponse.json({
			history: [
				{ timestamp: '2026-01-02T00:00:00Z', message: 'New device connected' },
				{ timestamp: '2026-01-01T00:00:00Z', message: 'Software updated' }
			]
		});
	}),

	// Notification settings/mark-read writes (phase-6.0-revamp.md § 7 WP7,
	// family 3). Default here simulates the gate open - individual tests
	// override with a 403 `experimental_disabled` variant.
	http.put('/api/networks/:networkId/notifications', async ({ request }) => {
		const body = (await request.json()) as { settings: Record<string, boolean> };
		return HttpResponse.json({ settings: body.settings, has_unread: true });
	}),

	http.post('/api/networks/:networkId/notifications/mark-read', () => {
		return HttpResponse.json({ success: true });
	}),

	// ============================================
	// Device endpoints
	// ============================================
	http.get('/api/devices', () => {
		return HttpResponse.json([
			{
				id: 'dev-1',
				url: null,
				mac: 'AA:BB:CC:DD:EE:01',
				ip: '192.168.1.100',
				nickname: 'iPhone',
				hostname: 'iphone',
				display_name: 'iPhone',
				manufacturer: 'Apple',
				model_name: null,
				device_type: 'phone',
				connected: true,
				wireless: true,
				blocked: false,
				paused: false,
				is_guest: false,
				connection_type: 'wireless',
				signal_strength: -50,
				frequency: '5GHz',
				connected_to_eero: 'Living Room',
				last_active: null,
				profile_id: null,
				profile_name: null
			},
			{
				id: 'dev-2',
				url: null,
				mac: 'AA:BB:CC:DD:EE:02',
				ip: '192.168.1.101',
				nickname: 'Laptop',
				hostname: 'laptop',
				display_name: 'Laptop',
				manufacturer: null,
				model_name: null,
				device_type: 'computer',
				connected: true,
				wireless: false,
				blocked: false,
				paused: false,
				is_guest: false,
				connection_type: 'wired',
				signal_strength: null,
				frequency: null,
				connected_to_eero: 'Living Room',
				last_active: null,
				profile_id: null,
				profile_name: null
			},
			{
				id: 'dev-3',
				url: null,
				mac: 'AA:BB:CC:DD:EE:03',
				ip: '192.168.1.102',
				nickname: 'Smart TV',
				hostname: 'smart-tv',
				display_name: 'Smart TV',
				manufacturer: null,
				model_name: null,
				device_type: 'tv',
				connected: false,
				wireless: true,
				blocked: false,
				paused: false,
				is_guest: false,
				connection_type: 'wireless',
				signal_strength: null,
				frequency: null,
				connected_to_eero: null,
				last_active: null,
				profile_id: null,
				profile_name: null
			}
		]);
	}),

	http.get('/api/devices/:deviceId', ({ params }) => {
		return HttpResponse.json({
			id: params.deviceId,
			url: null,
			mac: 'AA:BB:CC:DD:EE:FF',
			ip: '192.168.1.100',
			ips: ['192.168.1.100'],
			ipv4: '192.168.1.100',
			nickname: 'Test Device',
			hostname: 'test-device',
			display_name: 'Test Device',
			manufacturer: null,
			model_name: null,
			device_type: null,
			connected: true,
			wireless: true,
			connection_type: 'wireless',
			blocked: false,
			paused: false,
			is_guest: false,
			is_private: false,
			signal_strength: -50,
			signal_bars: 4,
			frequency: '5GHz',
			frequency_mhz: 5180,
			channel: 36,
			ssid: null,
			rx_bitrate: null,
			tx_bitrate: null,
			connected_to_eero: 'Living Room',
			connected_to_eero_id: 'eero-1',
			connected_to_eero_model: 'eero Pro 6E',
			profile_id: null,
			profile_name: null,
			last_active: null,
			first_active: null,
			network_id: 'network-123',
			subnet_kind: null,
			auth: null
		});
	}),

	http.post('/api/devices/:deviceId/block', () => {
		return HttpResponse.json({
			success: true,
			device_id: 'dev-1',
			action: 'block',
			message: null
		});
	}),

	http.post('/api/devices/:deviceId/unblock', ({ params }) => {
		return HttpResponse.json({
			success: true,
			device_id: params.deviceId,
			action: 'unblock',
			message: null
		});
	}),

	http.put('/api/devices/:deviceId/type', ({ params }) => {
		return HttpResponse.json({
			success: true,
			device_id: params.deviceId,
			action: 'device_type',
			message: null
		});
	}),

	http.put('/api/devices/:deviceId/nickname', ({ params }) => {
		return HttpResponse.json({
			success: true,
			device_id: params.deviceId,
			action: 'nickname',
			message: null
		});
	}),

	// Per-device secondary-WAN-access toggle (phase-6.0-revamp.md § 5,
	// § 7 WP8, family 10). Default here simulates the gate open and a real
	// change - individual tests override with 403/409/429 variants.
	http.put('/api/devices/:deviceId/secondary-wan-access', async ({ request }) => {
		const body = (await request.json()) as { deny: boolean };
		return HttpResponse.json({
			success: true,
			changed: true,
			reboot_expected: true,
			deny: body.deny
		});
	}),

	// ============================================
	// Eero endpoints
	// ============================================
	http.get('/api/eeros', () => {
		return HttpResponse.json([
			{
				id: 'eero-1',
				url: '/eeros/eero-1',
				serial: 'SERIAL1',
				mac_address: 'AA:BB:CC:00:00:01',
				model: 'eero Pro 6E',
				status: 'green',
				location: 'Living Room',
				is_gateway: true,
				is_primary: true,
				connected_clients_count: 8,
				firmware_version: '7.0.0',
				ip_address: '192.168.1.1',
				mesh_quality_bars: 4,
				led_on: true,
				wired: true,
				backhaul_type: 'wired',
				backhaul_band: null,
				upstream_eero_id: null,
				upstream_location: null,
				downstream_eeros: [{ id: 'eero-2', location: 'Bedroom' }]
			},
			{
				id: 'eero-2',
				url: '/eeros/eero-2',
				serial: 'SERIAL2',
				mac_address: 'AA:BB:CC:00:00:02',
				model: 'eero 6+',
				status: 'green',
				location: 'Bedroom',
				is_gateway: false,
				is_primary: false,
				connected_clients_count: 3,
				firmware_version: '7.0.0',
				ip_address: '192.168.1.2',
				mesh_quality_bars: 3,
				led_on: true,
				wired: false,
				backhaul_type: 'wireless',
				backhaul_band: '6GHz',
				upstream_eero_id: 'eero-1',
				upstream_location: 'Living Room',
				downstream_eeros: []
			}
		]);
	}),

	http.get('/api/eeros/:eeroId', ({ params }) => {
		return HttpResponse.json({
			id: params.eeroId,
			url: `/eeros/${params.eeroId}`,
			serial: 'SERIAL1',
			mac_address: 'AA:BB:CC:00:00:01',
			model: 'eero Pro 6E',
			model_number: null,
			status: 'green',
			state: 'ONLINE',
			location: 'Living Room',
			is_gateway: true,
			is_primary: true,
			wired: true,
			connection_type: 'wired',
			mesh_quality_bars: 4,
			ip_address: '192.168.1.1',
			using_wan: true,
			backhaul_type: 'wired',
			backhaul_band: null,
			upstream_eero_id: null,
			upstream_location: null,
			downstream_eeros: [{ id: 'eero-2', location: 'Bedroom' }],
			connected_clients_count: 8,
			connected_wired_clients_count: 2,
			connected_wireless_clients_count: 6,
			firmware_version: '7.0.0',
			os_version: null,
			led_on: true,
			led_brightness: 100,
			uptime: null,
			cpu_usage: null,
			memory_usage: null,
			temperature: null,
			heartbeat_ok: true,
			update_available: false,
			provides_wifi: true,
			auto_provisioned: null,
			retrograde_capable: null,
			last_heartbeat: null,
			last_reboot: null,
			joined: null,
			network_name: 'Home Network',
			network_url: '/networks/network-123',
			bands: null,
			wifi_bssids: null,
			bssids_with_bands: null,
			ethernet_addresses: null,
			ethernet_ports: null,
			ipv6_addresses: null,
			organization_name: null,
			organization_id: null,
			power_source: null,
			power_saving_active: null
		});
	}),

	http.post('/api/eeros/:eeroId/reboot', ({ params }) => {
		return HttpResponse.json({
			success: true,
			eero_id: params.eeroId,
			action: 'reboot',
			message: null
		});
	}),

	http.post('/api/eeros/:eeroId/led', ({ params }) => {
		return HttpResponse.json({
			success: true,
			eero_id: params.eeroId,
			action: 'led',
			message: null
		});
	}),

	// EeroLedBrightnessAction extends EeroAction with a read-back `led_brightness`
	// (backend/app/routes/eeros.py:482-519) - the write re-reads the value from
	// the SDK after setting it, rather than trusting the caller's request.
	http.put('/api/eeros/:eeroId/led/brightness', ({ params }) => {
		return HttpResponse.json({
			success: true,
			eero_id: params.eeroId,
			action: 'led_brightness',
			message: 'LED brightness set to 80%.',
			led_brightness: 80
		});
	}),

	// Location rename (phase-6.0-revamp.md § 7 WP7 follow-up (c)). Default
	// here simulates the gate open and a real change - individual tests
	// override with a 403 `experimental_disabled` or `changed: false` variant.
	http.put('/api/eeros/:eeroId/location', async ({ request }) => {
		const body = (await request.json()) as { location: string };
		return HttpResponse.json({ success: true, changed: true, location: body.location });
	}),

	http.get('/api/eeros/:eeroId/connections', () => {
		return HttpResponse.json({
			connections: [
				{ mac: 'AA:BB:CC:DD:EE:01', ip: '192.168.1.100', band: '5GHz', rssi: -50 },
				{ mac: 'AA:BB:CC:DD:EE:02', ip: '192.168.1.101', band: '2.4GHz', rssi: -65 }
			]
		});
	}),

	// ============================================
	// Profile endpoints
	// ============================================
	http.get('/api/profiles', () => {
		return HttpResponse.json([
			{
				id: 'profile-1',
				url: '/profiles/profile-1',
				name: 'Kids',
				paused: false,
				device_count: 3,
				device_ids: ['dev-1', 'dev-2', 'dev-3'],
				devices: []
			},
			{
				id: 'profile-2',
				url: '/profiles/profile-2',
				name: 'Guests',
				paused: true,
				device_count: 0,
				device_ids: [],
				devices: []
			}
		]);
	}),

	http.get('/api/profiles/:profileId', ({ params }) => {
		return HttpResponse.json({
			id: params.profileId,
			url: `/profiles/${params.profileId}`,
			name: 'Kids',
			paused: false,
			device_count: 0,
			device_ids: [],
			devices: []
		});
	}),

	http.post('/api/profiles', async ({ request }) => {
		const body = (await request.json()) as { name: string };
		return HttpResponse.json({
			id: 'profile-new',
			url: '/profiles/profile-new',
			name: body.name,
			paused: false,
			device_count: 0,
			device_ids: [],
			devices: []
		});
	}),

	http.patch('/api/profiles/:profileId', async ({ params, request }) => {
		const body = (await request.json()) as { name: string };
		return HttpResponse.json({
			id: params.profileId,
			url: `/profiles/${params.profileId}`,
			name: body.name,
			paused: false,
			device_count: 0,
			device_ids: [],
			devices: []
		});
	}),

	http.delete('/api/profiles/:profileId', ({ params }) => {
		return HttpResponse.json({
			success: true,
			profile_id: params.profileId,
			action: 'delete',
			message: null
		});
	}),

	http.post('/api/profiles/:profileId/pause', ({ params }) => {
		return HttpResponse.json({
			success: true,
			profile_id: params.profileId,
			action: 'pause',
			message: null
		});
	}),

	http.post('/api/profiles/:profileId/unpause', ({ params }) => {
		return HttpResponse.json({
			success: true,
			profile_id: params.profileId,
			action: 'unpause',
			message: null
		});
	}),

	http.post('/api/profiles/:profileId/assign-devices', async ({ params, request }) => {
		const body = (await request.json()) as { device_ids: string[] };
		return HttpResponse.json({
			success: true,
			profile_id: params.profileId,
			assigned_count: body.device_ids.length,
			message: null
		});
	}),

	http.post('/api/profiles/:profileId/remove-devices', async ({ params, request }) => {
		const body = (await request.json()) as { device_ids: string[] };
		return HttpResponse.json({
			success: true,
			profile_id: params.profileId,
			removed_count: body.device_ids.length,
			message: null
		});
	}),

	// Profile schedules (phase-6.0-revamp.md § 7 WP7, family 1). Verified
	// read (list); every write below is unverified and gated (default here
	// simulates the gate open - individual tests override with a 403
	// `experimental_disabled` variant to exercise the gate-off path).
	http.get('/api/profiles/:profileId/schedules', () => {
		return HttpResponse.json([]);
	}),

	http.post('/api/profiles/:profileId/schedules', async ({ request }) => {
		const body = (await request.json()) as {
			name: string;
			days: string[];
			start: string;
			end: string;
			enabled?: boolean;
		};
		return HttpResponse.json({
			id: 'schedule-new',
			name: body.name,
			days: body.days,
			start: body.start,
			end: body.end,
			enabled: body.enabled ?? true
		});
	}),

	http.put('/api/profiles/:profileId/schedules/:scheduleId', async ({ params, request }) => {
		const body = (await request.json()) as Partial<{
			name: string;
			days: string[];
			start: string;
			end: string;
			enabled: boolean;
		}>;
		return HttpResponse.json({
			id: params.scheduleId,
			name: body.name ?? 'School nights',
			days: body.days ?? ['Monday'],
			start: body.start ?? '20:00',
			end: body.end ?? '07:00',
			enabled: body.enabled ?? true
		});
	}),

	http.delete('/api/profiles/:profileId/schedules/:scheduleId', ({ params }) => {
		return HttpResponse.json({ success: true, schedule_id: params.scheduleId });
	}),

	http.delete('/api/profiles/:profileId/schedules', () => {
		return HttpResponse.json({ success: true, deleted_count: 0 });
	}),

	http.post('/api/profiles/:profileId/bedtime', async ({ request }) => {
		const body = (await request.json()) as {
			start_time: string;
			end_time: string;
			days?: string[];
		};
		return HttpResponse.json({
			id: 'bedtime-new',
			name: 'Bedtime',
			days: body.days ?? [],
			start: body.start_time,
			end: body.end_time,
			enabled: true
		});
	}),

	// ============================================
	// Backup access points writes (phase-6.0-revamp.md § 7 WP7, family 5).
	// Default here simulates the gate open - individual tests override with a
	// 403 `experimental_disabled` variant to exercise the gate-off path.
	// ============================================
	http.post('/api/networks/:networkId/backup-access-points', async ({ request }) => {
		const body = (await request.json()) as { ssid: string; uuid?: string };
		return HttpResponse.json(
			{
				id: 'ap-new',
				ssid: body.ssid,
				uuid: body.uuid ?? null,
				priority: 2,
				enabled: true,
				status: 'active',
				connectivity: null
			},
			{ status: 201 }
		);
	}),

	http.put('/api/networks/:networkId/backup-access-points/order', () => {
		return HttpResponse.json({ success: true });
	}),

	http.put('/api/networks/:networkId/backup-access-points/:apId', async ({ params, request }) => {
		const body = (await request.json()) as { ssid?: string; enabled?: boolean };
		return HttpResponse.json({
			id: params.apId,
			ssid: body.ssid ?? 'Backup-5G',
			uuid: 'uuid-1',
			priority: 1,
			enabled: body.enabled ?? true,
			status: 'active',
			connectivity: null
		});
	}),

	http.delete('/api/networks/:networkId/backup-access-points/:apId', () => {
		return HttpResponse.json({ success: true });
	}),

	http.post('/api/networks/:networkId/backup-access-points/discover', () => {
		return HttpResponse.json({
			ssids: [
				{
					ssid: 'Discovered-5G',
					uuid: 'uuid-discovered',
					status: null,
					connectivity: null,
					signal: null,
					timestamp: null
				}
			]
		});
	}),

	http.post('/api/networks/:networkId/backup-access-points/check', () => {
		return HttpResponse.json({
			ssid: 'Backup-5G',
			uuid: 'uuid-1',
			status: 'connected',
			connectivity: { signal: 'good' },
			signal: null,
			timestamp: null
		});
	}),

	// ============================================
	// Thread write (phase-6.0-revamp.md § 7 WP7, family 7). Default here
	// simulates the gate open and a real change - individual tests override
	// with a 403 `experimental_disabled` or `changed: false` variant.
	// ============================================
	http.put('/api/networks/:networkId/thread', async ({ request }) => {
		const body = (await request.json()) as { enabled: boolean };
		return HttpResponse.json({
			success: true,
			changed: true,
			thread: { enabled: body.enabled, name: 'thread-net', channel: 15, pan_id: '0x1234' }
		});
	}),

	http.post('/api/networks/:networkId/thread/regenerate', () => {
		return HttpResponse.json({ success: true });
	}),

	// ============================================
	// Forwards and reservations (phase-6.0-revamp.md § 7 WP7, family 8).
	// Default here simulates the gate open - individual tests override with a
	// 403 `experimental_disabled` variant.
	// ============================================
	http.get('/api/networks/:networkId/forwards', () => {
		return HttpResponse.json({
			forwards: [
				{
					id: 'forward-1',
					client_port: 8080,
					gateway_port: 80,
					ip: '192.168.1.50',
					protocol: 'tcp',
					description: 'Web server',
					enabled: true
				}
			]
		});
	}),

	http.post('/api/networks/:networkId/forwards', async ({ request }) => {
		const body = (await request.json()) as Record<string, unknown>;
		return HttpResponse.json(
			{
				id: 'forward-new',
				client_port: body.client_port,
				gateway_port: body.gateway_port,
				ip: body.ip,
				protocol: body.protocol,
				description: body.description ?? null,
				enabled: body.enabled ?? true
			},
			{ status: 201 }
		);
	}),

	http.put('/api/networks/:networkId/forwards/:forwardId', async ({ params, request }) => {
		const body = (await request.json()) as Record<string, unknown>;
		return HttpResponse.json({
			id: params.forwardId,
			client_port: body.client_port ?? 8080,
			gateway_port: body.gateway_port ?? 80,
			ip: body.ip ?? '192.168.1.50',
			protocol: body.protocol ?? 'tcp',
			description: body.description ?? null,
			enabled: body.enabled ?? true
		});
	}),

	http.delete('/api/networks/:networkId/forwards/:forwardId', () => {
		return HttpResponse.json({ success: true });
	}),

	http.get('/api/networks/:networkId/reservations', () => {
		return HttpResponse.json({
			reservations: [
				{
					id: 'reservation-1',
					ip: '192.168.1.60',
					mac: 'aa:bb:cc:dd:ee:ff',
					description: 'Printer',
					public_static_ip: null
				}
			]
		});
	}),

	http.post('/api/networks/:networkId/reservations', async ({ request }) => {
		const body = (await request.json()) as Record<string, unknown>;
		return HttpResponse.json(
			{
				id: 'reservation-new',
				ip: body.ip,
				mac: body.mac,
				description: body.description ?? null,
				public_static_ip: body.public_static_ip ?? null
			},
			{ status: 201 }
		);
	}),

	http.put('/api/networks/:networkId/reservations/:reservationId', async ({ params, request }) => {
		const body = (await request.json()) as Record<string, unknown>;
		return HttpResponse.json({
			id: params.reservationId,
			ip: body.ip ?? '192.168.1.60',
			mac: body.mac ?? 'aa:bb:cc:dd:ee:ff',
			description: body.description ?? null,
			public_static_ip: body.public_static_ip ?? null
		});
	}),

	http.delete('/api/networks/:networkId/reservations/:reservationId', () => {
		return HttpResponse.json({ success: true });
	}),

	// ============================================
	// Node/port actions (phase-6.0-revamp.md § 7 WP7, family 6). Default here
	// simulates the gate open - individual tests override with a 403
	// `experimental_disabled` or 422 `port_protected` variant.
	// ============================================
	http.post('/api/eeros/:eeroId/node-action', async ({ params, request }) => {
		const body = (await request.json()) as { action: string };
		return HttpResponse.json({
			success: true,
			eero_id: params.eeroId,
			action: body.action,
			reboots_node: body.action === 'POWER_CYCLE_ALL_PORTS_AND_REBOOT'
		});
	}),

	http.post('/api/eeros/:eeroId/ports/:portNumber/action', async ({ params, request }) => {
		const body = (await request.json()) as { action: string };
		return HttpResponse.json({
			success: true,
			eero_id: params.eeroId,
			port_number: params.portNumber,
			action: body.action
		});
	}),

	// ============================================
	// Account profile (phase-6.0-revamp.md § 7 WP7, family 9). Default here
	// simulates both gates open - individual tests override with a 403
	// `experimental_disabled`/`account_identity_disabled` variant.
	// ============================================
	http.put('/api/account/name', () => {
		return HttpResponse.json({ success: true });
	}),

	http.put('/api/account/consents', () => {
		return HttpResponse.json({ success: true });
	}),

	http.put('/api/account/email', () => {
		return HttpResponse.json({ success: true });
	}),

	http.post('/api/account/email/verify', () => {
		return HttpResponse.json({ success: true });
	}),

	http.put('/api/account/phone', () => {
		return HttpResponse.json({ success: true });
	}),

	http.post('/api/account/phone/verify', () => {
		return HttpResponse.json({ success: true });
	}),

	http.get('/api/account/sms-countries', () => {
		return HttpResponse.json({
			countries: [{ name: 'United States', dial_code: '+1' }]
		});
	}),

	// ============================================
	// Content filter / blocked applications (phase-6.0-revamp.md § 7 WP7,
	// family 10). Default here simulates the network as premium and the
	// experimental-writes gate open - individual tests override with a 402
	// or 403 `experimental_disabled` variant.
	// ============================================
	http.get('/api/networks/:networkId/content-filter', () => {
		return HttpResponse.json({
			allowed_list: ['allowed.example.com'],
			blocked_list: ['blocked.example.com']
		});
	}),

	http.post('/api/networks/:networkId/content-filter/allow', async ({ request }) => {
		const body = (await request.json()) as { domain: string };
		return HttpResponse.json({
			allowed_list: ['allowed.example.com', body.domain],
			blocked_list: ['blocked.example.com']
		});
	}),

	http.delete('/api/networks/:networkId/content-filter/allow', () => {
		return HttpResponse.json({
			allowed_list: [],
			blocked_list: ['blocked.example.com']
		});
	}),

	http.post('/api/networks/:networkId/content-filter/block', async ({ request }) => {
		const body = (await request.json()) as { domain: string };
		return HttpResponse.json({
			allowed_list: ['allowed.example.com'],
			blocked_list: ['blocked.example.com', body.domain]
		});
	}),

	http.delete('/api/networks/:networkId/content-filter/block', () => {
		return HttpResponse.json({
			allowed_list: ['allowed.example.com'],
			blocked_list: []
		});
	}),

	http.post('/api/networks/:networkId/content-filter/allow-for-profiles', () => {
		return HttpResponse.json({ success: true });
	}),

	http.delete('/api/networks/:networkId/content-filter/allow-for-profiles', () => {
		return HttpResponse.json({ success: true });
	}),

	http.post('/api/networks/:networkId/content-filter/block-for-profiles', () => {
		return HttpResponse.json({ success: true });
	}),

	http.delete('/api/networks/:networkId/content-filter/block-for-profiles', () => {
		return HttpResponse.json({ success: true });
	}),

	http.get('/api/profiles/:profileId/blocked-applications', () => {
		return HttpResponse.json({ applications: ['com.example.app'] });
	}),

	http.put('/api/profiles/:profileId/blocked-applications', async ({ request }) => {
		const body = (await request.json()) as { applications: string[] };
		return HttpResponse.json({ applications: body.applications });
	}),

	http.get('/api/profiles/:profileId/dns-policies', ({ params }) => {
		return HttpResponse.json({
			profile_id: params.profileId,
			filters: {
				block_gaming_content: false,
				block_illegal_content: true,
				block_messaging_content: false,
				block_pornographic_content: true,
				block_shopping_content: false,
				block_social_content: false,
				block_streaming_content: false,
				block_violent_content: false,
				safe_search_enabled: true,
				youtube_restricted: false
			},
			is_content_filters_set: true,
			dns_policies_enabled: true,
			capable: true,
			available_flags: [
				'block_gaming_content',
				'block_illegal_content',
				'block_messaging_content',
				'block_pornographic_content',
				'block_shopping_content',
				'block_social_content',
				'block_streaming_content',
				'block_violent_content',
				'safe_search_enabled',
				'youtube_restricted'
			]
		});
	}),

	http.put('/api/profiles/:profileId/content-filters', async ({ request }) => {
		const body = (await request.json()) as { filters: Record<string, boolean> };
		return HttpResponse.json({
			success: true,
			changed: true,
			applied: true,
			filters: {
				block_gaming_content: false,
				block_illegal_content: true,
				block_messaging_content: false,
				block_pornographic_content: true,
				block_shopping_content: false,
				block_social_content: false,
				block_streaming_content: false,
				block_violent_content: false,
				safe_search_enabled: true,
				youtube_restricted: false,
				...body.filters
			}
		});
	}),

	// ============================================
	// Metrics (eero-ui#431)
	// ============================================
	http.get('/api/metrics/roaming', ({ request }) => {
		const url = new URL(request.url);
		const range = url.searchParams.get('range') ?? '24h';
		const deviceId = url.searchParams.get('device_id');

		if (deviceId) {
			return HttpResponse.json({
				...roamingFixture,
				range,
				events: roamingFixture.events.filter((e) => e.device_id === deviceId)
			});
		}

		return HttpResponse.json({ ...roamingFixture, range });
	}),

	http.get('/api/metrics/network/wan', ({ request }) => {
		const url = new URL(request.url);
		if (!url.searchParams.get('network_id')) {
			return HttpResponse.json({ detail: 'network_id is required' }, { status: 422 });
		}
		return HttpResponse.json(wanFixture());
	}),

	// ============================================
	// Health endpoint
	// ============================================
	http.get('/api/health', () => {
		return HttpResponse.json({
			status: 'healthy',
			version: '6.0.0',
			eero_client_version: '8.0.3',
			experimental_writes: false
		});
	})
];
