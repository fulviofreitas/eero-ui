"""Tests for profile routes."""

from unittest.mock import AsyncMock

import pytest
from eero.exceptions import EeroException, EeroNotFoundException


def make_raw_response(data, code: int = 200):
    """Helper to create a raw API response envelope."""
    return {"meta": {"code": code}, "data": data}


sample_profile = {
    "url": "/2.2/networks/abc/profiles/profile-1",
    "name": "Kids",
    "paused": False,
    "devices": [],
}


class TestListProfiles:
    """Tests for GET /api/profiles."""

    async def test_list_profiles_success(self, auth_client, authenticated_client):
        """Returns list of profiles."""
        authenticated_client.get_profiles = AsyncMock(
            return_value=make_raw_response([sample_profile])
        )

        response = await auth_client.get("/api/profiles")

        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) == 1
        assert data[0]["name"] == "Kids"

    async def test_list_profiles_returns_device_ips(
        self, auth_client, authenticated_client
    ):
        """The list endpoint carries device IPs too."""
        profile = {
            **sample_profile,
            "devices": [
                {"url": "/2.2/networks/abc/devices/dev-1", "ipv4": "192.168.4.30"}
            ],
        }
        authenticated_client.get_profiles = AsyncMock(
            return_value=make_raw_response([profile])
        )

        response = await auth_client.get("/api/profiles")

        assert response.json()[0]["devices"][0]["ip"] == "192.168.4.30"

    async def test_list_profiles_eero_exception(
        self, auth_client, authenticated_client
    ):
        """EeroException returns 500."""
        authenticated_client.get_profiles = AsyncMock(
            side_effect=EeroException("API error")
        )

        response = await auth_client.get("/api/profiles")

        assert response.status_code == 500


class TestGetProfile:
    """Tests for GET /api/profiles/{profile_id}."""

    async def test_get_profile_success(self, auth_client, authenticated_client):
        """Returns profile details."""
        authenticated_client.get_profile = AsyncMock(
            return_value=make_raw_response(sample_profile)
        )

        response = await auth_client.get("/api/profiles/profile-1")

        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Kids"

    async def test_get_profile_returns_device_ips(
        self, auth_client, authenticated_client
    ):
        """Each device carries its IP address (it was dropped before)."""
        profile = {
            **sample_profile,
            "devices": [
                {
                    "url": "/2.2/networks/abc/devices/dev-1",
                    "mac": "AA:BB:CC:00:00:01",
                    "ip": "192.168.4.20",
                    "connected": True,
                },
                {
                    "url": "/2.2/networks/abc/devices/dev-2",
                    "mac": "AA:BB:CC:00:00:02",
                    "ips": ["192.168.4.21"],
                    "connected": None,
                },
            ],
        }
        authenticated_client.get_profile = AsyncMock(
            return_value=make_raw_response(profile)
        )

        response = await auth_client.get("/api/profiles/profile-1")

        assert response.status_code == 200
        devices = response.json()["devices"]
        assert [d["ip"] for d in devices] == ["192.168.4.20", "192.168.4.21"]
        assert devices[1]["connected"] is False

    async def test_get_profile_eero_exception(self, auth_client, authenticated_client):
        """EeroNotFoundException returns 404 (phase-6.0-revamp.md § 3.4)."""
        authenticated_client.get_profile = AsyncMock(
            side_effect=EeroNotFoundException("profile", "profile-1")
        )

        response = await auth_client.get("/api/profiles/profile-1")

        assert response.status_code == 404


class TestCreateProfile:
    """Tests for POST /api/profiles."""

    # Live-verified (eero-api 8.5.3, 2026-12-03): not behind
    # require_experimental_writes, so these run without the flag.

    async def test_create_profile_success_without_experimental_flag(
        self, auth_client, authenticated_client
    ):
        """Creates a profile and returns 201 with ProfileSummary."""
        authenticated_client.create_profile = AsyncMock(
            return_value=make_raw_response(sample_profile)
        )

        response = await auth_client.post("/api/profiles", json={"name": "Kids"})

        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "Kids"
        # v8 made network_id keyword-only on create_profile (§ 1.6); a
        # positional second arg raises TypeError, not an EeroException.
        authenticated_client.create_profile.assert_called_once_with(
            "Kids", network_id="network-123"
        )

    async def test_create_profile_empty_name(self, auth_client, authenticated_client):
        """Empty name returns 400 without calling SDK."""
        authenticated_client.create_profile = AsyncMock()

        response = await auth_client.post("/api/profiles", json={"name": "   "})

        assert response.status_code == 400
        authenticated_client.create_profile.assert_not_called()

    async def test_create_profile_eero_exception(
        self, auth_client, authenticated_client
    ):
        """EeroException returns 500."""
        authenticated_client.create_profile = AsyncMock(
            side_effect=EeroException("create failed")
        )

        response = await auth_client.post("/api/profiles", json={"name": "Kids"})

        assert response.status_code == 500


class TestRenameProfile:
    """Tests for PATCH /api/profiles/{profile_id}."""

    @pytest.fixture(autouse=True)
    def _enable_experimental_writes(self, experimental_writes_enabled):
        """Unverified write (phase-6.0-revamp.md § 5): gated behind
        require_experimental_writes (decision 6a). See
        TestExperimentalWritesGate for the default-disabled 403 case."""

    async def test_rename_profile_success(self, auth_client, authenticated_client):
        """Renames a profile and returns updated ProfileSummary."""
        renamed_profile = {**sample_profile, "name": "Teens"}
        authenticated_client.rename_profile = AsyncMock(
            return_value=make_raw_response(renamed_profile)
        )

        response = await auth_client.patch(
            "/api/profiles/profile-1", json={"name": "Teens"}
        )

        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Teens"
        authenticated_client.rename_profile.assert_called_once_with(
            "profile-1", "Teens", network_id="network-123"
        )

    async def test_rename_profile_keeps_device_ips(
        self, auth_client, authenticated_client
    ):
        """The page replaces its profile with this response, so IPs must survive."""
        renamed_profile = {
            **sample_profile,
            "name": "Teens",
            "devices": [
                {"url": "/2.2/networks/abc/devices/dev-1", "ip": "192.168.4.40"}
            ],
        }
        authenticated_client.rename_profile = AsyncMock(
            return_value=make_raw_response(renamed_profile)
        )

        response = await auth_client.patch(
            "/api/profiles/profile-1", json={"name": "Teens"}
        )

        assert response.json()["devices"][0]["ip"] == "192.168.4.40"

    async def test_rename_profile_empty_name(self, auth_client, authenticated_client):
        """Empty name returns 400 without calling SDK."""
        authenticated_client.rename_profile = AsyncMock()

        response = await auth_client.patch(
            "/api/profiles/profile-1", json={"name": "   "}
        )

        assert response.status_code == 400
        authenticated_client.rename_profile.assert_not_called()

    async def test_rename_profile_eero_exception(
        self, auth_client, authenticated_client
    ):
        """EeroNotFoundException returns 404 (phase-6.0-revamp.md § 3.4)."""
        authenticated_client.rename_profile = AsyncMock(
            side_effect=EeroNotFoundException("profile", "profile-1")
        )

        response = await auth_client.patch(
            "/api/profiles/profile-1", json={"name": "Teens"}
        )

        assert response.status_code == 404


class TestDeleteProfile:
    """Tests for DELETE /api/profiles/{profile_id}."""

    # Live-verified (eero-api 8.5.3, 2026-12-03): not behind
    # require_experimental_writes, so these run without the flag.

    async def test_delete_profile_success_without_experimental_flag(
        self, auth_client, authenticated_client
    ):
        """Deletes a profile and returns ProfileAction with success=True."""
        authenticated_client.delete_profile = AsyncMock(
            return_value=make_raw_response({}, code=200)
        )

        response = await auth_client.delete("/api/profiles/profile-1")

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["action"] == "delete"
        authenticated_client.delete_profile.assert_called_once_with(
            "profile-1", network_id="network-123"
        )

    async def test_delete_profile_eero_exception(
        self, auth_client, authenticated_client
    ):
        """EeroException returns 500."""
        authenticated_client.delete_profile = AsyncMock(
            side_effect=EeroException("delete failed")
        )

        response = await auth_client.delete("/api/profiles/profile-1")

        assert response.status_code == 500


class TestPauseProfile:
    """Tests for POST /api/profiles/{profile_id}/pause."""

    @pytest.fixture(autouse=True)
    def _enable_experimental_writes(self, experimental_writes_enabled):
        """Unverified write (phase-6.0-revamp.md § 5): gated behind
        require_experimental_writes (decision 6a). See
        TestExperimentalWritesGate for the default-disabled 403 case."""

    async def test_pause_profile_success(self, auth_client, authenticated_client):
        """Pauses a profile and returns ProfileAction."""
        authenticated_client.pause_profile = AsyncMock(
            return_value=make_raw_response({})
        )

        response = await auth_client.post("/api/profiles/profile-1/pause")

        assert response.status_code == 200
        data = response.json()
        assert data["action"] == "pause"
        authenticated_client.pause_profile.assert_called_once_with(
            "profile-1", paused=True, network_id="network-123"
        )


class TestUnpauseProfile:
    """Tests for POST /api/profiles/{profile_id}/unpause."""

    @pytest.fixture(autouse=True)
    def _enable_experimental_writes(self, experimental_writes_enabled):
        """Unverified write (phase-6.0-revamp.md § 5): gated behind
        require_experimental_writes (decision 6a). See
        TestExperimentalWritesGate for the default-disabled 403 case."""

    async def test_unpause_profile_success(self, auth_client, authenticated_client):
        """Unpauses a profile and returns ProfileAction."""
        authenticated_client.pause_profile = AsyncMock(
            return_value=make_raw_response({})
        )

        response = await auth_client.post("/api/profiles/profile-1/unpause")

        assert response.status_code == 200
        data = response.json()
        assert data["action"] == "unpause"
        authenticated_client.pause_profile.assert_called_once_with(
            "profile-1", paused=False, network_id="network-123"
        )


# ---------------------------------------------------------------------------
# Helpers for assign-devices tests
# ---------------------------------------------------------------------------


def _make_device(dev_id: str, network_id: str = "network-123") -> dict:
    """Build a raw device dict matching the eero API envelope shape."""
    return {
        "url": f"/2.2/networks/{network_id}/devices/{dev_id}",
        "mac": f"aa:bb:cc:dd:ee:{dev_id[-2:]}",
        "nickname": f"Device {dev_id}",
        "connected": True,
        "wireless": True,
    }


def _make_profile_with_devices(
    profile_id: str,
    network_id: str,
    existing_device_ids: list[str],
) -> dict:
    """Build a raw profile data dict (the 'data' field of the envelope)."""
    return {
        "url": f"/2.2/networks/{network_id}/profiles/{profile_id}",
        "name": "Kids",
        "paused": False,
        "devices": [
            {"url": f"/2.2/networks/{network_id}/devices/{d}"}
            for d in existing_device_ids
        ],
    }


class TestAssignDevicesToProfile:
    """Tests for POST /api/profiles/{profile_id}/assign-devices."""

    @pytest.fixture(autouse=True)
    def _enable_experimental_writes(self, experimental_writes_enabled):
        """Unverified write (phase-6.0-revamp.md § 5): gated behind
        require_experimental_writes (decision 6a). See
        TestExperimentalWritesGate for the default-disabled 403 case."""

    async def test_three_devices_single_sdk_call_with_merge(
        self, auth_client, authenticated_client
    ):
        """Assigning 3 devices results in exactly ONE set_profile_devices call
        that contains all 3 new URLs merged with any pre-existing device URLs."""
        network_id = "network-123"
        profile_id = "profile-1"

        # Network has 4 devices; profile already owns device-0
        raw_devices = [_make_device(f"device-{i}", network_id) for i in range(4)]
        authenticated_client.get_devices = AsyncMock(
            return_value=make_raw_response(raw_devices)
        )

        authenticated_client.get_profile_devices = AsyncMock(
            return_value=make_raw_response(
                _make_profile_with_devices(profile_id, network_id, ["device-0"])
            )
        )

        authenticated_client.set_profile_devices = AsyncMock(
            return_value=make_raw_response({})
        )

        # Assign devices 1, 2, 3 (device-0 already there, should be preserved)
        response = await auth_client.post(
            f"/api/profiles/{profile_id}/assign-devices",
            json={"device_ids": ["device-1", "device-2", "device-3"]},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["profile_id"] == profile_id
        assert data["assigned_count"] == 3

        # Must be called exactly once
        authenticated_client.set_profile_devices.assert_called_once()

        # The URL list passed must contain all 4 device URLs (merge of old + new)
        call_args = authenticated_client.set_profile_devices.call_args
        # Positional: (profile_id, device_urls); network_id is keyword-only.
        passed_urls: list[str] = call_args.args[1]
        expected_urls = {
            f"/2.2/networks/{network_id}/devices/device-{i}" for i in range(4)
        }
        assert set(passed_urls) == expected_urls
        assert call_args.kwargs["network_id"] == network_id

    async def test_empty_device_ids_returns_200_with_count_zero(
        self, auth_client, authenticated_client
    ):
        """Empty device_ids list is a no-op: count 0 and nothing is written."""
        profile_id = "profile-1"
        authenticated_client.set_profile_devices = AsyncMock(
            return_value=make_raw_response({})
        )

        response = await auth_client.post(
            f"/api/profiles/{profile_id}/assign-devices",
            json={"device_ids": []},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["assigned_count"] == 0
        authenticated_client.set_profile_devices.assert_not_called()

    async def test_eero_exception_on_get_devices_returns_500(
        self, auth_client, authenticated_client
    ):
        """EeroException during get_devices propagates as HTTP 500."""
        authenticated_client.get_devices = AsyncMock(
            side_effect=EeroException("network error")
        )
        authenticated_client.set_profile_devices = AsyncMock()

        response = await auth_client.post(
            "/api/profiles/profile-1/assign-devices",
            json={"device_ids": ["device-1"]},
        )

        assert response.status_code == 500
        authenticated_client.set_profile_devices.assert_not_called()

    async def test_eero_exception_on_set_profile_devices_returns_500(
        self, auth_client, authenticated_client
    ):
        """EeroException from set_profile_devices propagates as HTTP 500."""
        network_id = "network-123"
        profile_id = "profile-1"

        authenticated_client.get_devices = AsyncMock(
            return_value=make_raw_response([_make_device("device-1", network_id)])
        )
        authenticated_client.get_profile_devices = AsyncMock(
            return_value=make_raw_response(
                _make_profile_with_devices(profile_id, network_id, [])
            )
        )
        authenticated_client.set_profile_devices = AsyncMock(
            side_effect=EeroException("write error")
        )

        response = await auth_client.post(
            f"/api/profiles/{profile_id}/assign-devices",
            json={"device_ids": ["device-1"]},
        )

        assert response.status_code == 500

    async def test_missing_device_id_skipped_gracefully(
        self, auth_client, authenticated_client
    ):
        """Device IDs not found in the network are silently skipped."""
        network_id = "network-123"
        profile_id = "profile-1"

        authenticated_client.get_devices = AsyncMock(
            return_value=make_raw_response([_make_device("device-1", network_id)])
        )
        authenticated_client.get_profile_devices = AsyncMock(
            return_value=make_raw_response(
                _make_profile_with_devices(profile_id, network_id, [])
            )
        )
        authenticated_client.set_profile_devices = AsyncMock(
            return_value=make_raw_response({})
        )

        # "ghost-device" does not exist in the network
        response = await auth_client.post(
            f"/api/profiles/{profile_id}/assign-devices",
            json={"device_ids": ["device-1", "ghost-device"]},
        )

        assert response.status_code == 200
        data = response.json()
        # Only 1 device could be resolved
        assert data["assigned_count"] == 1
        passed_urls = authenticated_client.set_profile_devices.call_args.args[1]
        assert f"/2.2/networks/{network_id}/devices/device-1" in passed_urls
        # ghost-device URL must not appear
        assert not any("ghost-device" in u for u in passed_urls)

    async def test_missing_body_returns_422(self, auth_client, authenticated_client):
        """Missing request body returns 422 validation error."""
        response = await auth_client.post(
            "/api/profiles/profile-1/assign-devices",
            content=b"",
            headers={"Content-Type": "application/json"},
        )
        assert response.status_code == 422

    async def test_moving_a_device_removes_it_from_its_old_profile_first(
        self, auth_client, authenticated_client
    ):
        """Regression: changing a device's profile must take it out of the old
        one. Writing only the target left eero reporting the old profile, so
        the change appeared to do nothing."""
        network_id = "network-123"
        authenticated_client.get_devices = AsyncMock(
            return_value=make_raw_response(
                [_make_device(f"device-{i}", network_id) for i in range(3)]
            )
        )
        old = _make_profile_with_devices(
            "profile-old", network_id, ["device-0", "device-1"]
        )
        new = _make_profile_with_devices("profile-new", network_id, ["device-2"])
        authenticated_client.get_profiles = AsyncMock(
            return_value=make_raw_response([old, new])
        )
        by_id = {"profile-old": old, "profile-new": new}
        authenticated_client.get_profile_devices = AsyncMock(
            side_effect=lambda pid, _net: make_raw_response(by_id[pid])
        )
        authenticated_client.set_profile_devices = AsyncMock(
            return_value=make_raw_response({})
        )

        response = await auth_client.post(
            "/api/profiles/profile-new/assign-devices",
            json={"device_ids": ["device-0"]},
        )

        assert response.status_code == 200
        assert response.json()["assigned_count"] == 1
        calls = authenticated_client.set_profile_devices.call_args_list
        assert [c.args[0] for c in calls] == ["profile-old", "profile-new"]
        # The old profile keeps its other device, minus the moved one.
        assert calls[0].args[1] == [f"/2.2/networks/{network_id}/devices/device-1"]
        assert set(calls[1].args[1]) == {
            f"/2.2/networks/{network_id}/devices/device-2",
            f"/2.2/networks/{network_id}/devices/device-0",
        }
        authenticated_client.get_profiles.assert_awaited_once_with(
            network_id, refresh_cache=True
        )

    async def test_profile_without_device_list_is_read_whole_before_writing(
        self, auth_client, authenticated_client
    ):
        """A profile list entry with no ``devices`` is read on its own, never
        written blind (set_profile_devices replaces the whole list)."""
        network_id = "network-123"
        authenticated_client.get_devices = AsyncMock(
            return_value=make_raw_response([_make_device("device-0", network_id)])
        )
        old_full = _make_profile_with_devices(
            "profile-old", network_id, ["device-0", "device-9"]
        )
        old_entry = {k: v for k, v in old_full.items() if k != "devices"}
        new = _make_profile_with_devices("profile-new", network_id, [])
        authenticated_client.get_profiles = AsyncMock(
            return_value=make_raw_response([old_entry, new])
        )
        by_id = {"profile-old": old_full, "profile-new": new}
        authenticated_client.get_profile_devices = AsyncMock(
            side_effect=lambda pid, _net: make_raw_response(by_id[pid])
        )
        authenticated_client.set_profile_devices = AsyncMock(
            return_value=make_raw_response({})
        )

        response = await auth_client.post(
            "/api/profiles/profile-new/assign-devices",
            json={"device_ids": ["device-0"]},
        )

        assert response.status_code == 200
        first = authenticated_client.set_profile_devices.call_args_list[0]
        assert first.args[0] == "profile-old"
        assert first.args[1] == [f"/2.2/networks/{network_id}/devices/device-9"]

    async def test_device_already_in_target_writes_nothing(
        self, auth_client, authenticated_client
    ):
        """Re-assigning to the current profile is a no-op, even when the
        profile spells the device URL differently (no duplicate entry)."""
        network_id = "network-123"
        authenticated_client.get_devices = AsyncMock(
            return_value=make_raw_response([_make_device("device-0", network_id)])
        )
        target = {
            "url": f"/2.2/networks/{network_id}/profiles/profile-1",
            "name": "Kids",
            "devices": [{"url": f"/2.3/networks/{network_id}/devices/device-0/"}],
        }
        authenticated_client.get_profiles = AsyncMock(
            return_value=make_raw_response([target])
        )
        authenticated_client.get_profile_devices = AsyncMock(
            return_value=make_raw_response(target)
        )
        authenticated_client.set_profile_devices = AsyncMock()

        response = await auth_client.post(
            "/api/profiles/profile-1/assign-devices",
            json={"device_ids": ["device-0"]},
        )

        assert response.status_code == 200
        assert response.json()["assigned_count"] == 1
        authenticated_client.set_profile_devices.assert_not_called()

    async def test_no_resolvable_device_is_404_not_a_silent_success(
        self, auth_client, authenticated_client
    ):
        """When none of the ids is on the network nothing can change, so the
        route says so instead of answering success with assigned_count 0."""
        authenticated_client.get_devices = AsyncMock(
            return_value=make_raw_response([_make_device("device-1")])
        )
        authenticated_client.set_profile_devices = AsyncMock()

        response = await auth_client.post(
            "/api/profiles/profile-1/assign-devices",
            json={"device_ids": ["ghost-device"]},
        )

        assert response.status_code == 404
        authenticated_client.set_profile_devices.assert_not_called()

    async def test_target_read_failure_writes_nothing(
        self, auth_client, authenticated_client
    ):
        """Every list is read before any write, so a failed read of the target
        leaves the old profile untouched."""
        network_id = "network-123"
        authenticated_client.get_devices = AsyncMock(
            return_value=make_raw_response([_make_device("device-0", network_id)])
        )
        old = _make_profile_with_devices("profile-old", network_id, ["device-0"])
        authenticated_client.get_profiles = AsyncMock(
            return_value=make_raw_response([old])
        )

        def read(pid, _net):
            if pid == "profile-new":
                raise EeroException("target read failed")
            return make_raw_response(old)

        authenticated_client.get_profile_devices = AsyncMock(side_effect=read)
        authenticated_client.set_profile_devices = AsyncMock()

        response = await auth_client.post(
            "/api/profiles/profile-new/assign-devices",
            json={"device_ids": ["device-0"]},
        )

        assert response.status_code == 500
        authenticated_client.set_profile_devices.assert_not_called()

    async def test_target_write_failure_restores_the_old_profile(
        self, auth_client, authenticated_client
    ):
        """If the target write fails after the device left its old profile,
        the old profile is written back so the device is not left unassigned."""
        network_id = "network-123"
        authenticated_client.get_devices = AsyncMock(
            return_value=make_raw_response([_make_device("device-0", network_id)])
        )
        old = _make_profile_with_devices(
            "profile-old", network_id, ["device-0", "device-1"]
        )
        new = _make_profile_with_devices("profile-new", network_id, [])
        authenticated_client.get_profiles = AsyncMock(
            return_value=make_raw_response([old, new])
        )
        by_id = {"profile-old": old, "profile-new": new}
        authenticated_client.get_profile_devices = AsyncMock(
            side_effect=lambda pid, _net: make_raw_response(by_id[pid])
        )

        async def write(pid, urls, network_id=None):
            if pid == "profile-new":
                raise EeroException("target write rejected")
            return make_raw_response({})

        authenticated_client.set_profile_devices = AsyncMock(side_effect=write)

        response = await auth_client.post(
            "/api/profiles/profile-new/assign-devices",
            json={"device_ids": ["device-0"]},
        )

        assert response.status_code == 500
        calls = authenticated_client.set_profile_devices.call_args_list
        assert [c.args[0] for c in calls] == [
            "profile-old",
            "profile-new",
            "profile-old",
        ]
        # The last write restores the old profile's original list.
        assert calls[-1].args[1] == [
            f"/2.2/networks/{network_id}/devices/device-0",
            f"/2.2/networks/{network_id}/devices/device-1",
        ]

    async def test_overlapping_moves_on_one_network_do_not_interleave(
        self, auth_client, authenticated_client
    ):
        """Two moves out of the same profile run one after the other: the
        second reads the list the first one wrote, so neither undoes the other."""
        import asyncio

        network_id = "network-123"
        authenticated_client.get_devices = AsyncMock(
            return_value=make_raw_response(
                [_make_device(f"device-{i}", network_id) for i in range(2)]
            )
        )
        store = {
            "profile-a": [
                f"/2.2/networks/{network_id}/devices/device-{i}" for i in range(2)
            ],
            "profile-b": [],
            "profile-c": [],
        }

        def raw(pid):
            return {
                "url": f"/2.2/networks/{network_id}/profiles/{pid}",
                "name": pid,
                "devices": [{"url": u} for u in store[pid]],
            }

        async def get_profiles(_net, refresh_cache=False):
            await asyncio.sleep(0)
            return make_raw_response([raw(p) for p in store])

        async def read(pid, _net):
            await asyncio.sleep(0.01)
            return make_raw_response(raw(pid))

        async def write(pid, urls, network_id=None):
            await asyncio.sleep(0.01)
            store[pid] = list(urls)
            return make_raw_response({})

        authenticated_client.get_profiles = AsyncMock(side_effect=get_profiles)
        authenticated_client.get_profile_devices = AsyncMock(side_effect=read)
        authenticated_client.set_profile_devices = AsyncMock(side_effect=write)

        first, second = await asyncio.gather(
            auth_client.post(
                "/api/profiles/profile-b/assign-devices",
                json={"device_ids": ["device-0"]},
            ),
            auth_client.post(
                "/api/profiles/profile-c/assign-devices",
                json={"device_ids": ["device-1"]},
            ),
        )

        assert first.status_code == second.status_code == 200
        assert store["profile-a"] == []
        assert store["profile-b"] == [f"/2.2/networks/{network_id}/devices/device-0"]
        assert store["profile-c"] == [f"/2.2/networks/{network_id}/devices/device-1"]

    async def test_invalid_device_id_is_422(self, auth_client, authenticated_client):
        authenticated_client.set_profile_devices = AsyncMock()
        response = await auth_client.post(
            "/api/profiles/profile-1/assign-devices",
            json={"device_ids": ["../../etc"]},
        )
        assert response.status_code == 422
        authenticated_client.set_profile_devices.assert_not_called()


class TestRemoveDevicesFromProfile:
    """Tests for POST /api/profiles/{profile_id}/remove-devices."""

    @pytest.fixture(autouse=True)
    def _enable_experimental_writes(self, experimental_writes_enabled):
        """Same gate as assign-devices."""

    async def test_removes_only_the_given_devices(
        self, auth_client, authenticated_client
    ):
        network_id = "network-123"
        authenticated_client.get_profile_devices = AsyncMock(
            return_value=make_raw_response(
                _make_profile_with_devices(
                    "profile-1", network_id, ["device-0", "device-1"]
                )
            )
        )
        authenticated_client.set_profile_devices = AsyncMock(
            return_value=make_raw_response({})
        )

        response = await auth_client.post(
            "/api/profiles/profile-1/remove-devices",
            json={"device_ids": ["device-0"]},
        )

        assert response.status_code == 200
        assert response.json()["removed_count"] == 1
        authenticated_client.set_profile_devices.assert_called_once()
        call = authenticated_client.set_profile_devices.call_args
        assert call.args == (
            "profile-1",
            [f"/2.2/networks/{network_id}/devices/device-1"],
        )
        assert call.kwargs["network_id"] == network_id

    async def test_removing_the_last_device_writes_an_empty_list(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_profile_devices = AsyncMock(
            return_value=make_raw_response(
                _make_profile_with_devices("profile-1", "network-123", ["device-0"])
            )
        )
        authenticated_client.set_profile_devices = AsyncMock(
            return_value=make_raw_response({})
        )

        response = await auth_client.post(
            "/api/profiles/profile-1/remove-devices",
            json={"device_ids": ["device-0"]},
        )

        assert response.status_code == 200
        assert authenticated_client.set_profile_devices.call_args.args[1] == []

    async def test_device_not_in_profile_writes_nothing(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_profile_devices = AsyncMock(
            return_value=make_raw_response(
                _make_profile_with_devices("profile-1", "network-123", ["device-1"])
            )
        )
        authenticated_client.set_profile_devices = AsyncMock()

        response = await auth_client.post(
            "/api/profiles/profile-1/remove-devices",
            json={"device_ids": ["device-0"]},
        )

        assert response.status_code == 200
        assert response.json()["removed_count"] == 0
        authenticated_client.set_profile_devices.assert_not_called()

    async def test_unknown_device_list_is_refused(
        self, auth_client, authenticated_client
    ):
        """Without the profile's current list a write would drop every other
        device, so the route refuses instead."""
        authenticated_client.get_profile_devices = AsyncMock(
            return_value=make_raw_response(
                {"url": "/2.2/networks/n/profiles/profile-1"}
            )
        )
        authenticated_client.set_profile_devices = AsyncMock()

        response = await auth_client.post(
            "/api/profiles/profile-1/remove-devices",
            json={"device_ids": ["device-0"]},
        )

        assert response.status_code == 502
        authenticated_client.set_profile_devices.assert_not_called()


class TestExperimentalWritesGate:
    """Every still-unverified profile write (rename, pause/unpause, assign
    devices, blocked applications, content filters) is
    403 experimental_disabled unless EERO_DASHBOARD_EXPERIMENTAL_WRITES is
    set (decision 6a) - the flag defaults to false, so these hit the SDK
    mock zero times."""

    async def test_rename_profile_disabled_by_default(
        self, auth_client, authenticated_client
    ):
        authenticated_client.rename_profile = AsyncMock()
        response = await auth_client.patch(
            "/api/profiles/profile-1", json={"name": "Teens"}
        )
        assert response.status_code == 403
        assert response.json()["type"] == "experimental_disabled"
        authenticated_client.rename_profile.assert_not_called()

    async def test_pause_profile_disabled_by_default(
        self, auth_client, authenticated_client
    ):
        authenticated_client.pause_profile = AsyncMock()
        response = await auth_client.post("/api/profiles/profile-1/pause")
        assert response.status_code == 403
        assert response.json()["type"] == "experimental_disabled"
        authenticated_client.pause_profile.assert_not_called()

    async def test_unpause_profile_disabled_by_default(
        self, auth_client, authenticated_client
    ):
        authenticated_client.pause_profile = AsyncMock()
        response = await auth_client.post("/api/profiles/profile-1/unpause")
        assert response.status_code == 403
        assert response.json()["type"] == "experimental_disabled"
        authenticated_client.pause_profile.assert_not_called()

    async def test_assign_devices_disabled_by_default(
        self, auth_client, authenticated_client
    ):
        authenticated_client.set_profile_devices = AsyncMock()
        response = await auth_client.post(
            "/api/profiles/profile-1/assign-devices",
            json={"device_ids": ["device-1"]},
        )
        assert response.status_code == 403
        assert response.json()["type"] == "experimental_disabled"
        authenticated_client.set_profile_devices.assert_not_called()

    async def test_remove_devices_disabled_by_default(
        self, auth_client, authenticated_client
    ):
        authenticated_client.set_profile_devices = AsyncMock()
        response = await auth_client.post(
            "/api/profiles/profile-1/remove-devices",
            json={"device_ids": ["device-1"]},
        )
        assert response.status_code == 403
        assert response.json()["type"] == "experimental_disabled"
        authenticated_client.set_profile_devices.assert_not_called()
