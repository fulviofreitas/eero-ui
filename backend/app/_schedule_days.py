"""Weekday-name helpers shared by profile and power-saving schedules.

The eero API only accepts capitalised full weekday names (``Monday``); it
refuses ``mon`` and ``monday`` with form errors (live-verified 2026-12-03,
eero-api 8.5.3). The SDK's own ``ALL_DAYS`` is the canonical list.
"""

from typing import Any

from eero.api.schedule import ALL_DAYS

#: Lower-cased full name -> canonical capitalised name.
DAYS_BY_LOWER: dict[str, str] = {day.lower(): day for day in ALL_DAYS}

#: Lower-cased 3-letter abbreviation -> canonical name (``mon`` -> ``Monday``).
DAYS_BY_ABBREVIATION: dict[str, str] = {day[:3].lower(): day for day in ALL_DAYS}


def capitalise_days(days: Any) -> list[str]:
    """Capitalise known weekday names read back from the API.

    Accepts any case and the 3-letter abbreviations; unknown values are
    passed through untouched. A non-list yields ``[]``.
    """
    if not isinstance(days, list):
        return []
    return [
        (
            (
                DAYS_BY_LOWER.get(d.strip().lower())
                or DAYS_BY_ABBREVIATION.get(d.strip().lower(), d)
            )
            if isinstance(d, str)
            else d
        )
        for d in days
    ]
