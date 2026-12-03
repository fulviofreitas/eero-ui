"""Tests for profile schedules (phase-6.0-revamp.md WP7, family 1).

eero-api 8.4.4 (#213): create/delete/clear/bedtime are live-verified and not
gated; update stays behind the experimental-writes flag. The SDK's
create/update/bedtime return the PROFILE envelope (never a schedule), which
``profile_envelope`` models.
"""

from unittest.mock import AsyncMock

import pytest


def make_raw_response(data, code: int = 200):
    return {"meta": {"code": code}, "data": data}


def make_schedule(schedule_id="sched-1", **overrides):
    base = {
        "url": f"/2.2/networks/network-123/profiles/profile-1/schedules/{schedule_id}",
        "name": "Bedtime",
        "days": ["Monday", "Tuesday"],
        "start": "21:00",
        "end": "07:00",
        "enabled": True,
    }
    base.update(overrides)
    return base


def profile_envelope(schedules=()):
    """What create_schedule/update_schedule/enable_bedtime really return."""
    return make_raw_response(
        {
            "url": "/2.2/networks/network-123/profiles/profile-1",
            "name": "Kid",
            "schedule": list(schedules),
        }
    )


PROFILE_URL = "/2.2/networks/network-123/profiles/profile-1"


class TestListProfileSchedules:
    async def test_returns_schedules_not_gated(self, auth_client, authenticated_client):
        """Reads are not behind the experimental-writes gate."""
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response([make_schedule()])
        )

        response = await auth_client.get("/api/profiles/profile-1/schedules")

        assert response.status_code == 200
        data = response.json()
        assert data[0]["id"] == "sched-1"
        assert data[0]["days"] == ["Monday", "Tuesday"]

    async def test_lowercase_days_from_api_are_capitalised(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response(
                [make_schedule(days=["monday", "SUNDAY", "weird"])]
            )
        )

        response = await auth_client.get("/api/profiles/profile-1/schedules")

        assert response.json()[0]["days"] == ["Monday", "Sunday", "weird"]


class TestCreateProfileSchedule:
    async def test_works_without_experimental_flag(
        self, auth_client, authenticated_client
    ):
        new = make_schedule("new-1")
        authenticated_client.get_schedules = AsyncMock(
            side_effect=[make_raw_response([]), make_raw_response([new])]
        )
        authenticated_client.create_schedule = AsyncMock(
            return_value=profile_envelope([new])
        )

        response = await auth_client.post(
            "/api/profiles/profile-1/schedules",
            json={
                "name": "Bedtime",
                "days": ["monday", "tuesday"],
                "start": "21:00",
                "end": "07:00",
            },
        )

        assert response.status_code == 201
        authenticated_client.create_schedule.assert_called_once()

    async def test_returns_new_schedule_not_profile_envelope(
        self, auth_client, authenticated_client
    ):
        old = make_schedule("old-1", name="Old")
        new = make_schedule("new-1")
        authenticated_client.get_schedules = AsyncMock(
            side_effect=[
                make_raw_response([old]),
                make_raw_response([old, new]),
            ]
        )
        authenticated_client.create_schedule = AsyncMock(
            return_value=profile_envelope([old, new])
        )

        response = await auth_client.post(
            "/api/profiles/profile-1/schedules",
            json={
                "name": "Bedtime",
                "days": ["monday", "TUESDAY"],
                "start": "21:00",
                "end": "07:00",
            },
        )

        assert response.status_code == 201
        data = response.json()
        assert data["id"] == "new-1"
        assert data["name"] == "Bedtime"
        assert data["days"] == ["Monday", "Tuesday"]
        # Days are sent capitalised regardless of the input case.
        authenticated_client.create_schedule.assert_called_once_with(
            "profile-1",
            name="Bedtime",
            days=["Monday", "Tuesday"],
            start="21:00",
            end="07:00",
            enabled=True,
            network_id="network-123",
        )

    async def test_stale_readback_falls_back_to_field_match(
        self, auth_client, authenticated_client
    ):
        existing = make_schedule("same-1")
        authenticated_client.get_schedules = AsyncMock(
            side_effect=[
                make_raw_response([existing]),
                make_raw_response([existing]),
            ]
        )
        authenticated_client.create_schedule = AsyncMock(
            return_value=profile_envelope([existing])
        )

        response = await auth_client.post(
            "/api/profiles/profile-1/schedules",
            json={
                "name": "Bedtime",
                "days": ["Monday", "Tuesday"],
                "start": "21:00",
                "end": "07:00",
            },
        )

        assert response.status_code == 201
        assert response.json()["id"] == "same-1"

    async def test_not_found_on_readback_returns_request_values_without_id(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response([])
        )
        authenticated_client.create_schedule = AsyncMock(
            return_value=profile_envelope()
        )

        response = await auth_client.post(
            "/api/profiles/profile-1/schedules",
            json={
                "name": "Bedtime",
                "days": ["monday"],
                "start": "21:00",
                "end": "07:00",
                "enabled": False,
            },
        )

        assert response.status_code == 201
        data = response.json()
        # The profile envelope is never mistaken for a schedule.
        assert data["id"] is None
        assert data["name"] == "Bedtime"
        assert data["days"] == ["Monday"]
        assert data["enabled"] is False

    @pytest.mark.parametrize(
        "days",
        [["mon"], [], ["monday", "Monday"], ["monday", "funday"]],
    )
    async def test_invalid_days_rejected_before_sdk_call(
        self, auth_client, authenticated_client, days
    ):
        authenticated_client.create_schedule = AsyncMock()

        response = await auth_client.post(
            "/api/profiles/profile-1/schedules",
            json={
                "name": "Bedtime",
                "days": days,
                "start": "21:00",
                "end": "07:00",
            },
        )

        assert response.status_code == 422
        authenticated_client.create_schedule.assert_not_called()

    async def test_invalid_time_rejected_before_sdk_call(
        self, auth_client, authenticated_client
    ):
        authenticated_client.create_schedule = AsyncMock()

        response = await auth_client.post(
            "/api/profiles/profile-1/schedules",
            json={
                "name": "Bedtime",
                "days": ["monday"],
                "start": "9pm",
                "end": "07:00",
            },
        )

        assert response.status_code == 422
        authenticated_client.create_schedule.assert_not_called()

    async def test_empty_name_rejected(self, auth_client, authenticated_client):
        response = await auth_client.post(
            "/api/profiles/profile-1/schedules",
            json={"name": "  ", "days": ["monday"], "start": "21:00", "end": "07:00"},
        )

        assert response.status_code == 422


class TestUpdateProfileSchedule:
    async def test_disabled_by_default_returns_403(
        self, auth_client, authenticated_client
    ):
        authenticated_client.update_schedule = AsyncMock()

        response = await auth_client.put(
            "/api/profiles/profile-1/schedules/sched-1", json={"name": "New name"}
        )

        assert response.status_code == 403
        authenticated_client.update_schedule.assert_not_called()

    async def test_updates_matched_schedule_and_returns_reread(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        authenticated_client.get_schedules = AsyncMock(
            side_effect=[
                make_raw_response([make_schedule()]),
                make_raw_response([make_schedule(name="Renamed")]),
            ]
        )
        # The SDK returns the PROFILE envelope - it must not become the body.
        authenticated_client.update_schedule = AsyncMock(
            return_value=profile_envelope([make_schedule(name="Renamed")])
        )

        response = await auth_client.put(
            "/api/profiles/profile-1/schedules/sched-1", json={"name": "Renamed"}
        )

        assert response.status_code == 200
        data = response.json()
        assert data["id"] == "sched-1"
        assert data["name"] == "Renamed"
        call_args = authenticated_client.update_schedule.call_args
        assert call_args.args[0]["url"].endswith("/schedules/sched-1")
        assert call_args.kwargs["name"] == "Renamed"

    async def test_days_are_normalised_before_sending(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response([make_schedule()])
        )
        authenticated_client.update_schedule = AsyncMock(
            return_value=profile_envelope()
        )

        response = await auth_client.put(
            "/api/profiles/profile-1/schedules/sched-1",
            json={"days": ["friday", "SATURDAY"]},
        )

        assert response.status_code == 200
        assert authenticated_client.update_schedule.call_args.kwargs["days"] == [
            "Friday",
            "Saturday",
        ]

    async def test_no_op_when_unchanged(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response([make_schedule()])
        )
        authenticated_client.update_schedule = AsyncMock()

        response = await auth_client.put(
            "/api/profiles/profile-1/schedules/sched-1",
            json={"days": ["monday", "tuesday"]},
        )

        assert response.status_code == 200
        authenticated_client.update_schedule.assert_not_called()

    async def test_no_op_when_stored_days_are_lowercase(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response([make_schedule(days=["monday", "tuesday"])])
        )
        authenticated_client.update_schedule = AsyncMock()

        response = await auth_client.put(
            "/api/profiles/profile-1/schedules/sched-1",
            json={"days": ["Tuesday", "Monday"]},
        )

        assert response.status_code == 200
        assert response.json()["days"] == ["Monday", "Tuesday"]
        authenticated_client.update_schedule.assert_not_called()

    async def test_unknown_schedule_id_returns_404(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response([make_schedule()])
        )

        response = await auth_client.put(
            "/api/profiles/profile-1/schedules/does-not-exist",
            json={"name": "Renamed"},
        )

        assert response.status_code == 404

    async def test_profile_envelope_is_never_passed_to_update(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        """A collection entry that is really the profile (url not under
        /schedules/) is not resolvable and never reaches update_schedule."""
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response([{"url": PROFILE_URL, "name": "Kid"}])
        )
        authenticated_client.update_schedule = AsyncMock()

        response = await auth_client.put(
            "/api/profiles/profile-1/schedules/profile-1", json={"name": "Renamed"}
        )

        assert response.status_code == 404
        authenticated_client.update_schedule.assert_not_called()


class TestDeleteProfileSchedule:
    async def test_works_without_experimental_flag(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response([make_schedule()])
        )
        authenticated_client.delete_schedule = AsyncMock(
            return_value=make_raw_response({})
        )

        response = await auth_client.delete("/api/profiles/profile-1/schedules/sched-1")

        assert response.status_code == 200
        assert response.json() == {"success": True, "schedule_id": "sched-1"}
        passed = authenticated_client.delete_schedule.call_args.args[0]
        assert passed["url"].endswith("/profiles/profile-1/schedules/sched-1")

    async def test_profile_envelope_is_never_passed_to_delete(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response([{"url": PROFILE_URL, "name": "Kid"}])
        )
        authenticated_client.delete_schedule = AsyncMock()

        response = await auth_client.delete(
            "/api/profiles/profile-1/schedules/profile-1"
        )

        assert response.status_code == 404
        authenticated_client.delete_schedule.assert_not_called()

    async def test_unknown_schedule_returns_404(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response([])
        )
        authenticated_client.delete_schedule = AsyncMock()

        response = await auth_client.delete("/api/profiles/profile-1/schedules/nope")

        assert response.status_code == 404
        authenticated_client.delete_schedule.assert_not_called()


class TestScheduleEntryGuard:
    def test_guard_rejects_profile_envelope_and_accepts_schedule(self):
        from fastapi import HTTPException

        from app.routes.profiles import _require_schedule_entry

        entry = make_schedule()
        assert _require_schedule_entry(entry) is entry
        for bad in (
            {"url": PROFILE_URL, "schedule": []},
            {"meta": {"code": 200}, "data": {"url": PROFILE_URL}},
            {"name": "no url"},
            None,
        ):
            with pytest.raises(HTTPException) as exc:
                _require_schedule_entry(bad)
            assert exc.value.status_code == 500


class TestClearProfileSchedules:
    async def test_clears_all_schedules_without_experimental_flag(
        self, auth_client, authenticated_client
    ):
        authenticated_client.clear_profile_schedule = AsyncMock(
            return_value=[make_raw_response({}), make_raw_response({})]
        )

        response = await auth_client.delete("/api/profiles/profile-1/schedules")

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["deleted_count"] == 2


class TestCreateProfileBedtime:
    async def test_valid_bedtime_without_flag_returns_new_schedule(
        self, auth_client, authenticated_client
    ):
        new = make_schedule(
            "bed-1",
            name="Bedtime",
            days=[
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday",
                "Sunday",
            ],
        )
        authenticated_client.get_schedules = AsyncMock(
            side_effect=[make_raw_response([]), make_raw_response([new])]
        )
        authenticated_client.enable_bedtime = AsyncMock(
            return_value=profile_envelope([new])
        )

        response = await auth_client.post(
            "/api/profiles/profile-1/bedtime",
            json={"start_time": "21:00", "end_time": "07:00"},
        )

        assert response.status_code == 201
        assert response.json()["id"] == "bed-1"
        authenticated_client.enable_bedtime.assert_called_once_with(
            "profile-1", "21:00", "07:00", None, network_id="network-123"
        )

    async def test_days_normalised_and_envelope_not_used(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_schedules = AsyncMock(
            return_value=make_raw_response([])
        )
        authenticated_client.enable_bedtime = AsyncMock(return_value=profile_envelope())

        response = await auth_client.post(
            "/api/profiles/profile-1/bedtime",
            json={"start_time": "21:00", "end_time": "07:00", "days": ["sunday"]},
        )

        assert response.status_code == 201
        assert response.json()["id"] is None
        assert authenticated_client.enable_bedtime.call_args.args[3] == ["Sunday"]

    async def test_invalid_days_rejected(self, auth_client, authenticated_client):
        authenticated_client.enable_bedtime = AsyncMock()

        response = await auth_client.post(
            "/api/profiles/profile-1/bedtime",
            json={"start_time": "21:00", "end_time": "07:00", "days": ["sun"]},
        )

        assert response.status_code == 422
        authenticated_client.enable_bedtime.assert_not_called()
