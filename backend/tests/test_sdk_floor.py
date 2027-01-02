"""The installed eero-api must satisfy the floor declared in pyproject.toml.

The floor moves when a feature relies on a newer SDK (8.4.1 live-verified
``create_burst_reporter``, eero-ui#458; 8.5.2 adds the Multi-Admin network
merge, the JSON-body ``set_sqm``, profile-backed schedules with capitalised
days, the profile content-filter setter and the cache-placeholder fix; 8.5.3
live-verified create/delete profile, profile schedule update and power-saving
schedule create/update/delete on 2026-12-03, and makes power-saving ``days``
capitalised full names - ``Monday`` - raising ``EeroValidationException`` for
anything else, e.g. ``mon``; 8.5.6 carries 8.5.4's confinement of reservation
and forward envelope URLs to their own network and 8.5.5's bare-id eero and
device cache keys, and records the 2026-12-30 live tests of settings writes:
MLO mode restarts every eero, while content filters, fast transition and the
power-saving ``enable`` switch read back with no restart seen. No eero-ui
code path requires 8.5.6: the floor moves because Renovate bumps it on every
SDK release, so that each one is reviewed and locked before it ships); this
keeps ``uv.lock`` and the declared range from drifting apart.
"""

import re
import tomllib
from importlib.metadata import version
from pathlib import Path

from packaging.specifiers import SpecifierSet
from packaging.version import Version

_PYPROJECT = Path(__file__).resolve().parents[1] / "pyproject.toml"


def _declared_eero_api_specifier() -> SpecifierSet:
    deps = tomllib.loads(_PYPROJECT.read_text())["project"]["dependencies"]
    (requirement,) = [d for d in deps if re.match(r"eero-api\b", d)]
    return SpecifierSet(requirement.removeprefix("eero-api"))


def test_floor_is_at_least_8_5_6():
    """The declared floor is the latest SDK release reviewed and locked here."""
    assert Version("8.5.5") not in _declared_eero_api_specifier()
    assert Version("8.5.6") in _declared_eero_api_specifier()
    assert Version("9.0.0") not in _declared_eero_api_specifier()


def test_installed_sdk_satisfies_the_declared_floor():
    """The resolved lockfile and the declared range agree."""
    assert Version(version("eero-api")) in _declared_eero_api_specifier()
