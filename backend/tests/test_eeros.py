"""Tests for eero node routes.

Covers the eero list and detail endpoints, with particular focus on the
issue #193 regression: the detail endpoint must not return HTTP 500 when
the Eero Cloud API returns fields in unexpected shapes.
"""

from unittest.mock import AsyncMock

from eero.exceptions import EeroNotFoundException


def make_raw_response(data, code: int = 200):
    """Helper to create a raw API response envelope."""
    return {"meta": {"code": code}, "data": data}


# A well-formed single-eero payload as returned by the Eero Cloud API.
sample_eero = {
    "url": "/2.2/eeros/eero-1",
    "serial": "SN-EERO-1",
    "mac_address": "AA:BB:CC:DD:EE:FF",
    "model": "eero Pro 6E",
    "model_number": "R010001",
    "status": "green",
    "location": "Office",
    "gateway": True,
    "os_version": "7.4.0",
    "ip_address": "192.168.4.1",
    "connected_clients_count": 12,
    "led_on": True,
    "update_available": False,
    "last_reboot": "2026-05-01T08:30:00.000Z",
}


class TestListEeros:
    """Tests for GET /api/eeros."""

    async def test_list_eeros_success(self, auth_client, authenticated_client):
        """Returns the list of eero nodes."""
        authenticated_client.get_eeros = AsyncMock(
            return_value=make_raw_response([sample_eero])
        )

        response = await auth_client.get("/api/eeros")

        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        assert data[0]["id"] == "eero-1"
        assert data[0]["model"] == "eero Pro 6E"

    async def test_list_eeros_empty(self, auth_client, authenticated_client):
        """Returns an empty list when there are no eeros."""
        authenticated_client.get_eeros = AsyncMock(return_value=make_raw_response([]))

        response = await auth_client.get("/api/eeros")

        assert response.status_code == 200
        assert response.json() == []

    async def test_list_eeros_tolerates_malformed_entry(
        self, auth_client, authenticated_client
    ):
        """A single malformed eero must not blank the whole list."""
        malformed = {"url": "/2.2/eeros/eero-2", "status": {"deeply": {"nested": 1}}}
        authenticated_client.get_eeros = AsyncMock(
            return_value=make_raw_response([sample_eero, malformed])
        )

        response = await auth_client.get("/api/eeros")

        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2


class TestGetEero:
    """Tests for GET /api/eeros/{eero_id}."""

    async def test_get_eero_success(self, auth_client, authenticated_client):
        """Returns full eero detail for a well-formed response."""
        authenticated_client.get_eero = AsyncMock(
            return_value=make_raw_response(sample_eero)
        )

        response = await auth_client.get("/api/eeros/eero-1")

        assert response.status_code == 200
        data = response.json()
        assert data["id"] == "eero-1"
        assert data["status"] == "green"
        assert data["is_gateway"] is True
        assert data["connected_clients_count"] == 12

    async def test_get_eero_nested_status_dict(self, auth_client, authenticated_client):
        """Detail endpoint handles a nested status object without a 500."""
        raw = {**sample_eero, "status": {"status": "green"}}
        authenticated_client.get_eero = AsyncMock(return_value=make_raw_response(raw))

        response = await auth_client.get("/api/eeros/eero-1")

        assert response.status_code == 200
        assert response.json()["status"] == "green"

    async def test_get_eero_dict_shaped_numeric_fields(
        self, auth_client, authenticated_client
    ):
        """Detail endpoint coerces dict-shaped numeric fields without a 500."""
        raw = {
            **sample_eero,
            "connected_clients_count": {"count": 7},
            "mesh_quality_bars": {"value": 3},
        }
        authenticated_client.get_eero = AsyncMock(return_value=make_raw_response(raw))

        response = await auth_client.get("/api/eeros/eero-1")

        assert response.status_code == 200
        data = response.json()
        assert data["connected_clients_count"] == 7
        assert data["mesh_quality_bars"] == 3

    async def test_get_eero_object_shaped_update_available(
        self, auth_client, authenticated_client
    ):
        """Detail endpoint coerces an object-shaped update_available."""
        raw = {**sample_eero, "update_available": {"min_required_firmware": "7.5"}}
        authenticated_client.get_eero = AsyncMock(return_value=make_raw_response(raw))

        response = await auth_client.get("/api/eeros/eero-1")

        assert response.status_code == 200
        assert response.json()["update_available"] is True

    async def test_get_eero_malformed_response_degrades_gracefully(
        self, auth_client, authenticated_client
    ):
        """A wholly unexpected response degrades to 200 instead of a 500."""
        raw = {
            "url": "/2.2/eeros/eero-1",
            "serial": "SN-EERO-1",
            "model": "eero",
            "status": {"value": {"unexpected": "shape"}},
            "bands": [{"band": "2.4"}],
            "bssids_with_bands": ["not-a-dict"],
        }
        authenticated_client.get_eero = AsyncMock(return_value=make_raw_response(raw))

        response = await auth_client.get("/api/eeros/eero-1")

        assert response.status_code == 200
        data = response.json()
        assert data["serial"] == "SN-EERO-1"

    async def test_get_eero_not_found(self, auth_client, authenticated_client):
        """EeroNotFoundException maps to a 404 response (phase-6.0-revamp.md § 3.4)."""
        authenticated_client.get_eero = AsyncMock(
            side_effect=EeroNotFoundException("eero", "missing")
        )

        response = await auth_client.get("/api/eeros/missing")

        assert response.status_code == 404
        assert response.json()["detail"] == "Eero not found."

    async def test_get_eero_requires_auth(self, async_client, mock_eero_client):
        """Unauthenticated requests are rejected."""
        mock_eero_client.is_authenticated = False

        response = await async_client.get("/api/eeros/eero-1")

        assert response.status_code == 401


# Gateway, a wired node and a wireless node, shaped like the live payload
# (see tests/test_mesh_topology.py for the full rule coverage).
_mesh_gateway = {
    **sample_eero,
    "wired": True,
    "connection_type": "WIRED",
    "mesh_quality_bars": 5,
}
_mesh_wired = {
    "url": "/2.2/eeros/eero-2",
    "serial": "SN-EERO-2",
    "mac_address": "AA:BB:CC:DD:EE:02",
    "model": "eero Pro 6",
    "status": "green",
    "location": "Garage",
    "gateway": False,
    "wired": True,
    "connection_type": "WIRED",
    "mesh_quality_bars": 5,
    "wireless_upstream_node": None,
    "ethernet_status": {
        "statuses": [
            {
                "isWanPort": True,
                "hasCarrier": True,
                "isLeafWiredToUpstream": False,
                "neighbor": {
                    "type": "EERO",
                    "metadata": {"location": "Office", "url": "/2.2/eeros/eero-1"},
                },
            }
        ]
    },
}
_mesh_wireless = {
    "url": "/2.2/eeros/eero-3",
    "serial": "SN-EERO-3",
    "mac_address": "AA:BB:CC:DD:EE:03",
    "model": "eero Max 7",
    "status": "green",
    "location": "Hallway",
    "gateway": False,
    "wired": False,
    "connection_type": "WIRELESS",
    "mesh_quality_bars": 4,
    "wireless_upstream_node": {
        "name": "Garage",
        "primary_mesh_radio": "6GHz",
        "node_or_proxied_node_id": 797002655,
        "is_proxied_node": False,
    },
}


class TestMeshTopologyFields:
    """Backhaul and upstream/downstream fields on the list and detail routes."""

    async def test_list_resolves_a_multi_hop_mesh(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_eeros = AsyncMock(
            return_value=make_raw_response([_mesh_gateway, _mesh_wired, _mesh_wireless])
        )

        response = await auth_client.get("/api/eeros")

        assert response.status_code == 200
        by_id = {e["id"]: e for e in response.json()}
        assert by_id["eero-1"]["upstream_eero_id"] is None
        assert by_id["eero-1"]["downstream_eeros"] == [
            {"id": "eero-2", "location": "Garage"}
        ]
        assert by_id["eero-2"]["backhaul_type"] == "wired"
        assert by_id["eero-2"]["upstream_eero_id"] == "eero-1"
        assert by_id["eero-2"]["upstream_location"] == "Office"
        assert by_id["eero-2"]["downstream_eeros"] == [
            {"id": "eero-3", "location": "Hallway"}
        ]
        # Wired keeps eero's reported bars.
        assert by_id["eero-2"]["mesh_quality_bars"] == 5
        assert by_id["eero-3"]["backhaul_type"] == "wireless"
        assert by_id["eero-3"]["backhaul_band"] == "6GHz"
        assert by_id["eero-3"]["upstream_eero_id"] == "eero-2"

    async def test_list_unknown_backhaul(self, auth_client, authenticated_client):
        authenticated_client.get_eeros = AsyncMock(
            return_value=make_raw_response([sample_eero])
        )

        data = (await auth_client.get("/api/eeros")).json()

        assert data[0]["backhaul_type"] == "unknown"
        assert data[0]["wired"] is False
        assert data[0]["backhaul_band"] is None
        assert data[0]["downstream_eeros"] == []

    async def test_detail_resolves_from_the_eero_list(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_eero = AsyncMock(
            return_value=make_raw_response(_mesh_wireless)
        )
        authenticated_client.get_eeros = AsyncMock(
            return_value=make_raw_response([_mesh_gateway, _mesh_wired, _mesh_wireless])
        )

        data = (await auth_client.get("/api/eeros/eero-3")).json()

        assert data["backhaul_type"] == "wireless"
        assert data["backhaul_band"] == "6GHz"
        assert data["upstream_eero_id"] == "eero-2"
        assert data["upstream_location"] == "Garage"
        assert data["downstream_eeros"] == []

    async def test_detail_still_loads_when_the_list_fails(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_eero = AsyncMock(
            return_value=make_raw_response(_mesh_wireless)
        )
        authenticated_client.get_eeros = AsyncMock(
            side_effect=EeroNotFoundException("network", "missing")
        )

        response = await auth_client.get("/api/eeros/eero-3")

        assert response.status_code == 200
        data = response.json()
        assert data["backhaul_type"] == "wireless"
        assert data["upstream_eero_id"] is None

    async def test_detail_record_wins_over_a_stale_list(
        self, auth_client, authenticated_client
    ):
        # The cached list still has eero-3 under eero-2; the fresh detail says it
        # is now the gateway, so it must not report an upstream.
        authenticated_client.get_eero = AsyncMock(
            return_value=make_raw_response({**_mesh_wireless, "gateway": True})
        )
        authenticated_client.get_eeros = AsyncMock(
            return_value=make_raw_response([_mesh_gateway, _mesh_wired, _mesh_wireless])
        )

        data = (await auth_client.get("/api/eeros/eero-3")).json()

        assert data["is_gateway"] is True
        assert data["upstream_eero_id"] is None
        assert data["upstream_location"] is None

    async def test_non_string_location_does_not_degrade_the_parent(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_eeros = AsyncMock(
            return_value=make_raw_response(
                [_mesh_gateway, {**_mesh_wired, "location": 42}, _mesh_wireless]
            )
        )

        response = await auth_client.get("/api/eeros")

        assert response.status_code == 200
        by_id = {e["id"]: e for e in response.json()}
        assert by_id["eero-1"]["status"] != "unknown"
        assert by_id["eero-1"]["downstream_eeros"] == [
            {"id": "eero-2", "location": None}
        ]

    async def test_detail_survives_a_non_finite_number_in_another_eero(
        self, auth_client, authenticated_client
    ):
        authenticated_client.get_eero = AsyncMock(
            return_value=make_raw_response(_mesh_wireless)
        )
        authenticated_client.get_eeros = AsyncMock(
            return_value=make_raw_response(
                [{**_mesh_gateway, "mesh_quality_bars": "1e309"}, _mesh_wireless]
            )
        )

        response = await auth_client.get("/api/eeros/eero-3")

        assert response.status_code == 200
        assert response.json()["upstream_eero_id"] is None
