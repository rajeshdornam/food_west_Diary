from datetime import date
from typing import Any
from uuid import uuid4

from .config import CATEGORIES, REASONS, UNITS


def build_record(payload: dict[str, Any], *, sample: bool = False) -> dict[str, Any]:
    """Convert a validated form payload to the canonical persisted record."""
    quantity = float(payload["quantity"])
    unit = payload["unit"]
    waste_kg = quantity if unit == "kg" else quantity / 1000 if unit == "grams" else quantity * 0.15
    return {
        "id": str(payload.get("id") or uuid4()),
        "food_name": payload["food_name"].strip(),
        "category": payload["category"],
        "quantity": quantity,
        "unit": unit,
        "waste_kg": round(waste_kg, 4),
        "date": payload["date"],
        "reason": payload["reason"],
        "notes": payload.get("notes", "").strip(),
        "created_at": payload.get("created_at") or date.today().isoformat(),
        "is_sample": bool(sample or payload.get("is_sample", False)),
    }


def categories() -> list[str]:
    return list(CATEGORIES)


def reasons() -> list[str]:
    return list(REASONS)


def units() -> list[str]:
    return list(UNITS)

