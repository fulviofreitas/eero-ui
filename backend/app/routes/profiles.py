"""Profile routes for the Eero Dashboard."""

import logging
import re
from typing import Any

from eero import EeroClient
from eero.api.dns_policies import PROFILE_CONTENT_FILTER_FLAGS
from eero.api.schedule import ALL_DAYS
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, StrictBool, field_validator

from .._coercion import coerce_bool
from ..deps import (
    get_network_id,
    require_auth,
    require_experimental_writes,
    validate_request_path_ids,
)
from ..transformers import (
    InvalidIdentifierError,
    check_success,
    extract_data,
    extract_id_from_url,
    extract_list,
    is_unsafe_short_text,
    normalize_profile,
    validate_path_id,
)
from .auth import limiter
from .networks import InsightsResponse, normalize_insights, validate_insight_params

router = APIRouter(dependencies=[Depends(validate_request_path_ids)])
_LOGGER = logging.getLogger(__name__)


class ProfileDevice(BaseModel):
    """Device info from profile."""

    id: str | None = None
    url: str | None = None
    mac: str | None = None
    nickname: str | None = None
    hostname: str | None = None
    display_name: str | None = None
    manufacturer: str | None = None
    connected: bool = False
    wireless: bool = False
    paused: bool = False

    model_config = ConfigDict(extra="ignore")


class ProfileSummary(BaseModel):
    """Summary of a profile."""

    id: str | None = None
    url: str | None = None
    name: str
    paused: bool = False
    device_count: int = 0
    device_ids: list[str] = []
    devices: list[ProfileDevice] = []

    model_config = ConfigDict(extra="ignore")


class ProfileAction(BaseModel):
    """Response for profile action endpoints."""

    success: bool
    profile_id: str
    action: str
    message: str | None = None


class ProfileCreateRequest(BaseModel):
    """Request body for creating a profile."""

    name: str

    model_config = ConfigDict(extra="ignore")


class ProfileRenameRequest(BaseModel):
    """Request body for renaming a profile."""

    name: str

    model_config = ConfigDict(extra="ignore")


@router.get("", response_model=list[ProfileSummary])
async def list_profiles(
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
    refresh: bool = Query(False, description="Force cache refresh"),
) -> list[ProfileSummary]:
    """Get list of all profiles on the network."""
    raw_response = await client.get_profiles(network_id, refresh_cache=refresh)
    raw_profiles = extract_list(raw_response, "profiles")

    result = []
    for raw_profile in raw_profiles:
        profile = normalize_profile(raw_profile)

        # Convert devices to ProfileDevice
        profile_devices = [
            ProfileDevice(
                id=dev.get("id"),
                url=dev.get("url"),
                mac=dev.get("mac"),
                nickname=dev.get("nickname"),
                hostname=dev.get("hostname"),
                display_name=dev.get("display_name"),
                manufacturer=dev.get("manufacturer"),
                connected=dev.get("connected", False),
                wireless=dev.get("wireless", False),
                paused=dev.get("paused", False),
            )
            for dev in profile.get("devices", [])
        ]

        _LOGGER.debug(
            "Profile %s: %d devices", profile.get("name"), len(profile_devices)
        )

        result.append(
            ProfileSummary(
                id=profile.get("id"),
                url=profile.get("url"),
                name=profile.get("name") or "",
                paused=profile.get("paused", False),
                device_count=profile.get("device_count", 0),
                device_ids=profile.get("device_ids", []),
                devices=profile_devices,
            )
        )

    return result


@router.get("/{profile_id}", response_model=ProfileSummary)
async def get_profile(
    profile_id: str,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
    refresh: bool = Query(False, description="Force cache refresh"),
) -> ProfileSummary:
    """Get detailed information about a specific profile."""
    raw_response = await client.get_profile(
        profile_id, network_id, refresh_cache=refresh
    )
    profile = normalize_profile(extract_data(raw_response))

    # Convert devices to ProfileDevice
    profile_devices = [
        ProfileDevice(
            id=dev.get("id"),
            url=dev.get("url"),
            mac=dev.get("mac"),
            nickname=dev.get("nickname"),
            hostname=dev.get("hostname"),
            display_name=dev.get("display_name"),
            manufacturer=dev.get("manufacturer"),
            connected=dev.get("connected", False),
            wireless=dev.get("wireless", False),
            paused=dev.get("paused", False),
        )
        for dev in profile.get("devices", [])
    ]

    _LOGGER.debug("Profile %s: %d devices", profile.get("name"), len(profile_devices))

    return ProfileSummary(
        id=profile.get("id"),
        url=profile.get("url"),
        name=profile.get("name") or "",
        paused=profile.get("paused", False),
        device_count=profile.get("device_count", 0),
        device_ids=profile.get("device_ids", []),
        devices=profile_devices,
    )


@router.post(
    "/{profile_id}/pause",
    response_model=ProfileAction,
    dependencies=[Depends(require_experimental_writes)],
)
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def pause_profile(
    request: Request,
    profile_id: str,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> ProfileAction:
    """Pause internet access for all devices in a profile."""
    raw_result = await client.pause_profile(
        profile_id, paused=True, network_id=network_id
    )
    success = check_success(raw_result)
    return ProfileAction(
        success=success,
        profile_id=profile_id,
        action="pause",
        message=(
            "Internet access paused for this profile."
            if success
            else "Failed to pause profile."
        ),
    )


@router.post(
    "/{profile_id}/unpause",
    response_model=ProfileAction,
    dependencies=[Depends(require_experimental_writes)],
)
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def unpause_profile(
    request: Request,
    profile_id: str,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> ProfileAction:
    """Resume internet access for all devices in a profile."""
    raw_result = await client.pause_profile(
        profile_id, paused=False, network_id=network_id
    )
    success = check_success(raw_result)
    return ProfileAction(
        success=success,
        profile_id=profile_id,
        action="unpause",
        message=(
            "Internet access resumed for this profile."
            if success
            else "Failed to unpause profile."
        ),
    )


@router.post(
    "",
    response_model=ProfileSummary,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_experimental_writes)],
)
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def create_profile(
    request: Request,
    body: ProfileCreateRequest,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> ProfileSummary:
    """Create a new profile on the network."""
    if not body.name.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Profile name cannot be empty",
        )
    # v8 made create_profile's network_id keyword-only (§ 1.6): a
    # positional second argument now raises TypeError, not an EeroException.
    raw_response = await client.create_profile(body.name.strip(), network_id=network_id)
    profile = normalize_profile(extract_data(raw_response))

    profile_devices = [
        ProfileDevice(
            id=dev.get("id"),
            url=dev.get("url"),
            mac=dev.get("mac"),
            nickname=dev.get("nickname"),
            hostname=dev.get("hostname"),
            display_name=dev.get("display_name"),
            manufacturer=dev.get("manufacturer"),
            connected=dev.get("connected", False),
            wireless=dev.get("wireless", False),
            paused=dev.get("paused", False),
        )
        for dev in profile.get("devices", [])
    ]

    return ProfileSummary(
        id=profile.get("id"),
        url=profile.get("url"),
        name=profile.get("name") or "",
        paused=profile.get("paused", False),
        device_count=profile.get("device_count", 0),
        device_ids=profile.get("device_ids", []),
        devices=profile_devices,
    )


@router.patch(
    "/{profile_id}",
    response_model=ProfileSummary,
    dependencies=[Depends(require_experimental_writes)],
)
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def rename_profile(
    request: Request,
    profile_id: str,
    body: ProfileRenameRequest,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> ProfileSummary:
    """Rename an existing profile."""
    if not body.name.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Profile name cannot be empty",
        )
    raw_response = await client.rename_profile(
        profile_id, body.name.strip(), network_id=network_id
    )
    profile = normalize_profile(extract_data(raw_response))

    profile_devices = [
        ProfileDevice(
            id=dev.get("id"),
            url=dev.get("url"),
            mac=dev.get("mac"),
            nickname=dev.get("nickname"),
            hostname=dev.get("hostname"),
            display_name=dev.get("display_name"),
            manufacturer=dev.get("manufacturer"),
            connected=dev.get("connected", False),
            wireless=dev.get("wireless", False),
            paused=dev.get("paused", False),
        )
        for dev in profile.get("devices", [])
    ]

    return ProfileSummary(
        id=profile.get("id"),
        url=profile.get("url"),
        name=profile.get("name") or "",
        paused=profile.get("paused", False),
        device_count=profile.get("device_count", 0),
        device_ids=profile.get("device_ids", []),
        devices=profile_devices,
    )


class AssignDevicesRequest(BaseModel):
    """Request body for assigning devices to a profile."""

    device_ids: list[str]

    model_config = ConfigDict(extra="ignore")


class AssignDevicesResponse(BaseModel):
    """Response for assign-devices endpoint."""

    success: bool
    profile_id: str
    assigned_count: int
    message: str | None = None


@router.post(
    "/{profile_id}/assign-devices",
    response_model=AssignDevicesResponse,
    dependencies=[Depends(require_experimental_writes)],
)
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def assign_devices_to_profile(
    request: Request,
    profile_id: str,
    body: AssignDevicesRequest,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> AssignDevicesResponse:
    """Assign devices to a profile by merging with the existing device list.

    This endpoint performs a single set_profile_devices call with the
    union of currently-assigned devices and the requested device IDs,
    preventing overwrites caused by multiple per-device calls.
    """
    from ..transformers import normalize_device

    # --- Step 1: Build a map of device_id -> device_url from the network ---
    raw_devices_resp = await client.get_devices(network_id)
    raw_devices = extract_list(raw_devices_resp, "devices")
    device_url_map: dict[str, str] = {}
    for raw_dev in raw_devices:
        normalized = normalize_device(raw_dev)
        dev_id = normalized.get("id")
        dev_url = normalized.get("url")
        if dev_id and dev_url:
            device_url_map[dev_id] = dev_url

    # Resolve requested device IDs to URLs; skip unresolvable ones
    selected_urls: set[str] = set()
    for dev_id in body.device_ids:
        url = device_url_map.get(dev_id)
        if url:
            selected_urls.add(url)
        else:
            _LOGGER.warning(
                "Device ID %s not found in network %s — skipping",
                dev_id,
                network_id,
            )

    # --- Step 2: Fetch the profile's current device URLs ---
    raw_profile_resp = await client.get_profile_devices(profile_id, network_id)
    profile_data = extract_data(raw_profile_resp)
    current_devices_raw = profile_data.get("devices", [])
    if isinstance(current_devices_raw, dict):
        current_devices_raw = current_devices_raw.get("data", [])

    current_urls: set[str] = set()
    for entry in current_devices_raw if isinstance(current_devices_raw, list) else []:
        # Entry may be {"url": "..."} or a plain string
        if isinstance(entry, dict):
            url = entry.get("url")
        elif isinstance(entry, str):
            url = entry
        else:
            url = None
        if url:
            current_urls.add(url)

    # --- Step 3: Merge and call set_profile_devices ONCE ---
    final_urls = list(current_urls | selected_urls)
    await client.set_profile_devices(profile_id, final_urls, network_id=network_id)

    assigned_count = len(selected_urls)
    _LOGGER.info(
        "Assigned %d device(s) to profile %s (total after merge: %d)",
        assigned_count,
        profile_id,
        len(final_urls),
    )

    return AssignDevicesResponse(
        success=True,
        profile_id=profile_id,
        assigned_count=assigned_count,
        message=f"Successfully assigned {assigned_count} device(s) to profile.",
    )


@router.delete(
    "/{profile_id}",
    response_model=ProfileAction,
    dependencies=[Depends(require_experimental_writes)],
)
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def delete_profile(
    request: Request,
    profile_id: str,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> ProfileAction:
    """Delete a profile from the network. Devices assigned to this profile will become unassigned."""
    raw_result = await client.delete_profile(profile_id, network_id=network_id)
    success = check_success(raw_result)
    return ProfileAction(
        success=success,
        profile_id=profile_id,
        action="delete",
        message=(
            "Profile deleted. Assigned devices are now unassigned."
            if success
            else "Failed to delete profile."
        ),
    )


@router.get("/{profile_id}/insights", response_model=InsightsResponse)
async def get_profile_insights_route(
    profile_id: str,
    start: str = Query(..., description="ISO-8601 window start"),
    end: str = Query(..., description="ISO-8601 window end"),
    insight_type: str = Query(..., description="adblock | blocked | inspected"),
    cadence: str = Query("daily", description="daily | hourly"),
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> InsightsResponse:
    """Query a single profile's insights time series. Premium-gated."""
    validate_insight_params(start, end, insight_type, cadence)
    raw = await client.get_profile_insights(
        profile_id,
        network_id=network_id,
        start=start,
        end=end,
        cadence=cadence,
        insight_type=insight_type,
    )
    return normalize_insights(raw)


# ---------------------------------------------------------------------------
# Profile schedules (phase-6.0-revamp.md WP7, family 1).
#
# Verification status (eero-api 8.4.4, #213): create, delete, clear-all and
# bedtime are live-verified upstream, so those routes are always available
# (not behind ``require_experimental_writes``); update is still
# uncharacterised upstream (the SDK logs a WARNING) and stays gated.
#
# SDK shape facts that drive this section (eero-api 8.5.2):
#   * ``get_schedules`` reads the profile's ``schedule`` array; entries have a
#     ``url`` but no ``id`` (the id is the url's last segment).
#   * ``create_schedule`` / ``enable_bedtime`` / ``update_schedule`` return the
#     whole PROFILE envelope, never the schedule. The routes therefore never
#     parse the write result as a schedule: they re-read ``get_schedules``.
#   * ``update_schedule`` / ``delete_schedule`` refuse anything whose self url
#     is not ``.../profiles/<p>/schedules/<s>``, so every write route
#     resolves the path parameter to the raw entry via ``_find_raw_schedule``.
# ---------------------------------------------------------------------------

#: Canonical (capitalised) weekday names - the SDK's own ``ALL_DAYS``. The
#: API 400s on lowercase, so input of any case is normalised to these.
SCHEDULE_DAYS = ALL_DAYS

_DAYS_BY_LOWER = {day.lower(): day for day in ALL_DAYS}

_TIME_RE = re.compile(r"([01]\d|2[0-3]):[0-5]\d")

_SCHEDULE_NAME_MAX_LEN = 64

#: A schedule's own url: ``.../profiles/<profile>/schedules/<schedule>``.
_SCHEDULE_URL_RE = re.compile(r"/profiles/[^/]+/schedules/[^/]+/?$")


def _validate_id_list(
    values: list[str], field_name: str, *, max_items: int = 100
) -> None:
    """Cap a caller-supplied list of identifiers and validate each entry.

    Security review, 2026-09-24 (L2): mirrors ``routes/networks.py``'s
    helper of the same name - bounds every list body this backend forwards
    unchanged (here, ``applications``) so a caller cannot submit an
    unbounded list, and rejects any entry that is not a well-formed bare
    identifier before it reaches the SDK.

    Raises:
        HTTPException: 422, static detail naming only the field.
    """
    if len(values) > max_items:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{field_name} must have at most {max_items} entries.",
        )
    for entry in values:
        try:
            validate_path_id(entry)
        except InvalidIdentifierError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"{field_name} entries must be valid identifiers.",
            ) from exc


def _validate_schedule_days(days: list[str]) -> list[str]:
    """Normalise ``days`` to the capitalised form the API requires.

    Accepts any case (and surrounding whitespace); preserves input order.

    Raises:
        HTTPException: 422 for an empty list, an unknown day or a duplicate.
    """
    if not days:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="days must not be empty.",
        )
    canonical: list[str] = []
    for day in days:
        mapped = _DAYS_BY_LOWER.get(day.strip().lower())
        if mapped is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"days must be a subset of {list(SCHEDULE_DAYS)}.",
            )
        canonical.append(mapped)
    if len(set(canonical)) != len(canonical):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="days must not contain duplicates.",
        )
    return canonical


def _validate_schedule_time(value: str, field_name: str) -> None:
    if not _TIME_RE.fullmatch(value):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{field_name} must be HH:MM (24-hour).",
        )


def _validate_schedule_name(name: str) -> None:
    """Reject an empty, oversized, or control-character-carrying schedule
    name (security review, 2026-09-24, L2: aligned with the
    ``is_unsafe_short_text`` contract already used for power-saving
    schedule/subnet names in ``routes/networks.py``)."""
    if not name or is_unsafe_short_text(name, max_bytes=_SCHEDULE_NAME_MAX_LEN):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                f"name must be 1-{_SCHEDULE_NAME_MAX_LEN} bytes, no control "
                "characters."
            ),
        )


class ScheduleSummary(BaseModel):
    """A profile's scheduled pause."""

    id: str | None = None
    name: str | None = None
    days: list[str] = []
    start: str | None = None
    end: str | None = None
    enabled: bool = True

    model_config = ConfigDict(extra="ignore")


def _capitalise_days(days: Any) -> list[str]:
    """Capitalise known weekday names read back from the API (unknown values
    are passed through untouched)."""
    if not isinstance(days, list):
        return []
    return [
        _DAYS_BY_LOWER.get(d.strip().lower(), d) if isinstance(d, str) else d
        for d in days
    ]


def _normalize_schedule(raw: dict) -> ScheduleSummary:
    return ScheduleSummary(
        id=extract_id_from_url(raw.get("url")),
        name=raw.get("name"),
        days=_capitalise_days(raw.get("days")),
        start=raw.get("start"),
        end=raw.get("end"),
        enabled=bool(raw.get("enabled", True)),
    )


def _is_schedule_entry(entry: Any) -> bool:
    """True only for a raw schedule entry (its own url is under /schedules/)."""
    if not isinstance(entry, dict):
        return False
    url = entry.get("url")
    return isinstance(url, str) and _SCHEDULE_URL_RE.search(url) is not None


def _require_schedule_entry(entry: Any) -> dict:
    """Defensive guard run immediately before ``update_schedule`` /
    ``delete_schedule``: the SDK refuses anything that is not a schedule
    entry (e.g. the profile envelope that ``create_schedule`` returns), and
    so do we, before the call is made.

    Raises:
        HTTPException: 500 (a backend invariant was broken, not a client error).
    """
    if not _is_schedule_entry(entry):
        _LOGGER.error("Refusing schedule write: entry is not a schedule resource")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Resolved schedule entry is invalid.",
        )
    return entry


async def _get_raw_schedules(
    client: EeroClient, profile_id: str, network_id: str
) -> list[dict]:
    raw = await client.get_schedules(profile_id, network_id=network_id)
    return [s for s in extract_list(raw) if isinstance(s, dict)]


async def _find_raw_schedule(
    client: EeroClient, profile_id: str, network_id: str, schedule_id: str
) -> dict:
    """Resolve a schedule_id path parameter to its raw entry (carrying the
    ``url`` the SDK's update/delete calls need), by reading the collection.

    Only entries whose url lies under ``/schedules/`` are ever returned.

    Raises:
        HTTPException: 404 if no schedule with that id exists.
    """
    schedules = await _get_raw_schedules(client, profile_id, network_id)
    for entry in schedules:
        if _is_schedule_entry(entry) and (
            extract_id_from_url(entry.get("url")) == schedule_id
        ):
            return entry
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND, detail="Schedule not found."
    )


def _schedule_matches(
    entry: dict, name: str, days: list[str], start: str, end: str
) -> bool:
    return (
        entry.get("name") == name
        and set(_capitalise_days(entry.get("days"))) == set(days)
        and entry.get("start") == start
        and entry.get("end") == end
    )


async def _create_and_read_back(
    client: EeroClient,
    profile_id: str,
    network_id: str,
    *,
    name: str,
    days: list[str],
    start: str,
    end: str,
    enabled: bool,
    write: Any,
) -> ScheduleSummary:
    """Run a schedule-creating SDK write and return the schedule it created.

    ``create_schedule`` / ``enable_bedtime`` return the PROFILE envelope, so
    the result of ``write()`` is discarded. Instead the schedule urls are
    snapshotted first, and after the write the collection is re-read: the
    newly-appeared entry (preferring one that matches name/days/start/end) is
    returned. If no new url shows up (e.g. a stale read), an entry matching
    the requested fields is used. If neither exists, a summary built from the
    request values with ``id=None`` is returned (still 201): the write itself
    succeeded, only the identity is unknown, and the client refetches the list.
    """
    before = {
        e.get("url") for e in await _get_raw_schedules(client, profile_id, network_id)
    }
    await write()
    after = await _get_raw_schedules(client, profile_id, network_id)

    new_entries = [
        e for e in after if _is_schedule_entry(e) and e.get("url") not in before
    ]
    chosen: dict | None = None
    for pool in (new_entries, [e for e in after if _is_schedule_entry(e)]):
        matching = [e for e in pool if _schedule_matches(e, name, days, start, end)]
        if matching:
            chosen = matching[-1]
            break
        if pool is new_entries and new_entries:
            chosen = new_entries[-1]
            break
    if chosen is not None:
        return _normalize_schedule(chosen)
    _LOGGER.warning(
        "Schedule created for profile %s but not found on read-back", profile_id
    )
    return ScheduleSummary(
        id=None, name=name, days=days, start=start, end=end, enabled=enabled
    )


@router.get("/{profile_id}/schedules", response_model=list[ScheduleSummary])
async def list_profile_schedules(
    profile_id: str,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> list[ScheduleSummary]:
    """Get a profile's scheduled pauses. Verified read."""
    raw_schedules = await _get_raw_schedules(client, profile_id, network_id)
    return [_normalize_schedule(s) for s in raw_schedules]


class ScheduleCreateRequest(BaseModel):
    """Request body for POST /{profile_id}/schedules."""

    name: str
    days: list[str]
    start: str
    end: str
    enabled: bool = True

    model_config = ConfigDict(extra="ignore")


@router.post(
    "/{profile_id}/schedules",
    response_model=ScheduleSummary,
    status_code=status.HTTP_201_CREATED,
)
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def create_profile_schedule(
    request: Request,
    profile_id: str,
    body: ScheduleCreateRequest,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> ScheduleSummary:
    """Create a scheduled pause for a profile.

    Not behind the experimental-writes gate: ``create_schedule`` is
    live-verified upstream (eero-api 8.4.4, #213). Days are accepted in any
    case and sent capitalised. The SDK returns the profile envelope, so the
    created schedule is located by re-reading the collection (see
    ``_create_and_read_back``). Never retried on failure.
    """
    name = body.name.strip()
    _validate_schedule_name(name)
    days = _validate_schedule_days(body.days)
    _validate_schedule_time(body.start, "start")
    _validate_schedule_time(body.end, "end")

    return await _create_and_read_back(
        client,
        profile_id,
        network_id,
        name=name,
        days=days,
        start=body.start,
        end=body.end,
        enabled=body.enabled,
        write=lambda: client.create_schedule(
            profile_id,
            name=name,
            days=days,
            start=body.start,
            end=body.end,
            enabled=body.enabled,
            network_id=network_id,
        ),
    )


class ScheduleUpdateRequest(BaseModel):
    """Request body for PUT /{profile_id}/schedules/{schedule_id}.

    Every field is optional - only supplied fields are forwarded, matching
    ``update_schedule``'s own contract.
    """

    name: str | None = None
    days: list[str] | None = None
    start: str | None = None
    end: str | None = None
    enabled: bool | None = None

    model_config = ConfigDict(extra="ignore")


@router.put(
    "/{profile_id}/schedules/{schedule_id}",
    response_model=ScheduleSummary,
    dependencies=[Depends(require_experimental_writes)],
)
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def update_profile_schedule(
    request: Request,
    profile_id: str,
    schedule_id: str,
    body: ScheduleUpdateRequest,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> ScheduleSummary:
    """Update a profile's scheduled pause.

    Still gated: ``update_schedule`` remains uncharacterised upstream (the
    SDK logs a WARNING; eero-api 8.4.4 verified create/delete only).
    Read-first to resolve ``schedule_id`` to the pause's own URL, skipping the
    write entirely when nothing differs from the stored value. The SDK
    returns the profile envelope, so the response is the schedule re-read by
    id. Never retried on failure.
    """
    name = body.name.strip() if body.name is not None else None
    if name is not None:
        _validate_schedule_name(name)
    days = _validate_schedule_days(body.days) if body.days is not None else None
    if body.start is not None:
        _validate_schedule_time(body.start, "start")
    if body.end is not None:
        _validate_schedule_time(body.end, "end")

    current = await _find_raw_schedule(client, profile_id, network_id, schedule_id)

    changed = (
        (name is not None and name != current.get("name"))
        or (
            days is not None and set(days) != set(_capitalise_days(current.get("days")))
        )
        or (body.start is not None and body.start != current.get("start"))
        or (body.end is not None and body.end != current.get("end"))
        or (
            body.enabled is not None
            and body.enabled != bool(current.get("enabled", True))
        )
    )
    if not changed:
        return _normalize_schedule(current)

    _LOGGER.warning(
        "Updating schedule %s on profile %s - write not yet characterised upstream",
        schedule_id,
        profile_id,
    )
    await client.update_schedule(
        _require_schedule_entry(current),
        name=name,
        days=days,
        start=body.start,
        end=body.end,
        enabled=body.enabled,
    )
    try:
        refreshed = await _find_raw_schedule(
            client, profile_id, network_id, schedule_id
        )
    except HTTPException:
        # The write succeeded but the read-back no longer shows the entry
        # (stale read): report the merged values rather than a false 404.
        merged = dict(current)
        for key, value in (
            ("name", name),
            ("days", days),
            ("start", body.start),
            ("end", body.end),
            ("enabled", body.enabled),
        ):
            if value is not None:
                merged[key] = value
        return _normalize_schedule(merged)
    return _normalize_schedule(refreshed)


@router.delete("/{profile_id}/schedules/{schedule_id}")
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def delete_profile_schedule(
    request: Request,
    profile_id: str,
    schedule_id: str,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> dict:
    """Delete one of a profile's scheduled pauses.

    Not gated: ``delete_schedule`` is live-verified upstream (eero-api
    8.4.4, #213). Read-first to resolve ``schedule_id`` to the pause's own
    URL; only that raw entry is ever passed to the SDK. Never retried.
    """
    current = await _find_raw_schedule(client, profile_id, network_id, schedule_id)
    raw_result = await client.delete_schedule(_require_schedule_entry(current))
    return {"success": check_success(raw_result), "schedule_id": schedule_id}


@router.delete("/{profile_id}/schedules")
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def clear_profile_schedules(
    request: Request,
    profile_id: str,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> dict:
    """Delete every scheduled pause on a profile.

    Not gated: built on the live-verified ``delete_schedule`` (eero-api
    8.4.4, #213). One read plus one DELETE per existing pause
    (``clear_profile_schedule``'s own contract - never retried on a partial
    failure).
    """
    results = await client.clear_profile_schedule(profile_id, network_id=network_id)
    return {
        "success": all(check_success(r) for r in results) if results else True,
        "deleted_count": len(results),
    }


class BedtimeCreateRequest(BaseModel):
    """Request body for POST /{profile_id}/bedtime."""

    start_time: str
    end_time: str
    days: list[str] | None = None

    model_config = ConfigDict(extra="ignore")


@router.post(
    "/{profile_id}/bedtime",
    response_model=ScheduleSummary,
    status_code=status.HTTP_201_CREATED,
)
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def create_profile_bedtime(
    request: Request,
    profile_id: str,
    body: BedtimeCreateRequest,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> ScheduleSummary:
    """Create a single bedtime scheduled pause for a profile (built on
    ``create_schedule``, per the SDK's own ``enable_bedtime``).

    Not gated: it is ``create_schedule`` named "Bedtime", live-verified
    upstream (eero-api 8.4.4, #213). ``days`` omitted means all seven days.
    The created schedule is located by re-reading the collection. Never
    retried on failure.
    """
    _validate_schedule_time(body.start_time, "start_time")
    _validate_schedule_time(body.end_time, "end_time")
    days = _validate_schedule_days(body.days) if body.days is not None else None

    return await _create_and_read_back(
        client,
        profile_id,
        network_id,
        name="Bedtime",
        days=days if days is not None else list(ALL_DAYS),
        start=body.start_time,
        end=body.end_time,
        enabled=True,
        write=lambda: client.enable_bedtime(
            profile_id,
            body.start_time,
            body.end_time,
            days,
            network_id=network_id,
        ),
    )


# ---------------------------------------------------------------------------
# Profile blocked applications (phase-6.0-revamp.md WP7, family 10).
# Premium (Plus/Secure) - 402 surfaces via the global handler. Write is
# unverified, non-settings (§ 5); none allowlisted.
# ---------------------------------------------------------------------------


class BlockedApplicationsResponse(BaseModel):
    """A profile's blocked-application policy."""

    applications: list[Any] = []

    model_config = ConfigDict(extra="ignore")


@router.get(
    "/{profile_id}/blocked-applications", response_model=BlockedApplicationsResponse
)
async def get_profile_blocked_applications(
    profile_id: str,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> BlockedApplicationsResponse:
    """Get a profile's blocked-application policy. Premium-gated."""
    raw = await client.get_dns_policy_applications(profile_id, network_id=network_id)
    data = extract_data(raw)
    applications = data.get("applications")
    return BlockedApplicationsResponse(
        applications=applications if isinstance(applications, list) else []
    )


class SetBlockedApplicationsRequest(BaseModel):
    """Request body for PUT /{profile_id}/blocked-applications."""

    applications: list[str]

    model_config = ConfigDict(extra="ignore")


@router.put(
    "/{profile_id}/blocked-applications",
    response_model=BlockedApplicationsResponse,
    dependencies=[Depends(require_experimental_writes)],
)
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def set_profile_blocked_applications_route(
    request: Request,
    profile_id: str,
    body: SetBlockedApplicationsRequest,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> BlockedApplicationsResponse:
    """Set a profile's blocked-application policy.

    Unverified write (phase-6.0-revamp.md § 5, § 7 WP7); premium-gated.
    Never retried on failure.
    """
    _validate_id_list(body.applications, "applications")
    raw_result = await client.set_profile_blocked_applications(
        profile_id, body.applications, network_id=network_id
    )
    data = extract_data(raw_result)
    applications = data.get("applications")
    return BlockedApplicationsResponse(
        applications=(
            applications if isinstance(applications, list) else body.applications
        )
    )


# ---------------------------------------------------------------------------
# Profile content filters (eero-api 8.5.x unified content filters).
#
# ``capabilities.unified_content_filters.capable`` on the NETWORK payload only
# means the feature is available; it is ON only when
# ``premium_dns.dns_policies_enabled`` is true. With it off the API may 200
# and change nothing, so the write route refuses (409) rather than pretend.
# ---------------------------------------------------------------------------

_FILTER_FLAGS_SORTED = sorted(PROFILE_CONTENT_FILTER_FLAGS)


class ProfileDnsPoliciesResponse(BaseModel):
    """A profile's content-filter flags plus the network-level switches."""

    profile_id: str
    filters: dict[str, bool | None]
    is_content_filters_set: bool | None = None
    dns_policies_enabled: bool | None = None
    capable: bool | None = None
    available_flags: list[str]


class ProfileContentFiltersRequest(BaseModel):
    """Request body for PUT /{profile_id}/content-filters."""

    filters: dict[str, StrictBool]

    model_config = ConfigDict(extra="ignore")

    @field_validator("filters")
    @classmethod
    def _check_filters(cls, value: dict[str, bool]) -> dict[str, bool]:
        if not value:
            raise ValueError("filters must not be empty")
        unknown = sorted(set(value) - PROFILE_CONTENT_FILTER_FLAGS)
        if unknown:
            raise ValueError(
                f"unknown filter flag(s): {', '.join(unknown)}; "
                f"allowed: {', '.join(_FILTER_FLAGS_SORTED)}"
            )
        return value


class ProfileContentFiltersResponse(BaseModel):
    """Result of a content-filter write, with a read-back."""

    success: bool
    changed: bool
    applied: bool
    filters: dict[str, bool | None]


def _as_dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _network_dns_switches(raw_network: Any) -> tuple[bool | None, bool | None]:
    """Return (dns_policies_enabled, capable) from a raw network response."""
    network = _as_dict(extract_data(raw_network))
    enabled = coerce_bool(
        _as_dict(network.get("premium_dns")).get("dns_policies_enabled"),
        field_name="dns_policies_enabled",
    )
    capable = coerce_bool(
        _as_dict(
            _as_dict(network.get("capabilities")).get("unified_content_filters")
        ).get("capable"),
        field_name="unified_content_filters.capable",
    )
    return enabled, capable


def _parse_dns_policies(
    raw: Any,
) -> tuple[dict[str, bool | None], bool | None]:
    """Return (all-10-flag map, is_content_filters_set) from the raw read.

    The unified block is authoritative; the legacy ``dns_policies`` block
    only fills flags (the original 4) the unified block does not carry.
    """
    data = _as_dict(extract_data(raw))
    unified = _as_dict(data.get("unified_content_filters"))
    unified_flags = _as_dict(unified.get("dns_policies"))
    legacy_flags = _as_dict(data.get("dns_policies"))
    filters: dict[str, bool | None] = {}
    for flag in _FILTER_FLAGS_SORTED:
        value = unified_flags.get(flag, legacy_flags.get(flag))
        filters[flag] = coerce_bool(value, field_name=flag)
    is_set = coerce_bool(
        unified.get("is_content_filters_set"), field_name="is_content_filters_set"
    )
    return filters, is_set


@router.get("/{profile_id}/dns-policies", response_model=ProfileDnsPoliciesResponse)
async def get_profile_dns_policies_route(
    profile_id: str,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> ProfileDnsPoliciesResponse:
    """Get a profile's content-filter flags and whether the subsystem is on.

    Verified read, never gated. ``capable`` (availability) and
    ``dns_policies_enabled`` (actually on) both come from the network payload.
    """
    raw_network = await client.get_network(network_id)
    raw_policies = await client.get_profile_dns_policies(
        profile_id, network_id=network_id
    )
    enabled, capable = _network_dns_switches(raw_network)
    filters, is_set = _parse_dns_policies(raw_policies)
    return ProfileDnsPoliciesResponse(
        profile_id=profile_id,
        filters=filters,
        is_content_filters_set=is_set,
        dns_policies_enabled=enabled,
        capable=capable,
        available_flags=_FILTER_FLAGS_SORTED,
    )


@router.put(
    "/{profile_id}/content-filters",
    response_model=ProfileContentFiltersResponse,
    dependencies=[Depends(require_experimental_writes)],
)
@limiter.shared_limit("10/minute", scope="experimental_writes")
async def set_profile_content_filters_route(
    request: Request,
    profile_id: str,
    body: ProfileContentFiltersRequest,
    client: EeroClient = Depends(require_auth),
    network_id: str = Depends(get_network_id),
) -> ProfileContentFiltersResponse | JSONResponse:
    """Set some of a profile's content-category filters.

    Unverified write (the SDK logs an uncharacterised-write WARNING; whether
    it reboots nodes is unknown), so it is gated, read-first, skips the write
    when nothing differs, sends only the flags that differ, and is never
    retried. 409 ``dns_policies_disabled`` when the network's DNS policies are
    not enabled (the API would 200 and change nothing). Premium-gated (402
    via the global handler).
    """
    raw_network = await client.get_network(network_id)
    enabled, _capable = _network_dns_switches(raw_network)
    if enabled is not True:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={
                "type": "dns_policies_disabled",
                "detail": (
                    "DNS policies are not enabled on this network, so content "
                    "filters cannot be changed."
                ),
            },
        )

    current, _is_set = _parse_dns_policies(
        await client.get_profile_dns_policies(profile_id, network_id=network_id)
    )
    to_send = {
        flag: value
        for flag, value in body.filters.items()
        if current.get(flag) != value
    }
    if not to_send:
        return ProfileContentFiltersResponse(
            success=True, changed=False, applied=True, filters=current
        )

    _LOGGER.warning(
        "Applying content-filter change (%s) for profile %s - unverified write",
        ", ".join(sorted(to_send)),
        profile_id,
    )
    raw_result = await client.set_profile_content_filters(
        profile_id, to_send, network_id=network_id
    )
    after, _ = _parse_dns_policies(
        await client.get_profile_dns_policies(profile_id, network_id=network_id)
    )
    applied = all(after.get(flag) == value for flag, value in to_send.items())
    return ProfileContentFiltersResponse(
        success=check_success(raw_result),
        changed=True,
        applied=applied,
        filters=after,
    )
