"""Mesh topology: backhaul fields on normalize_eero and parent resolution.

Ported from homeassistant-eero ``tests/test_mesh_topology.py`` (PR #82),
plus loop handling and a live-captured network.
"""

from __future__ import annotations

import copy
from typing import Any

import pytest

from app.mesh_topology import resolve_mesh
from app.transformers import normalize_eero

# Network 3401709 on 2026-12-22, read with eero-api ``get_eeros`` while
# Hallway's cable was unplugged. Only the fields the resolver reads are kept
# (no MACs, serials or IPs); the non-WAN Ethernet entries are omitted.
# Backyard and Garage reach Kitchen through a switch on its port 2.
LIVE_2026_12_22: list[dict[str, Any]] = [
    {
        "url": "/2.2/eeros/43252733",
        "location": "Kitchen",
        "model": "eero Max 7",
        "gateway": True,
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
                    "neighbor": {"type": None, "metadata": {}},
                }
            ]
        },
    },
    {
        "url": "/2.2/eeros/21004232",
        "location": "Backyard",
        "model": "eero Pro 6",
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
                        "metadata": {
                            "location": "Kitchen",
                            "url": "/2.2/eeros/43252733",
                            "port_name": "2",
                        },
                    },
                }
            ]
        },
    },
    {
        "url": "/2.2/eeros/8823438",
        "location": "Garage",
        "model": "eero Pro 6",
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
                        "metadata": {
                            "location": "Kitchen",
                            "url": "/2.2/eeros/43252733",
                            "port_name": "2",
                        },
                    },
                }
            ]
        },
    },
    {
        "url": "/2.2/eeros/43251468",
        "location": "Hallway",
        "model": "eero Max 7",
        "gateway": False,
        "wired": False,
        "connection_type": "WIRELESS",
        "mesh_quality_bars": 5,
        "wireless_upstream_node": {
            "name": "Kitchen",
            "primary_mesh_radio": "6GHz",
            "node_or_proxied_node_id": 797002655,
            "is_proxied_node": False,
        },
        "ethernet_status": {"statuses": []},
    },
]


def wan_status(
    url: str | None = None,
    location: str | None = None,
    *,
    neighbor_type: Any = "EERO",
    is_wan: bool = True,
    has_carrier: bool | None = True,
) -> dict[str, Any]:
    metadata: dict[str, Any] = {}
    if location is not None:
        metadata["location"] = location
    if url is not None:
        metadata["url"] = url
    status: dict[str, Any] = {
        "isWanPort": is_wan,
        "isLeafWiredToUpstream": False,
        "neighbor": {"type": neighbor_type, "metadata": metadata},
    }
    if has_carrier is not None:
        status["hasCarrier"] = has_carrier
    return status


def eero(eero_id: str, location: str, **fields: Any) -> dict[str, Any]:
    data: dict[str, Any] = {
        "url": f"/2.2/eeros/{eero_id}",
        "location": location,
        "gateway": False,
        "wired": True,
        "connection_type": "WIRED",
        "mesh_quality_bars": 5,
        "wireless_upstream_node": None,
        "ethernet_status": {"statuses": []},
    }
    data.update(fields)
    return data


def wired_to(eero_id: str, location: str, parent_id: str, parent_location: str):
    return eero(
        eero_id,
        location,
        ethernet_status={
            "statuses": [wan_status(f"/2.2/eeros/{parent_id}", parent_location)]
        },
    )


def wireless_to(eero_id: str, location: str, parent: Any, **fields: Any):
    node = {
        "name": parent,
        "primary_mesh_radio": "6GHz",
        "node_or_proxied_node_id": 12345,
        "is_proxied_node": False,
    }
    return eero(
        eero_id,
        location,
        **{
            "wired": False,
            "connection_type": "WIRELESS",
            "mesh_quality_bars": 3,
            "wireless_upstream_node": node,
            **fields,
        },
    )


GATEWAY = eero("g", "Living Room", gateway=True)


def parents(*raw: dict[str, Any]) -> dict[str, str | None]:
    links = resolve_mesh([normalize_eero(r) for r in raw])
    return {eero_id: link.upstream_id for eero_id, link in links.items()}


# --- backhaul fields ---------------------------------------------------------


class TestBackhaulType:
    def test_wired_bool_wins_over_connection_type(self):
        assert (
            normalize_eero(eero("a", "A", connection_type="WIRELESS"))["backhaul_type"]
            == "wired"
        )
        assert (
            normalize_eero(eero("a", "A", wired=False, connection_type="WIRED"))[
                "backhaul_type"
            ]
            == "wireless"
        )

    @pytest.mark.parametrize(
        ("value", "expected"),
        [("WIRED", "wired"), ("Wireless", "wireless"), ("wired", "wired")],
    )
    def test_falls_back_to_connection_type(self, value, expected):
        raw = eero("a", "A", connection_type=value)
        del raw["wired"]
        assert normalize_eero(raw)["backhaul_type"] == expected

    @pytest.mark.parametrize("garbage", ["mesh", "", None, 3, ["wired"], {"a": 1}])
    def test_unknown_when_neither_field_is_usable(self, garbage):
        raw = eero("a", "A", connection_type=garbage)
        del raw["wired"]
        normalized = normalize_eero(raw)
        assert normalized["backhaul_type"] == "unknown"
        # The legacy boolean is unchanged for existing API consumers.
        assert normalized["wired"] is False

    def test_mesh_quality_bars_pass_through_on_wired(self):
        # eero reports 5 bars on a wired backhaul; the API keeps the value.
        assert normalize_eero(eero("a", "A"))["mesh_quality_bars"] == 5


class TestBackhaulBand:
    def test_band_on_wireless(self):
        assert normalize_eero(wireless_to("w", "W", "G"))["backhaul_band"] == "6GHz"

    def test_no_band_on_wired_even_with_a_block(self):
        raw = eero(
            "a", "A", wireless_upstream_node={"name": "X", "primary_mesh_radio": "5GHz"}
        )
        assert normalize_eero(raw)["backhaul_band"] is None

    @pytest.mark.parametrize("radio", [None, "", 5, ["6GHz"]])
    def test_odd_band_values_are_none(self, radio):
        raw = wireless_to("w", "W", "G")
        raw["wireless_upstream_node"]["primary_mesh_radio"] = radio
        assert normalize_eero(raw)["backhaul_band"] is None


# --- live network --------------------------------------------------------------


class TestLiveNetwork:
    def test_every_eero_resolves_to_the_gateway(self):
        links = resolve_mesh([normalize_eero(r) for r in LIVE_2026_12_22])
        assert links["43252733"].upstream_id is None
        assert links["21004232"].upstream_id == "43252733"
        assert links["8823438"].upstream_id == "43252733"
        assert links["43251468"].upstream_id == "43252733"
        assert links["43251468"].upstream_location == "Kitchen"
        assert [c["location"] for c in links["43252733"].downstream] == [
            "Backyard",
            "Garage",
            "Hallway",
        ]

    def test_backhaul_fields(self):
        by_id = {e["id"]: e for e in map(normalize_eero, LIVE_2026_12_22)}
        assert by_id["43252733"]["backhaul_type"] == "wired"
        assert by_id["21004232"]["backhaul_type"] == "wired"
        assert by_id["43251468"]["backhaul_type"] == "wireless"
        assert by_id["43251468"]["backhaul_band"] == "6GHz"
        assert by_id["43251468"]["mesh_quality_bars"] == 5

    def test_proxied_node_id_is_never_used(self):
        raw = copy.deepcopy(LIVE_2026_12_22)
        raw[3]["wireless_upstream_node"]["name"] = "Nowhere"
        raw[3]["wireless_upstream_node"]["node_or_proxied_node_id"] = 43252733
        links = resolve_mesh([normalize_eero(r) for r in raw])
        assert links["43251468"].upstream_id is None


# --- wired resolution --------------------------------------------------------


class TestWired:
    def test_resolves_by_url(self):
        assert parents(GATEWAY, wired_to("c", "Garage", "g", "Living Room"))["c"] == "g"

    def test_url_wins_over_a_conflicting_location(self):
        result = parents(
            GATEWAY, eero("o", "Den"), wired_to("c", "Garage", "o", "Living Room")
        )
        assert result["c"] == "o"

    def test_falls_back_to_location_when_url_missing_or_unknown(self):
        missing = eero(
            "c",
            "Garage",
            ethernet_status={"statuses": [wan_status(location="Living Room")]},
        )
        unknown = eero(
            "c",
            "Garage",
            ethernet_status={"statuses": [wan_status("/2.2/eeros/zzz", "Living Room")]},
        )
        assert parents(GATEWAY, missing)["c"] == "g"
        assert parents(GATEWAY, unknown)["c"] == "g"

    def test_missing_carrier_still_resolves(self):
        raw = eero(
            "c",
            "Garage",
            ethernet_status={
                "statuses": [wan_status("/2.2/eeros/g", has_carrier=None)]
            },
        )
        assert parents(GATEWAY, raw)["c"] == "g"

    @pytest.mark.parametrize(
        "status",
        [
            wan_status("/2.2/eeros/g", "Living Room", has_carrier=False),
            wan_status("/2.2/eeros/g", "Living Room", is_wan=False),
            wan_status("/2.2/eeros/g", "Living Room", neighbor_type="DEVICE"),
            wan_status("/2.2/eeros/g", "Living Room", neighbor_type="eero"),
            wan_status("/2.2/eeros/g", "Living Room", neighbor_type=None),
        ],
        ids=["no-carrier", "not-wan", "not-eero", "type-case", "modem"],
    )
    def test_uplink_that_does_not_qualify_gives_no_parent(self, status):
        raw = eero("c", "Garage", ethernet_status={"statuses": [status]})
        assert parents(GATEWAY, raw)["c"] is None

    def test_picks_the_qualifying_status_among_several(self):
        raw = eero(
            "c",
            "Garage",
            ethernet_status={
                "statuses": [
                    wan_status("/2.2/eeros/zzz", is_wan=False),
                    wan_status("/2.2/eeros/zzz", neighbor_type="DEVICE"),
                    wan_status("/2.2/eeros/g", "Living Room"),
                ]
            },
        )
        assert parents(GATEWAY, raw)["c"] == "g"

    def test_ambiguous_location_without_url_is_none(self):
        child = eero(
            "c", "Garage", ethernet_status={"statuses": [wan_status(location="Hall")]}
        )
        assert parents(eero("a", "Hall"), eero("b", "Hall"), child)["c"] is None

    def test_never_resolves_to_itself(self):
        assert parents(wired_to("c", "Garage", "c", "Garage"))["c"] is None


# --- wireless resolution -----------------------------------------------------


class TestWireless:
    def test_unique_name_match(self):
        assert (
            parents(eero("k", "Kitchen"), wireless_to("w", "Attic", "Kitchen"))["w"]
            == "k"
        )

    def test_ambiguous_name_is_none(self):
        result = parents(
            eero("a", "Hall"), eero("b", "Hall"), wireless_to("w", "Attic", "Hall")
        )
        assert result["w"] is None

    def test_name_matching_nobody_or_only_itself_is_none(self):
        assert (
            parents(eero("k", "Kitchen"), wireless_to("w", "Attic", "Nope"))["w"]
            is None
        )
        assert (
            parents(eero("k", "Kitchen"), wireless_to("w", "Attic", "Attic"))["w"]
            is None
        )

    def test_ignores_a_wired_uplink_entry(self):
        raw = wireless_to(
            "w",
            "Attic",
            "Kitchen",
            ethernet_status={"statuses": [wan_status("/2.2/eeros/g", "Living Room")]},
        )
        assert parents(GATEWAY, eero("k", "Kitchen"), raw)["w"] == "k"


# --- gateway, odd shapes, unknown --------------------------------------------


class TestGatewayAndOddShapes:
    def test_gateway_has_no_parent_even_with_an_eero_neighbor(self):
        gateway = eero(
            "g",
            "Living Room",
            gateway=True,
            ethernet_status={"statuses": [wan_status("/2.2/eeros/o", "Den")]},
        )
        assert parents(gateway, eero("o", "Den"))["g"] is None

    def test_is_gateway_flag_also_counts(self):
        gateway = eero("g", "Living Room", is_gateway=True)
        del gateway["gateway"]
        assert (
            parents(gateway, wired_to("c", "Garage", "g", "Living Room"))["g"] is None
        )

    def test_unknown_backhaul_has_no_parent(self):
        raw = wired_to("c", "Garage", "g", "Living Room")
        del raw["wired"], raw["connection_type"]
        assert parents(GATEWAY, raw)["c"] is None

    @pytest.mark.parametrize(
        "node", [None, "Kitchen", 3, [], {}, {"name": None}, {"name": 3}, {"name": ""}]
    )
    def test_odd_wireless_upstream_node_never_raises(self, node):
        raw = wireless_to("w", "Attic", "Kitchen", wireless_upstream_node=node)
        assert parents(eero("k", "Kitchen"), raw)["w"] is None

    @pytest.mark.parametrize(
        "ethernet_status",
        [None, "x", [], {"statuses": None}, {"statuses": "x"}, {"statuses": [None, 3]}],
    )
    def test_odd_ethernet_status_never_raises(self, ethernet_status):
        raw = eero("c", "Garage", ethernet_status=ethernet_status)
        assert parents(GATEWAY, raw)["c"] is None

    def test_eero_without_id_is_left_out_but_can_still_be_a_parent_by_name(self):
        nameless = eero("x", "Kitchen")
        nameless["url"] = None
        links = resolve_mesh(
            [
                normalize_eero(nameless),
                normalize_eero(wireless_to("w", "Attic", "Kitchen")),
            ]
        )
        assert set(links) == {"w"}
        assert links["w"].upstream_location == "Kitchen"
        assert links["w"].upstream_id is None

    def test_child_without_id_is_not_listed_downstream(self):
        nameless = wireless_to("x", "Attic", "Kitchen")
        nameless["url"] = None
        links = resolve_mesh(
            [
                normalize_eero(eero("k", "Kitchen", gateway=True)),
                normalize_eero(nameless),
                normalize_eero(wireless_to("w", "Den", "Kitchen")),
            ]
        )
        assert links["k"].downstream == [{"id": "w", "location": "Den"}]

    def test_empty_network(self):
        assert resolve_mesh([]) == {}


# --- multi-hop, loops, downstream ----------------------------------------------


class TestChainsAndLoops:
    def test_gateway_wired_wireless_chain(self):
        links = resolve_mesh(
            [
                normalize_eero(r)
                for r in (
                    GATEWAY,
                    wired_to("m", "Middle", "g", "Living Room"),
                    wireless_to("t", "Tail", "Middle"),
                )
            ]
        )
        assert links["m"].upstream_id == "g"
        assert links["t"].upstream_id == "m"
        assert links["g"].downstream == [{"id": "m", "location": "Middle"}]
        assert links["m"].downstream == [{"id": "t", "location": "Tail"}]
        assert links["t"].downstream == []

    def test_two_node_loop_is_unresolved(self):
        result = parents(
            GATEWAY, wireless_to("a", "A", "B"), wireless_to("b", "B", "A")
        )
        assert result == {"g": None, "a": None, "b": None}

    def test_loop_leaves_a_tail_into_it_resolved(self):
        result = parents(
            GATEWAY,
            wireless_to("a", "A", "B"),
            wireless_to("b", "B", "A"),
            wireless_to("t", "T", "A"),
        )
        assert result["a"] is None
        assert result["b"] is None
        assert result["t"] == "a"

    def test_downstream_keeps_one_entry_per_child_sorted(self):
        links = resolve_mesh(
            [
                normalize_eero(r)
                for r in (
                    GATEWAY,
                    wired_to("z", "Zeta", "g", "Living Room"),
                    wired_to("a2", "Alpha", "g", "Living Room"),
                    wired_to("a1", "Alpha", "g", "Living Room"),
                )
            ]
        )
        assert [c["id"] for c in links["g"].downstream] == ["a1", "a2", "z"]
