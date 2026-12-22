"""Mesh topology of one network: which eero is upstream of which.

A port of homeassistant-eero's ``api/topology.py`` (PR #82, ``51538ce``),
working on :func:`app.transformers.normalize_eero` output. The payload carries
no parent ID that is safe to trust, so a parent is only named when it is
unambiguous: the eero whose URL the wired uplink reports, else the one other
eero whose location equals the reported name. An ambiguous or missing parent
is ``None``; this module never guesses.

One addition over the HA version: eeros whose reports form a loop (A says B,
B says A) are all left unresolved, so a tree built from the result always ends
at the gateway or at an unresolved eero.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class MeshLink:
    """An eero's resolved neighbors in the mesh."""

    upstream_id: str | None = None
    upstream_location: str | None = None
    downstream: list[dict[str, str | None]] = field(default_factory=list)


def _location(eero: dict[str, Any]) -> str | None:
    """The eero's location if it is a string; anything else would fail validation."""
    location = eero.get("location")
    return location if isinstance(location, str) else None


def _single(matches: list[int]) -> int | None:
    return matches[0] if len(matches) == 1 else None


def _resolve_upstream(index: int, eeros: list[dict[str, Any]]) -> int | None:
    """Index of the one other eero that is ``eeros[index]``'s parent, or None."""
    eero = eeros[index]
    if eero.get("is_gateway"):
        return None
    others = [i for i in range(len(eeros)) if i != index]
    url = eero.get("upstream_url")
    if url:
        found = _single([i for i in others if eeros[i].get("url") == url])
        if found is not None:
            return found
    name = eero.get("upstream_name")
    if name:
        return _single([i for i in others if eeros[i].get("location") == name])
    return None


def _break_loops(parents: list[int | None]) -> None:
    """Set the parent of every eero on a loop to None, in place."""
    for start in range(len(parents)):
        seen: list[int] = []
        node: int | None = start
        while node is not None and node not in seen:
            seen.append(node)
            node = parents[node]
        if node is not None:
            for member in seen[seen.index(node) :]:
                parents[member] = None


def resolve_mesh(eeros: list[dict[str, Any]]) -> dict[str, MeshLink]:
    """Resolve every eero's parent and children, keyed by eero ID.

    Args:
        eeros: Normalized eeros of one network (``normalize_eero`` output).

    Returns:
        A :class:`MeshLink` for each eero with a non-empty ID. Children are
        sorted by location, then ID.
    """
    parents = [_resolve_upstream(i, eeros) for i in range(len(eeros))]
    _break_loops(parents)

    children: dict[int, list[int]] = {}
    for child, parent in enumerate(parents):
        if parent is not None:
            children.setdefault(parent, []).append(child)

    def sort_key(i: int) -> tuple[str, str]:
        return (str(eeros[i].get("location") or ""), str(eeros[i].get("id") or ""))

    links: dict[str, MeshLink] = {}
    for i, eero in enumerate(eeros):
        eero_id = eero.get("id")
        if not eero_id:
            continue
        parent = parents[i]
        parent_id = eeros[parent].get("id") if parent is not None else None
        links[str(eero_id)] = MeshLink(
            upstream_id=str(parent_id) if parent_id else None,
            upstream_location=_location(eeros[parent]) if parent is not None else None,
            downstream=[
                {
                    "id": str(eeros[c].get("id") or ""),
                    "location": _location(eeros[c]),
                }
                for c in sorted(children.get(i, []), key=sort_key)
                # A child without an ID cannot be linked to: leave it out.
                if eeros[c].get("id")
            ],
        )
    return links
