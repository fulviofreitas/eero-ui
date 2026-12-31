"""Tests for GET /dns-policies and PUT /content-filters on profiles
(eero-api 8.5.x unified content filters)."""

from unittest.mock import AsyncMock
from urllib.parse import quote

import pytest
from eero.api.dns_policies import PROFILE_CONTENT_FILTER_FLAGS
from eero.exceptions import EeroPremiumRequiredException

ALL_FLAGS = sorted(PROFILE_CONTENT_FILTER_FLAGS)


def make_raw_response(data, code: int = 200):
    return {"meta": {"code": code}, "data": data}


def network_payload(enabled=True, capable=True):
    return make_raw_response(
        {
            "url": "/2.2/networks/network-123",
            "premium_dns": {"dns_policies_enabled": enabled},
            "capabilities": {"unified_content_filters": {"capable": capable}},
        }
    )


def policies_payload(flags=None, *, legacy=None, is_set=True):
    unified = {flag: False for flag in ALL_FLAGS}
    unified.update(flags or {})
    return make_raw_response(
        {
            "dns_policies": legacy or {},
            "unified_content_filters": {
                "is_content_filters_set": is_set,
                "dns_policies": unified,
            },
        }
    )


class TestGetDnsPolicies:
    async def test_returns_all_flags_not_gated(self, auth_client, authenticated_client):
        authenticated_client.get_network = AsyncMock(return_value=network_payload())
        authenticated_client.get_profile_dns_policies = AsyncMock(
            return_value=policies_payload({"block_social_content": True})
        )

        response = await auth_client.get("/api/profiles/profile-1/dns-policies")

        assert response.status_code == 200
        data = response.json()
        assert data["profile_id"] == "profile-1"
        assert set(data["filters"]) == PROFILE_CONTENT_FILTER_FLAGS
        assert data["filters"]["block_social_content"] is True
        assert data["filters"]["youtube_restricted"] is False
        assert data["is_content_filters_set"] is True
        assert data["dns_policies_enabled"] is True
        assert data["capable"] is True
        assert data["available_flags"] == ALL_FLAGS
        authenticated_client.get_network.assert_called_once_with("network-123")
        authenticated_client.get_profile_dns_policies.assert_called_once_with(
            "profile-1", network_id="network-123"
        )

    async def test_falls_back_to_legacy_flags_and_none_for_missing(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_network = AsyncMock(
            return_value=make_raw_response({"url": "/2.2/networks/network-123"})
        )
        authenticated_client.get_profile_dns_policies = AsyncMock(
            return_value=make_raw_response(
                {
                    "dns_policies": {"block_violent_content": True},
                    "unified_content_filters": {"dns_policies": {}},
                }
            )
        )

        response = await auth_client.get("/api/profiles/profile-1/dns-policies")

        data = response.json()
        assert data["filters"]["block_violent_content"] is True
        assert data["filters"]["block_gaming_content"] is None
        assert data["is_content_filters_set"] is None
        assert data["dns_policies_enabled"] is None
        assert data["capable"] is None

    async def test_capable_but_not_enabled(self, auth_client, authenticated_client):
        authenticated_client.get_network = AsyncMock(
            return_value=network_payload(enabled=False, capable=True)
        )
        authenticated_client.get_profile_dns_policies = AsyncMock(
            return_value=policies_payload()
        )

        data = (await auth_client.get("/api/profiles/profile-1/dns-policies")).json()

        assert data["capable"] is True
        assert data["dns_policies_enabled"] is False

    async def test_invalid_profile_id_rejected(self, auth_client, authenticated_client):
        response = await auth_client.get(
            f"/api/profiles/{quote('prof..1', safe='')}/dns-policies"
        )
        assert response.status_code == 400
        authenticated_client.get_profile_dns_policies.assert_not_called()


class TestSetContentFilters:
    URL = "/api/profiles/profile-1/content-filters"

    async def test_disabled_by_default_returns_403(
        self, auth_client, authenticated_client
    ):
        authenticated_client.set_profile_content_filters = AsyncMock()

        response = await auth_client.put(
            self.URL, json={"filters": {"block_social_content": True}}
        )

        assert response.status_code == 403
        assert response.json()["type"] == "experimental_disabled"
        authenticated_client.set_profile_content_filters.assert_not_called()

    async def test_sends_only_changed_flags_and_reads_back(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        authenticated_client.get_network = AsyncMock(return_value=network_payload())
        authenticated_client.get_profile_dns_policies = AsyncMock(
            side_effect=[
                policies_payload({"block_gaming_content": True}),
                policies_payload(
                    {"block_gaming_content": True, "block_social_content": True}
                ),
            ]
        )
        authenticated_client.set_profile_content_filters = AsyncMock(
            return_value=make_raw_response({})
        )

        response = await auth_client.put(
            self.URL,
            json={
                "filters": {"block_gaming_content": True, "block_social_content": True}
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["changed"] is True
        assert data["applied"] is True
        assert data["filters"]["block_social_content"] is True
        assert set(data["filters"]) == PROFILE_CONTENT_FILTER_FLAGS
        authenticated_client.set_profile_content_filters.assert_called_once_with(
            "profile-1", {"block_social_content": True}, network_id="network-123"
        )

    async def test_applied_false_when_readback_differs(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        authenticated_client.get_network = AsyncMock(return_value=network_payload())
        authenticated_client.get_profile_dns_policies = AsyncMock(
            side_effect=[policies_payload(), policies_payload()]
        )
        authenticated_client.set_profile_content_filters = AsyncMock(
            return_value=make_raw_response({})
        )

        response = await auth_client.put(
            self.URL, json={"filters": {"block_social_content": True}}
        )

        data = response.json()
        assert data["changed"] is True
        assert data["applied"] is False
        assert authenticated_client.set_profile_content_filters.call_count == 1

    async def test_no_op_when_unchanged(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        authenticated_client.get_network = AsyncMock(return_value=network_payload())
        authenticated_client.get_profile_dns_policies = AsyncMock(
            return_value=policies_payload({"block_social_content": True})
        )
        authenticated_client.set_profile_content_filters = AsyncMock()

        response = await auth_client.put(
            self.URL, json={"filters": {"block_social_content": True}}
        )

        assert response.status_code == 200
        data = response.json()
        assert data["changed"] is False
        assert data["applied"] is True
        assert data["success"] is True
        assert data["filters"]["block_social_content"] is True
        authenticated_client.set_profile_content_filters.assert_not_called()

    @pytest.mark.parametrize("enabled", [False, None])
    async def test_dns_policies_disabled_returns_409_without_writing(
        self, auth_client, authenticated_client, experimental_writes_enabled, enabled
    ):
        payload = (
            network_payload(enabled=False)
            if enabled is False
            else make_raw_response({"url": "/2.2/networks/network-123"})
        )
        authenticated_client.get_network = AsyncMock(return_value=payload)
        authenticated_client.set_profile_content_filters = AsyncMock()

        response = await auth_client.put(
            self.URL, json={"filters": {"block_social_content": True}}
        )

        assert response.status_code == 409
        assert response.json()["type"] == "dns_policies_disabled"
        authenticated_client.set_profile_content_filters.assert_not_called()

    @pytest.mark.parametrize(
        "body",
        [
            {"filters": {}},
            {},
            {"filters": {"block_social_content": "yes"}},
            {"filters": {"block_social_content": 1}},
            {"filters": {"nope": True}},
        ],
    )
    async def test_invalid_body_rejected_before_any_sdk_call(
        self, auth_client, authenticated_client, experimental_writes_enabled, body
    ):
        authenticated_client.get_network = AsyncMock()
        authenticated_client.set_profile_content_filters = AsyncMock()

        response = await auth_client.put(self.URL, json=body)

        assert response.status_code == 422
        authenticated_client.get_network.assert_not_called()
        authenticated_client.set_profile_content_filters.assert_not_called()

    async def test_unknown_keys_are_listed(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        response = await auth_client.put(
            self.URL, json={"filters": {"zzz": True, "aaa": False}}
        )

        assert response.status_code == 422
        assert "aaa, zzz" in response.text

    async def test_premium_required_surfaces_as_402_and_is_not_retried(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        authenticated_client.get_network = AsyncMock(return_value=network_payload())
        authenticated_client.get_profile_dns_policies = AsyncMock(
            return_value=policies_payload()
        )
        authenticated_client.set_profile_content_filters = AsyncMock(
            side_effect=EeroPremiumRequiredException("content filters")
        )

        response = await auth_client.put(
            self.URL, json={"filters": {"block_social_content": True}}
        )

        assert response.status_code == 402
        assert authenticated_client.set_profile_content_filters.call_count == 1

    async def test_invalid_profile_id_rejected(
        self, auth_client, authenticated_client, experimental_writes_enabled
    ):
        authenticated_client.set_profile_content_filters = AsyncMock()

        response = await auth_client.put(
            f"/api/profiles/{quote('prof..1', safe='')}/content-filters",
            json={"filters": {"block_social_content": True}},
        )

        assert response.status_code == 400
        authenticated_client.set_profile_content_filters.assert_not_called()
