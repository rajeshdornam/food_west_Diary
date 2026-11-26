from datetime import date
from typing import Any

from .config import CATEGORIES, REASONS, UNITS


def validate_record(payload: Any) -> dict[str, str]:
    errors: dict[str, str] = {}
    if not isinstance(payload, dict):
        return {"form": "Provide a record as a JSON object."}

    name = payload.get("food_name")
    if not isinstance(name, str) or not name.strip():
        errors["food_name"] = "Enter a food name."
    elif len(name.strip()) > 80:
        errors["food_name"] = "Food name must be 80 characters or fewer."

    if payload.get("category") not in CATEGORIES:
        errors["category"] = "Choose a valid food category."

    try:
        quantity = float(payload.get("quantity"))
        if not (quantity > 0 and quantity < float("inf")):
            errors["quantity"] = "Quantity must be a positive number."
    except (TypeError, ValueError):
        errors["quantity"] = "Enter a valid numeric quantity."

    if payload.get("unit") not in UNITS:
        errors["unit"] = "Choose kg, grams, or portions."

    raw_date = payload.get("date")
    try:
        parsed_date = date.fromisoformat(raw_date) if isinstance(raw_date, str) else None
        if parsed_date is None:
            raise ValueError
        if parsed_date > date.today():
            errors["date"] = "Date cannot be in the future."
    except ValueError:
        errors["date"] = "Enter a valid date."

    if payload.get("reason") not in REASONS:
        errors["reason"] = "Choose a reason for waste."

    notes = payload.get("notes", "")
    if not isinstance(notes, str) or len(notes) > 500:
        errors["notes"] = "Notes must be 500 characters or fewer."
    return errors

