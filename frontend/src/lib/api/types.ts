/**
 * Eero Dashboard API Types
 *
 * TypeScript interfaces matching the FastAPI backend models.
 */

import type { MetricsResponse, TimeSeriesPoint } from './metrics';

// ============================================
// Authentication
// ============================================

export interface MQTTSettingsUpdate {
	enabled: boolean;
	broker_address: string;
	username: string;
	/** null preserves the saved password; an empty string removes it. */
	password: string | null;
	home_assistant_discovery: boolean;
	discovery_prefix: string;
}

export interface MQTTStatus extends Omit<MQTTSettingsUpdate, 'password'> {
	integration_topics?: Record<string, string>;
	password_set: boolean;
	connection_status: 'disabled' | 'connecting' | 'connected' | 'error';
	message: string | null;
}

export interface AuthStatus {
	authenticated: boolean;
	/**
	 * Why `authenticated` is false. `null` when authenticated, `"none"` when
	 * no session was ever established, `"expired"` when the stored token was
	 * rejected by the eero cloud.
	 */
	reason: 'none' | 'expired' | null;
	preferred_network_id: string | null;
	user_email: string | null;
	user_name: string | null;
	user_phone: string | null;
	user_role: string | null;
	account_id: string | null;
	premium_status: string | null;
	/**
	 * Read back from the eero account's `consents.marketing_emails.consented`.
	 * `null` when unknown (e.g. not authenticated).
	 */
	marketing_emails_consent: boolean | null;
}

export interface LoginRequest {
	identifier: string;
}

export interface VerifyRequest {
	code: string;
}

export interface LoginResponse {
	success: boolean;
	message: string;
}

export interface VerifyResponse {
	success: boolean;
	message: string;
	preferred_network_id: string | null;
	/** False when the session was not saved and will not survive a restart. */
	session_persisted?: boolean;
}

// ============================================
// Networks
// ============================================

export interface NetworkSummary {
	id: string;
	name: string;
	status: 'online' | 'offline' | 'updating' | 'unknown' | 'green' | 'yellow' | 'red';
	guest_network_enabled: boolean;
	public_ip: string | null;
	isp_name: string | null;
}

export interface NetworkDetail extends NetworkSummary {
	device_count: number;
	eero_count: number;
	speed_test: SpeedTestResult | null;
	health: Record<string, unknown> | null;
	settings: Record<string, unknown> | null;

	// Additional info
	owner: string | null;
	display_name: string | null;
	network_customer_type: string | null;
	premium_status: string | null;
	created_at: string | null;

	// Connection
	gateway: string | null;
	wan_type: string | null;
	gateway_ip: string | null;
	connection_mode: string | null;

	// Features
	backup_internet_enabled: boolean;
	power_saving: boolean;
	sqm: boolean;
	upnp: boolean;
	thread: boolean;
	band_steering: boolean;
	wpa3: boolean;
	ipv6_upstream: boolean;
	ipv6: Record<string, unknown> | null;

	// DNS
	dns: {
		mode: string;
		parent?: { ips: string[] };
		custom?: { ips: string[] };
		caching: boolean;
	} | null;
	premium_dns: {
		dns_policies_enabled: boolean;
		dns_provider: string;
		dns_policies?: Record<string, boolean>;
	} | null;

	// Geo IP
	geo_ip: {
		countryCode: string;
		countryName: string;
		city: string;
		region: string;
		timezone: string;
		isp: string;
	} | null;

	// Updates
	updates: {
		target_firmware: string;
		update_required: boolean;
		has_update: boolean;
		can_update_now: boolean;
		last_update_started: string | null;
	} | null;

	// DHCP
	dhcp: {
		lease_time_seconds: number;
		subnet_mask: string;
		starting_address: string;
		ending_address: string;
	} | null;

	// DDNS
	ddns: {
		enabled: boolean;
		subdomain: string;
	} | null;

	// HomeKit
	homekit: {
		enabled: boolean;
		managedNetworkEnabled: boolean;
	} | null;

	// IP Settings
	ip_settings: {
		double_nat: boolean;
		public_ip: string;
	} | null;

	// Premium
	premium_details: {
		tier: string;
		payment_method: string;
		next_billing_event_date: string | null;
	} | null;

	// Integrations
	amazon_account_linked: boolean;
	alexa_skill: boolean;

	// Timestamps
	last_reboot: string | null;
}

export interface NetworkRenameRequest {
	name: string;
}

// ============================================
// Guest network password
//
// The eero cloud API never returns the raw guest password - only whether one
// is currently set - so `has_password` is the only thing this UI can ever
// show. Never display or log a submitted password after the write resolves.
// ============================================

export interface GuestNetworkStatus {
	enabled: boolean;
	name: string | null;
	has_password: boolean;
}

export interface GuestPasswordResponse {
	success: boolean;
	guest_network: GuestNetworkStatus;
}

// ============================================
// Network scan
//
// Unfixtured upstream - each entry's shape is not guaranteed, so this is
// rendered defensively via GenericRecordList rather than a typed model.
// ============================================

export interface NetworkScanResponse {
	scan: Record<string, unknown>[];
}

export interface NetworkRenameResponse {
	success: boolean;
	/**
	 * Whether the name actually changed on the eero cloud. `false` means the
	 * backend's no-op guard skipped the write entirely (the requested name
	 * matched the current one) - the settings-class contract, the
	 * same shape as `DnsUpdateResponse.changed`. A network rename is treated
	 * as a mesh reboot, so this flag is what lets the store
	 * avoid rebooting the network for nothing.
	 */
	changed: boolean;
	network_id: string;
	name: string;
}

// ============================================
// DNS Settings
//
// Editing DNS reboots every eero on the network (~5 minutes after the API
// responds), so this is intentionally its own dedicated slice rather than
// folded into NetworkDetail.settings.
// ============================================

export interface DnsFamilySettings {
	mode: 'custom' | 'automatic';
	servers: string[];
}

export interface DnsProvider {
	name: string;
	ipv4: string[];
	ipv6: string[];
}

export interface DnsSettings {
	ipv4: DnsFamilySettings;
	ipv6: DnsFamilySettings;
	caching: boolean;
	parent_ips: string[];
	providers: DnsProvider[];
}

export interface DnsFamilyUpdate {
	mode: 'custom' | 'automatic';
	servers: string[];
}

export interface DnsUpdateRequest {
	ipv4?: DnsFamilyUpdate;
	ipv6?: DnsFamilyUpdate;
	caching?: boolean;
}

export interface DnsUpdateResponse {
	success: boolean;
	changed: boolean;
	dns: DnsSettings;
}

/** Form field identifiers used for inline validation/error mapping. */
export type DnsFieldName = 'ipv4Primary' | 'ipv4Secondary' | 'ipv6Primary' | 'ipv6Secondary';

/**
 * Single normalised speed-test result shape returned by the backend.
 *
 * `run_speed_test` on eero-api v8 returns 202 with `data: null` - the result
 * itself is never in the POST response, so `POST
 * /networks/{id}/speedtest` now only kicks the test off (`{status:
 * 'started'}`); the result is fetched separately via
 * `GET /networks/{id}/speedtests?limit=1` and compared against the time the
 * test was started, because the history endpoint may still return a stale
 * (pre-test) entry for some seconds after the POST resolves.
 */
export interface SpeedTestResult {
	download_mbps: number | null;
	upload_mbps: number | null;
	latency_ms: number | null;
	timestamp: string | null;
}

/**
 * Response body for `POST /networks/{id}/speedtest` - starts, does not wait.
 *
 * `started_at` is the server's clock, not the browser's, and MUST be used as
 * the comparison baseline when polling `speedtests` for a fresh result -
 * comparing against `Date.now()` in the browser is skewed by clock drift and
 * by however long the POST itself took to round-trip.
 */
export interface SpeedTestStartResponse {
	status: 'started';
	started_at: string;
}

// ============================================
// Entitlements
//
// One call per network gates every premium-only card (insights, data usage)
// and every unverified/settings-class write control behind the
// `EERO_DASHBOARD_EXPERIMENTAL_WRITES` operator flag. `features`,
// `upsell_features` and `capabilities` element shape is undocumented upstream
// (eero-api v8.0.3) - treat elements defensively (see entitlements.ts).
// ============================================

export interface PremiumStatus {
	active: boolean | null;
	eero_plus: unknown;
	premium_dns: boolean | null;
}

export interface NetworkEntitlements {
	features: unknown[];
	upsell_features: unknown[];
	is_premium: boolean | null;
	premium_status: PremiumStatus | null;
	capabilities: unknown[];
	experimental_writes: boolean;
	/**
	 * Bug-fix follow-up (maintainer feedback, 6.0.0): the backend's `is_premium`
	 * detection can land on `null` (unknown) even for a genuinely premium
	 * network - `premium_tier`/`premium_signals` are the backend's own
	 * best-effort detail for that case, so a gated card can say what it found
	 * instead of just "unknown". Optional/defensive - not every backend
	 * revision populates them, and their element shape is otherwise
	 * undocumented upstream, same caveat as `features`/`capabilities` above.
	 */
	premium_tier?: string | null;
	premium_signals?: unknown;
}

// ============================================
// Devices
// ============================================

export interface DeviceSummary {
	id: string | null;
	url: string | null;
	mac: string | null;
	ip: string | null;
	nickname: string | null;
	hostname: string | null;
	display_name: string | null;
	manufacturer: string | null;
	model_name: string | null;
	device_type: string | null;
	connected: boolean;
	wireless: boolean;
	blocked: boolean;
	paused: boolean;
	is_guest: boolean;
	connection_type: 'wireless' | 'wired' | null;
	signal_strength: number | null;
	frequency: '2.4GHz' | '5GHz' | '6GHz' | null;
	connected_to_eero: string | null;
	last_active: string | null;
	profile_id: string | null;
	profile_name: string | null;
}

export interface DeviceDetail {
	// Core info
	id: string | null;
	url: string | null;
	mac: string | null;
	ip: string | null;
	ips: string[];
	ipv4: string | null;

	// Identification
	nickname: string | null;
	hostname: string | null;
	display_name: string | null;
	manufacturer: string | null;
	model_name: string | null;
	device_type: string | null;

	// Connection status
	connected: boolean;
	wireless: boolean;
	connection_type: string | null;

	// Status flags
	blocked: boolean;
	paused: boolean;
	is_guest: boolean;
	is_private: boolean;

	// Connectivity details
	signal_strength: number | null;
	signal_bars: number | null;
	frequency: string | null;
	frequency_mhz: number | null;
	channel: number | null;
	ssid: string | null;
	rx_bitrate: string | null;
	tx_bitrate: string | null;

	// Connected to
	connected_to_eero: string | null;
	connected_to_eero_id: string | null;
	connected_to_eero_model: string | null;

	// Profile
	profile_id: string | null;
	profile_name: string | null;

	// Timestamps
	last_active: string | null;
	first_active: string | null;

	// Network
	network_id: string | null;
	subnet_kind: string | null;
	auth: string | null;
}

export interface DeviceAction {
	success: boolean;
	device_id: string;
	action: string;
	message: string | null;
}

// ============================================
// Eeros
// ============================================

/** How an eero reaches the mesh; `unknown` when eero reports neither `wired` nor a type. */
export type BackhaulType = 'wired' | 'wireless' | 'unknown';

/** Another eero this one links to in the mesh. */
export interface MeshNeighbor {
	id: string;
	location: string | null;
}

/**
 * Backhaul and resolved mesh neighbours. `upstream_eero_id` is null on the gateway and whenever
 * the parent cannot be identified with certainty (never a guess).
 */
export interface EeroMeshFields {
	backhaul_type: BackhaulType;
	/** Band of a wireless backhaul as eero reports it, such as `6GHz`. */
	backhaul_band: string | null;
	upstream_eero_id: string | null;
	upstream_location: string | null;
	downstream_eeros: MeshNeighbor[];
}

export interface EeroSummary extends EeroMeshFields {
	id: string;
	url: string;
	serial: string;
	mac_address: string;
	model: string;
	status: 'green' | 'yellow' | 'red' | string;
	location: string | null;
	is_gateway: boolean;
	is_primary: boolean;
	connected_clients_count: number;
	firmware_version: string | null;
	ip_address: string | null;
	mesh_quality_bars: number | null;
	led_on: boolean | null;
	wired: boolean;
}

export interface SwitchPort {
	id: number;
	name: string;
	kind: 'physical' | 'lag';
	status: 'up' | 'down' | 'unknown';
	speed_mbps: number | null;
	macs: string[];
	neighbors: { chassis_mac: string | null; name: string | null; port: string | null }[];
}

export interface KnownSwitchDevice {
	mac: string;
	ip: string;
	name: string;
}

export interface UnmanagedSwitchConfig {
	id: string;
	name: string;
	port: number;
	eero_ids: string[];
	devices: KnownSwitchDevice[];
}

export interface ManagedSwitchConfig {
	id: string;
	name: string;
	host: string;
	port: number;
	unmanaged_switches: UnmanagedSwitchConfig[];
}

export interface SwitchSettings {
	network_id: string;
	revision: string;
	switches: ManagedSwitchConfig[];
}

export interface SwitchSettingsUpdate {
	revision: string;
	switches: (ManagedSwitchConfig & { community: string | null })[];
}

export interface SwitchSnapshot {
	id: string;
	name: string;
	host: string;
	status: 'online' | 'unreachable' | 'unknown';
	kind?: 'managed' | 'unmanaged';
	model: string | null;
	mac: string | null;
	observed_at: string | null;
	ports: SwitchPort[];
	warnings: string[];
	upstream_switch_id?: string | null;
	upstream_port_id?: number | null;
	eero_ids?: string[];
	known_devices?: KnownSwitchDevice[];
}

export interface DiscoveredDevice {
	ip: string;
	mac: string;
	last_seen: string;
	connected: boolean;
}

export interface DiscoveryResponse {
	status: 'disabled' | 'pending' | 'ok' | 'error' | 'stale';
	subnet: string | null;
	interval_seconds: number;
	last_scan: string | null;
	next_scan: string | null;
	warning: string | null;
	devices: DiscoveredDevice[];
}

export interface EthernetPort {
	port_name: string | null;
	interface_number: number | null;
	has_carrier: boolean | null;
	speed: string | null;
	is_wan_port: boolean | null;
	is_lte: boolean | null;
	neighbor_location: string | null;
	neighbor_port: string | null;
}

export interface EeroDetail extends EeroMeshFields {
	// Basic info
	id: string;
	url: string;
	serial: string;
	mac_address: string;
	model: string;
	model_number: string | null;
	status: 'green' | 'yellow' | 'red' | string;
	state: string | null; // ONLINE, OFFLINE, etc.
	location: string | null;

	// Role
	is_gateway: boolean;
	is_primary: boolean;

	// Connection
	wired: boolean;
	connection_type: string | null;
	mesh_quality_bars: number | null;
	ip_address: string | null;
	using_wan: boolean | null;

	// Clients
	connected_clients_count: number;
	connected_wired_clients_count: number | null;
	connected_wireless_clients_count: number | null;

	// Hardware
	firmware_version: string | null;
	os_version: string | null;
	led_on: boolean | null;
	led_brightness: number | null;

	// Performance
	uptime: number | null;
	cpu_usage: number | null;
	memory_usage: number | null;
	temperature: number | null;

	// Status
	heartbeat_ok: boolean | null;
	update_available: boolean | null;
	provides_wifi: boolean | null;
	auto_provisioned: boolean | null;
	retrograde_capable: boolean | null;

	// Timestamps
	last_heartbeat: string | null;
	last_reboot: string | null;
	joined: string | null;

	// Network info
	network_name: string | null;
	network_url: string | null;

	// WiFi
	bands: string[] | null;
	wifi_bssids: string[] | null;
	bssids_with_bands: { band: string; ethernet_address: string }[] | null;

	// Ethernet
	ethernet_addresses: string[] | null;
	ethernet_ports: EthernetPort[] | null;

	// IPv6
	ipv6_addresses: { address: string; scope: string | null; interface: string | null }[] | null;

	// Organization/ISP
	organization_name: string | null;
	organization_id: number | null;

	// Power
	power_source: string | null;
	power_saving_active: boolean | null;
}

export interface EeroAction {
	success: boolean;
	eero_id: string;
	action: string;
	message: string | null;
}

/** Response for `PUT /eeros/{id}/led/brightness` - a read-back, not an echo. */
export interface EeroLedBrightnessAction extends EeroAction {
	led_brightness: number | null;
}

/**
 * One client/eero connection reported by an eero's own `connections` link
 * (consistency pass, 2026-10-07; replaces the unfixtured `Record<string, unknown>` shape -
 * see `backend/app/routes/eeros.py::EeroConnection`). `kind` distinguishes a wirelessly
 * attached device from one reported via a physical port (`wired`); `entity_type`
 * distinguishes a client device from a mesh eero reachable through this one. Wired-only
 * fields (`port`, `is_upstream`, `negotiated_speed`) are `null` for wireless entries.
 */
export interface EeroConnection {
	id: string | null;
	url: string | null;
	mac: string | null;
	ip: string | null;
	nickname: string | null;
	hostname: string | null;
	display_name: string | null;
	connection_type: string | null;
	band: string | null;
	signal: unknown;
	last_active: string | null;
	kind: 'wireless' | 'wired' | null;
	entity_type: 'client' | 'eero' | null;
	device_type: string | null;
	port: string | null;
	is_upstream: boolean | null;
	negotiated_speed: string | null;
	location: string | null;
	model_name: string | null;
}

/**
 * An eero's client connections.
 */
export interface EeroConnectionsResponse {
	connections: EeroConnection[];
}

/**
 * Eero location rename.
 * Unverified, non-settings write - the SDK's own docstring says
 * `set_location` "has not been confirmed against a live network". Read-first
 * with a skip-when-unchanged no-op guard server-side (`changed: false`).
 */
export interface LocationUpdateRequest {
	location: string;
}

export interface LocationUpdateResponse {
	success: boolean;
	changed: boolean;
	location: string | null;
}

// ============================================
// Profiles
// ============================================

export interface ProfileDevice {
	id: string | null;
	url: string | null;
	mac: string | null;
	ip: string | null;
	nickname: string | null;
	hostname: string | null;
	display_name: string | null;
	manufacturer: string | null;
	connected: boolean;
	wireless: boolean;
	paused: boolean;
}

export interface ProfileSummary {
	id: string | null;
	url: string | null;
	name: string;
	paused: boolean;
	device_count: number;
	device_ids: string[];
	devices: ProfileDevice[];
}

export interface ProfileAction {
	success: boolean;
	profile_id: string;
	action: string;
	message: string | null;
}

export interface ProfileAssignDevicesResponse {
	success: boolean;
	profile_id: string;
	assigned_count: number;
	message: string | null;
}

export interface ProfileRemoveDevicesResponse {
	success: boolean;
	profile_id: string;
	removed_count: number;
	message: string | null;
}

export interface ProfileCreateRequest {
	name: string;
}

export interface ProfileRenameRequest {
	name: string;
}

// ============================================
// API Responses
// ============================================

/**
 * Discriminates the kind of failure a non-2xx response represents, mirroring
 * the backend's SDK exception mapping. Present only for the exception
 * classes that carry a machine-readable type; a plain 500/503/etc has none.
 */
export type ApiErrorType =
	| 'premium_required'
	| 'feature_unavailable'
	| 'experimental_disabled'
	/** 409 from `POST /networks/{id}/speedtest` - a test is already running on this network. */
	| 'speedtest_in_progress'
	/** 403 from any write missing the `X-Requested-With: eero-ui` header (see client.ts). */
	| 'csrf'
	/** 403 - the account's identity (login/verify) cannot be changed right now. */
	| 'account_identity_disabled';

export interface ApiError {
	detail: string;
	type?: ApiErrorType | string;
	/** Field name for validation failures, when the API identified one. */
	field?: string;
	/** Present on a 401; `"expired"` distinguishes a dead session from never having logged in. */
	reason?: 'expired';
}

export interface ApiResponse<T> {
	data: T | null;
	error: ApiError | null;
	loading: boolean;
}

// ============================================
// Health
// ============================================

export interface HealthStatus {
	status: string;
	/** eero-ui's own version. */
	version: string;
	eero_client_version: string;
	/**
	 * Whether `EERO_DASHBOARD_EXPERIMENTAL_WRITES` is enabled on this
	 * deployment. Replaces `exporter_version`, which no longer
	 * exists now that the embedded exporter process is gone.
	 *
	 * The UI gates its unverified and settings-class write controls on it.
	 */
	experimental_writes: boolean;
}

// ============================================
// Insights
//
// Shared shape across `GET /networks/{id}/insights`, `/devices/{id}/insights`
// and `/profiles/{id}/insights` (backend/app/routes/networks.py:2845-2915,
// re-exported by devices.py/profiles.py). Premium-gated - a 402 surfaces via
// `ApiClientError.type === 'premium_required'`.
// ============================================

/** Scope an insights/data-usage request is made against. */
export type InsightScope = 'network' | 'device' | 'profile';

export type InsightType = 'adblock' | 'blocked' | 'inspected';

export type InsightCadence = 'daily' | 'hourly';

export interface InsightValue {
	time: string | null;
	value: number | null;
}

export interface InsightSeries {
	insight_type: string | null;
	sum: number | null;
	values: InsightValue[];
}

export interface InsightsResponse {
	series: InsightSeries[];
}

// ============================================
// Data usage
//
// `values`/`raw` are intentionally loose - the upstream shape is undocumented
// beyond the common `download`/`upload` key spellings the backend normalizes
// (backend/app/routes/networks.py:2998-3033). Render defensively.
// ============================================

export type DataUsageCadence = 'daily' | 'hourly';

export interface DataUsageResponse {
	download_bytes: number | null;
	upload_bytes: number | null;
	values: Record<string, unknown>[];
	raw: Record<string, unknown>;
}

// ============================================
// Events + channel utilisation
// ============================================

export interface AppEventsResponse {
	events: Record<string, unknown>[];
}

export type ChannelUtilizationBand =
	'band_2_4GHz' | 'band_5GHz_low' | 'band_5GHz_high' | 'band_5GHz_full' | 'band_6GHz';

/** Raw dict, shape undocumented upstream - rendered defensively. */
export type ChannelUtilizationResponse = Record<string, unknown>;

// ============================================
// Members / permissions / invites
//
// Mirrors backend/app/routes/networks.py:3271-3392. `partial: true` on any of
// the three means the account received a 403 for that one call (fails soft,
// per the route docstrings) - render a muted note rather than an error.
// ============================================

export interface NetworkPermissions {
	permissions: Record<string, boolean>;
	role: string | null;
	partial: boolean;
}

export interface NetworkMember {
	name: string | null;
	role: string | null;
	status: string | null;
}

export interface NetworkMembersResponse {
	members: NetworkMember[];
	partial: boolean;
}

export interface NetworkInvite {
	id: string | null;
	role: string | null;
	status: string | null;
	created: string | null;
	expires: string | null;
}

export interface NetworkInvitesResponse {
	invites: NetworkInvite[];
	partial: boolean;
}

// ---- Members / invites writes ----
// Unverified, non-settings writes. `promote_member`/`remove_admin`
// are NOT wired to any control this pass - `NetworkMember` (above) carries
// no id (allowlisted server-side to name/role/status only), so there is no
// non-secret handle to promote/demote a specific member by. `createInvite`/
// `updateInvite`/`deleteInvite`/`cancelPendingAdmin` need no such id (invites
// carry their own `id`; cancel-pending-admin is network-scoped).

export interface InviteCreateRequest {
	role: 'owner' | 'admin';
}

export interface InviteCreateResponse {
	success: boolean;
	role: string | null;
}

export interface InviteUpdateRequest {
	nickname: string;
}

// ============================================
// Profile schedules
//
// Mirrors backend/app/routes/profiles.py `ScheduleSummary`. Unverified,
// non-settings writes - create/update/delete/clear/bedtime all sit
// behind `EERO_DASHBOARD_EXPERIMENTAL_WRITES`; the list itself is a
// verified read and is never gated.
// ============================================

export interface ProfileSchedule {
	id: string | null;
	name: string | null;
	days: string[];
	start: string | null;
	end: string | null;
	enabled: boolean;
}

export interface ScheduleCreateRequest {
	name: string;
	days: string[];
	start: string;
	end: string;
	enabled?: boolean;
}

export interface ScheduleUpdateRequest {
	name?: string;
	days?: string[];
	start?: string;
	end?: string;
	enabled?: boolean;
}

export interface BedtimeCreateRequest {
	start_time: string;
	end_time: string;
	days?: string[];
}

export interface ClearSchedulesResponse {
	success: boolean;
	deleted_count: number;
}

// ============================================
// Backup internet
//
// Mirrors backend/app/routes/networks.py:3400-3507. Plus-gated; each field is
// fetched independently server-side and fails soft to `null`/`[]`.
// ============================================

export interface BackupInternetStatus {
	enabled: boolean | null;
	cellular_usage: Record<string, unknown> | null;
	cellular_events: Record<string, unknown>[] | null;
}

/**
 * Backup-internet toggle.
 * Unverified, non-settings write, Plus-gated; read-first with a
 * skip-when-unchanged no-op guard server-side (`changed: false`).
 */
export interface BackupInternetToggleResponse {
	success: boolean;
	changed: boolean;
	enabled: boolean | null;
}

export interface BackupAccessPoint {
	id: string | null;
	ssid: string | null;
	uuid: string | null;
	priority: number | null;
	enabled: boolean | null;
	status: string | null;
	connectivity: unknown;
}

export interface BackupAccessPointsResponse {
	access_points: BackupAccessPoint[];
}

// ============================================
// Security / WAN
//
// Mirrors backend/app/routes/networks.py:3515-3692. Every field on
// `SecuritySettingsResponse` is fetched from its own SDK call server-side and
// fails soft to `null` independently, so a single missing source never blanks
// the whole card.
// ============================================

export interface ThreadSummary {
	enabled: boolean | null;
	name: string | null;
	channel: number | null;
	pan_id: string | null;
}

export interface SecuritySettingsResponse {
	wpa3: boolean | null;
	band_steering: boolean | null;
	upnp: boolean | null;
	ipv6: unknown;
	wpa3_per_band: Record<string, unknown> | null;
	fast_transition: Record<string, unknown> | null;
	sqm: boolean | null;
	thread: ThreadSummary | null;
	updates: Record<string, unknown> | null;
	/**
	 * R1: not yet declared on `SecuritySettingsResponse` in
	 * backend/app/routes/networks.py (the `GET /{network_id}/security` handler only returns the
	 * fields above) - the write side (`PUT /{network_id}/passpoint`) reads it straight off the
	 * raw network envelope instead. Typed here (optional) so `SecurityWanCard.svelte` reads it
	 * without an `as unknown as` cast; it will read as `undefined` until the backend model
	 * gains the field.
	 */
	passpoint?: boolean;
	/**
	 * Network-level IPv6 upstream on/off (derived from `ipv6_upstream` server-side), distinct
	 * from `ipv6` which stays the name-server mode/custom envelope. Optional/nullable so a
	 * backend that hasn't shipped the field yet degrades to "Unknown" in the UI rather than a
	 * cast failure (consistency pass, 2026-10-07).
	 */
	ipv6_enabled?: boolean | null;
}

export interface NetworkSubnetsResponse {
	subnets: Record<string, unknown>[];
}

export interface MultiStaticIpResponse {
	configured: boolean;
	config: Record<string, unknown> | null;
}

export interface AdvancedNetworkSettings {
	/**
	 * Normalized server-side to `{mode, starting_address, ending_address, subnet_mask,
	 * subnet_ip, lease_time_seconds}`; `mode` may read back as `"custom"`, `"manual"` or
	 * `"automatic"` depending on backend version (consistency pass, 2026-10-07) - parse
	 * defensively via `dhcp-form.ts::dhcpModeFromApi`, never compare the raw string directly.
	 */
	dhcp: Record<string, unknown> | null;
	/** May read back upper- or lower-case (`"NAT"`/`"nat"`, `"BRIDGE"`/`"bridge"`) - compare case-insensitively. */
	connection_mode: string | null;
	power_saving: unknown;
	ddns: unknown;
	/**
	 * R1: same gap as `SecuritySettingsResponse.passpoint` - `AdvancedNetworkSettings` in
	 * backend/app/routes/networks.py (the `GET /{network_id}/advanced` handler) does not declare
	 * `nat_port_randomization`, `mlo_mode` or `proxied_nodes_enabled` yet; their write endpoints
	 * (`update_nat_port_randomization`, `update_mlo_mode`) read the raw network envelope directly
	 * for the no-op guard rather than through this model. Typed here (optional) so
	 * `SecurityWanCard.svelte` reads them without an `as unknown as` cast; they will read as
	 * `undefined`/`null` until the backend model is extended to include them.
	 */
	nat_port_randomization?: boolean;
	mlo_mode?: 'disabled' | 'single' | 'multi' | null;
	proxied_nodes_enabled?: boolean;
	/**
	 * `temporary_flags.hide_5g` - true while 5 GHz is hidden. `null` only when the
	 * envelope carries no `temporary_flags` object at all (state unknown).
	 */
	hide_5g?: boolean | null;
	/** When the cloud will clear the hide-5 GHz flag on its own, if reported. */
	hide_5g_expiration?: string | null;
}

/**
 * DDNS toggle. Unverified,
 * non-settings write; no dedicated getter exists, so the backend's
 * no-op guard reads the network envelope's own `ddns` field - same
 * `changed: false` shape as `BackupInternetToggleResponse`.
 */
export interface DdnsUpdateRequest {
	enabled: boolean;
}

export interface DdnsUpdateResultResponse {
	success: boolean;
	changed: boolean;
	ddns: unknown;
}

// ============================================
// Notifications
//
// Mirrors backend/app/routes/networks.py:3924-3987. Editing `settings` is
// gated behind `EERO_DASHBOARD_EXPERIMENTAL_WRITES`.
// ============================================

export interface NetworkNotificationsResponse {
	settings: Record<string, boolean>;
	has_unread: boolean | null;
}

export interface NotificationHistoryResponse {
	history: Record<string, unknown>[];
}

/**
 * Notification settings write.
 * Unverified, non-settings write; the backend validates every key in
 * `settings` against the network's *current* setting keys and merges rather
 * than replacing wholesale - callers always send the full map read-first
 * from the store. Unlike `DdnsUpdateResultResponse`/`BackupInternetToggleResponse`,
 * this response carries no top-level `changed` flag; the caller detects a
 * no-op by comparing the requested keys against what it already had.
 */
export interface NotificationSettingsUpdateRequest {
	settings: Record<string, boolean>;
}

// ============================================
// Backup access points writes
//
// Mirrors backend/app/routes/networks.py:4276-4521. Unverified, non-settings
// writes; the AP's own password is write-only through this API - it is
// accepted on create/update but never echoed back in `BackupAccessPoint`.
// ============================================

export interface BackupAccessPointCreateRequest {
	ssid: string;
	password: string;
	uuid?: string | null;
}

export interface BackupAccessPointUpdateRequest {
	ssid?: string | null;
	password?: string | null;
	enabled?: boolean | null;
}

export interface BackupAccessPointOrderRequest {
	order: string[];
}

/**
 * One SSID reported by backup-AP discovery or a connectivity check
 * (`DiscoveredBackupSsid` server-side). Allowlisted - never a password/PSK.
 */
export interface DiscoveredBackupSsid {
	ssid: string | null;
	uuid: string | null;
	status: string | null;
	connectivity: unknown;
	signal: unknown;
	timestamp: string | null;
}

export interface BackupSsidDiscoveryResponse {
	ssids: DiscoveredBackupSsid[];
}

// ============================================
// Node/port actions
//
// Mirrors backend/app/routes/eeros.py:704-895. Unverified, non-settings
// writes; `PORT_ACTIONS`/`NODE_ACTIONS` mirror the backend's own
// allowlists so an invalid action is rejected client-side before any request.
// ============================================

export const NODE_ACTIONS = ['POWER_CYCLE_ALL_PORTS', 'POWER_CYCLE_ALL_PORTS_AND_REBOOT'] as const;
export type NodeAction = (typeof NODE_ACTIONS)[number];

export const PORT_ACTIONS = [
	'ENABLE_DATA',
	'DISABLE_DATA',
	'ENABLE_POE',
	'DISABLE_POE',
	'ENABLE_PORT',
	'DISABLE_PORT',
	'RESTART_POWER',
	'ENABLE_PORT_SECURITY',
	'DISABLE_PORT_SECURITY'
] as const;
export type PortAction = (typeof PORT_ACTIONS)[number];

export interface NodeActionRequest {
	action: NodeAction;
}

export interface NodeActionResponse {
	success: boolean;
	eero_id: string;
	action: string;
	reboots_node: boolean;
}

export interface PortActionRequest {
	action: PortAction;
}

export interface PortActionResponse {
	success: boolean;
	eero_id: string;
	port_number: string;
	action: string;
}

// ============================================
// Thread write
//
// Mirrors backend/app/routes/networks.py:3819-3920. Unverified, non-settings
// write; read-compare-skip discipline via `get_thread` - the SDK's own
// docstring says the write "has not been confirmed against a live network".
// ============================================

export interface ThreadUpdateRequest {
	enabled: boolean;
	enable_credential_syncing?: boolean | null;
}

export interface ThreadUpdateResponse {
	success: boolean;
	changed: boolean;
	thread: ThreadSummary | null;
}

// ============================================
// Forwards and reservations
//
// Mirrors backend/app/routes/networks.py:4524-4943. Unverified, non-settings
// writes; client-side validation mirrors the backend's own checks
// (ports 1-65535, private IPv4, lowercase colon-separated MAC).
// ============================================

export interface ForwardSummary {
	id: string | null;
	client_port: number | null;
	gateway_port: number | null;
	ip: string | null;
	protocol: string | null;
	description: string | null;
	enabled: boolean;
}

export interface ForwardsResponse {
	forwards: ForwardSummary[];
}

export interface ForwardCreateRequest {
	client_port: number;
	gateway_port: number;
	ip: string;
	protocol: 'tcp' | 'udp' | 'both';
	description?: string | null;
	enabled?: boolean;
}

export interface ForwardUpdateRequest {
	client_port?: number;
	gateway_port?: number;
	ip?: string;
	protocol?: 'tcp' | 'udp' | 'both';
	description?: string | null;
	enabled?: boolean;
}

export interface ReservationSummary {
	id: string | null;
	ip: string | null;
	mac: string | null;
	description: string | null;
	public_static_ip: string | null;
}

export interface ReservationsResponse {
	reservations: ReservationSummary[];
}

export interface ReservationCreateRequest {
	ip: string;
	mac: string;
	description?: string | null;
	public_static_ip?: string | null;
}

export interface ReservationUpdateRequest {
	ip?: string;
	mac?: string;
	description?: string | null;
	public_static_ip?: string | null;
}

// ============================================
// Account profile
//
// Every write here is unverified, non-settings. The name/consents
// writes are gated on `EERO_DASHBOARD_EXPERIMENTAL_WRITES`; email/phone and
// their `/verify` counterparts are gated on THAT flag AND
// `EERO_DASHBOARD_ACCOUNT_IDENTITY_WRITES` independently (backend/app/
// routes/account.py) - the frontend surfaces the second gate only via the
// `account_identity_disabled` `ApiClientError.type` on the response, there is
// no separate entitlement flag for it (decision: one eero-ui session is the
// whole eero account, lessons-learned.md).
// ============================================

/** Response for every account-profile write - never echoes the submitted value. */
export interface AccountActionResponse {
	success: boolean;
}

export interface AccountNameRequest {
	name: string;
}

export interface AccountEmailRequest {
	email: string;
}

export interface AccountPhoneRequest {
	phone: string;
}

export interface VerificationCodeRequest {
	code: string;
}

export interface AccountConsentsRequest {
	marketing_emails: boolean;
}

/** SMS country-code catalogue element shape is undocumented upstream - kept as a bare record. */
export interface SmsCountriesResponse {
	countries: Record<string, unknown>[];
}

// ============================================
// Content filter / blocked applications. Premium (Plus/Secure) - a 402 surfaces via
// `ApiClientError.type === 'premium_required'`. Every write is unverified,
// non-settings, gated on `EERO_DASHBOARD_EXPERIMENTAL_WRITES`.
// List element shapes are undocumented upstream and rendered defensively.
// ============================================

export interface ContentFilterResponse {
	allowed_list: unknown[];
	blocked_list: unknown[];
}

export interface DomainRequest {
	domain: string;
	add_cname?: boolean;
}

export interface DomainForProfilesRequest {
	domain: string;
	profiles: string[];
	override?: boolean;
	add_cname?: boolean;
}

export interface DomainBlockForProfilesRequest {
	domain: string;
	profiles: string[];
	override?: boolean;
}

export interface BlockedApplicationsResponse {
	applications: unknown[];
}

export interface SetBlockedApplicationsRequest {
	applications: string[];
}

// ============================================
// Profile content categories (eero-api 8.5.x PROFILE_CONTENT_FILTER_FLAGS)
//
// Mirrors backend `GET /profiles/{id}/dns-policies` (ungated read) and
// `PUT /profiles/{id}/content-filters` (experimental-writes gated, 409
// `dns_policies_disabled` when the network's DNS policies are not enabled).
// The write is unverified and uncharacterised - `applied` reports whether the
// read-back actually shows the requested change.
// ============================================

export const PROFILE_CONTENT_FILTER_FLAGS = [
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
] as const;

export type ProfileContentFilterFlag = (typeof PROFILE_CONTENT_FILTER_FLAGS)[number];

export type ProfileContentFilters = Record<ProfileContentFilterFlag, boolean | null>;

export interface ProfileDnsPolicies {
	profile_id: string;
	filters: ProfileContentFilters;
	is_content_filters_set: boolean | null;
	dns_policies_enabled: boolean | null;
	capable: boolean | null;
	available_flags: ProfileContentFilterFlag[];
}

export interface SetProfileContentFiltersRequest {
	filters: Partial<Record<ProfileContentFilterFlag, boolean>>;
}

export interface SetProfileContentFiltersResponse {
	success: boolean;
	changed: boolean;
	applied: boolean;
	filters: ProfileContentFilters;
}

// ============================================
// Settings-class write controls
//
// Mirrors backend/app/routes/networks.py (SQM/DHCP/connection-mode/NAT
// randomization/WPA3/security-envelope/MLO/fast-transition/passpoint/
// proxied-nodes/power-saving/subnets/multistaticip/secondary-wan/updates
// apply/network password) and backend/app/routes/devices.py
// (secondary-wan-access). Every one of these is treated as rebooting the
// whole mesh (`reboot_expected: true`, except network password which is
// `false` with `disconnects_clients: true`) and is gated behind
// `EERO_DASHBOARD_EXPERIMENTAL_WRITES`. `changed: false` means the
// backend's own no-op guard skipped the write entirely - never treat that
// as an error.
// ============================================

export interface SqmUpdateRequest {
	enabled: boolean;
}

export interface SqmUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	enabled: boolean;
}

export interface DhcpCustomLease {
	start_ip: string;
	end_ip: string;
	subnet_ip: string;
	subnet_mask: string;
}

export interface DhcpUpdateRequest {
	mode?: 'automatic' | 'manual';
	custom?: DhcpCustomLease;
}

export interface DhcpUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	dhcp: Record<string, unknown> | null;
}

export interface ConnectionModeUpdateRequest {
	mode: 'BRIDGE' | 'NAT';
	acknowledge_disables_routing?: boolean;
}

export interface ConnectionModeUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	mode: string | null;
	disables_dhcp_nat: boolean;
}

export interface NatPortRandomizationUpdateRequest {
	enabled: boolean;
}

export interface NatPortRandomizationUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	enabled: boolean;
}

export type Wpa3BandMode = 'WPA2' | 'WPA2_WPA3' | 'WPA3';

export interface Wpa3PerBandUpdateRequest {
	band_2_4_ghz?: Wpa3BandMode;
	band_5_ghz?: Wpa3BandMode;
}

export interface Wpa3PerBandUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	band_2_4_ghz: string | null;
	band_5_ghz: string | null;
}

/** Exactly one field must be provided per request - never two settings writes in one Save. */
export interface SecurityEnvelopeUpdateRequest {
	wpa3?: boolean;
	band_steering?: boolean;
	upnp?: boolean;
	ipv6?: boolean;
}

export type SecurityEnvelopeField = 'wpa3' | 'band_steering' | 'upnp' | 'ipv6';

export interface SecurityEnvelopeUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	field: SecurityEnvelopeField;
	value: boolean;
}

export interface MloUpdateRequest {
	mode: 'disabled' | 'single' | 'multi';
}

export interface MloUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	mode: string | null;
}

export interface FastTransitionUpdateRequest {
	enabled: boolean;
}

export interface FastTransitionUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	enabled: boolean;
}

export interface PasspointUpdateRequest {
	enabled: boolean;
}

export interface PasspointUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	enabled: boolean;
}

export interface ProxiedNodesUpdateRequest {
	enabled: boolean;
}

export interface ProxiedNodesUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	enabled: boolean;
}

// ============================================
// Power saving, subnets, WAN, firmware, network password. Mirrors
// backend/app/routes/networks.py
// ~1719-2635 and backend/app/routes/devices.py:465-527.
// ============================================

/** Request body for PUT /networks/{id}/power-saving. Settings-class write. */
export interface PowerSavingUpdateRequest {
	enable?: boolean;
	schedule_enabled?: boolean;
}

export interface PowerSavingUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	enable: boolean | null;
	schedule_enabled: boolean | null;
}

/**
 * Power-saving schedules are NOT settings-class - their own
 * sub-resource with no documented reboot behaviour. Unverified,
 * non-settings writes, gated on `EERO_DASHBOARD_EXPERIMENTAL_WRITES`.
 */
export interface PowerSavingSchedule {
	[key: string]: unknown;
	id?: string;
	name?: string;
	days?: string[];
	start_time?: string;
	end_time?: string;
	enabled?: boolean;
}

export interface PowerSavingSchedulesResponse {
	schedules: PowerSavingSchedule[];
}

export interface PowerSavingScheduleCreateRequest {
	name: string;
	days: string[];
	start_time: string;
	end_time: string;
	enabled?: boolean;
}

export interface PowerSavingScheduleUpdateRequest {
	name?: string;
	days?: string[];
	start_time?: string;
	end_time?: string;
	enabled?: boolean;
}

export interface PowerSavingScheduleActionResponse {
	success: boolean;
	schedule: PowerSavingSchedule | null;
}

/**
 * Request body for PUT /networks/{id}/subnets. Field names mirror
 * `eero.api.subnets`'s declared `SubnetConfig` fields exactly. `password` is
 * write-only - never echoed back by the backend.
 */
export interface SubnetConfigRequest {
	subnet_type: string;
	subnet_id?: string;
	subnet_kind?: string;
	dedicated_subnet?: boolean;
	enabled?: boolean;
	open_network?: boolean;
	name?: string;
	password?: string;
	rate_limit_pct?: number;
	wan_access?: boolean;
}

export interface SubnetConfigResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	subnet: Record<string, unknown> | null;
}

export interface MultiStaticIpSettings {
	router_ip: string;
	subnet_ip: string;
	subnet_mask: string;
}

export interface MultiStaticIpNatPortForwarding {
	subnet_ip_start: string;
	subnet_ip_end: string;
}

/** Request body for PUT /networks/{id}/multistaticip. Settings-class write. */
export interface MultiStaticIpUpdateRequest {
	enabled: boolean;
	type?: 'P';
	multistaticip_settings?: MultiStaticIpSettings;
	multistaticip_settings_nat_portfwd?: MultiStaticIpNatPortForwarding;
}

export interface MultiStaticIpUpdateResultResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	config: Record<string, unknown> | null;
}

export interface SecondaryWanDeviceEntry {
	mac: string;
	secondary_wan_deny_access: boolean;
}

/** Request body for PUT /networks/{id}/secondary-wan. Settings-class write, bulk. */
export interface SecondaryWanConfigRequest {
	devices: SecondaryWanDeviceEntry[];
}

export interface SecondaryWanConfigResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	config: Record<string, unknown> | null;
}

/** Per-device secondary-WAN toggle: PUT /devices/{id}/secondary-wan-access. */
export interface DeviceSecondaryWanAccessRequest {
	deny: boolean;
}

export interface DeviceSecondaryWanAccessResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	deny: boolean;
}

/**
 * POST /networks/{id}/updates/apply. Reboot-class - `scope: "all_nodes"`
 * always, every node restarts.
 */
export interface NetworkUpdateApplyResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	scope: string;
}

/**
 * PUT /networks/{id}/updates/preferred-hour. Moves when future firmware
 * updates apply (0-23, network timezone) - nothing restarts.
 */
export interface PreferredUpdateHourResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	hour: number;
}

/**
 * PUT /networks/{id}/hide-5g. A temporary flag the cloud expires on its own;
 * no reboot, but every 5 GHz client disconnects while it takes effect.
 */
export interface Hide5gUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	disconnects_clients: boolean;
	enabled: boolean;
}

/** Request body for PUT /networks/{id}/password. Never logged, never echoed. */
export interface NetworkPasswordUpdateRequest {
	password: string;
}

export interface NetworkPasswordUpdateResponse {
	success: boolean;
	changed: boolean;
	reboot_expected: boolean;
	disconnects_clients: boolean;
	open_network: boolean;
}

/** Request body for DELETE /networks/{id}/password. Opens the network. */
export interface NetworkPasswordClearRequest {
	confirm_open_network: true;
}

// ============================================
// Device roaming events (eero-ui#431): GET /metrics/roaming
// ============================================

export type RoamingEventType = 'move' | 'disconnect' | 'reconnect';

export type RoamingRange = '1h' | '6h' | '24h' | '7d';

/** A from/to eero node reference on a roaming event. `eero_id` is null for a removed node. */
export interface RoamingNode {
	name: string;
	eero_id: string | null;
}

export interface RoamingEvent {
	/** First sample in the new state. */
	timestamp: string;
	/** Last sample in the old state. */
	previous_seen: string;
	device_id: string;
	device_name: string;
	mac: string | null;
	event_type: RoamingEventType;
	/** Null for a `reconnect` event. */
	from_node: RoamingNode | null;
	/** Null for a `disconnect` event. */
	to_node: RoamingNode | null;
}

export interface RoamingTopRoamer {
	device_id: string;
	device_name: string;
	moves: number;
}

export interface RoamingResponse {
	network_id: string;
	range: RoamingRange;
	/** Epoch seconds. */
	start: number;
	/** Epoch seconds. */
	end: number;
	resolution_seconds: number;
	total_events: number;
	/** `true` when `total_events` exceeds the number of `events` returned (capped at 500). */
	truncated: boolean;
	/** Newest first. */
	events: RoamingEvent[];
	/** Up to 5, by move count. */
	top_roamers: RoamingTopRoamer[];
}

// ============================================
// WAN throughput (eero-ui#458): GET /metrics/network/wan
// ============================================

export type WanThroughputRange = '1h' | '6h' | '24h' | '7d';

/** Raw backend response. Both series are `null` when the feature is disabled server-side. */
export interface WanThroughputResponse {
	enabled: boolean;
	download: MetricsResponse | null;
	upload: MetricsResponse | null;
}

/** Download/upload in Mbps; an absent series is `[]`, never zero-filled. */
export interface WanThroughputSeries {
	download: TimeSeriesPoint[];
	upload: TimeSeriesPoint[];
}

export interface WanThroughputResult extends WanThroughputSeries {
	enabled: boolean;
}
