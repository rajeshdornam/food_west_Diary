import logging
from typing import Any
from uuid import uuid4

from .models import build_record
from .storage import JsonStorage
from .validation import validate_record


logger = logging.getLogger("food_waste")
RECORD_FIELDS = ("food_name", "category", "quantity", "unit", "date", "reason", "notes")


def _form_fields(payload: dict[str, Any]) -> dict[str, Any]:
    return {field: payload.get(field, "") for field in RECORD_FIELDS}


class ValidationError(ValueError):
    def __init__(self, errors: dict[str, str]):
        self.errors = errors
        super().__init__("The record contains invalid fields.")


class RecordService:
    def __init__(self, storage: JsonStorage | None = None):
        self.storage = storage or JsonStorage()

    def list(self) -> list[dict[str, Any]]:
        return sorted(self.storage.load(), key=lambda row: (row["date"], row.get("created_at", "")), reverse=True)

    def create(self, payload: dict[str, Any]) -> dict[str, Any]:
        errors = validate_record(payload)
        if errors:
            raise ValidationError(errors)
        records = self.storage.load()
        record = build_record(_form_fields(payload))
        records.append(record)
        self.storage.save(records)
        return record

    def update(self, record_id: str, payload: dict[str, Any]) -> dict[str, Any] | None:
        errors = validate_record(payload)
        if errors:
            raise ValidationError(errors)
        records = self.storage.load()
        for index, existing in enumerate(records):
            if existing["id"] == record_id:
                updated = build_record(
                    {
                        **_form_fields(payload),
                        "id": record_id,
                        "created_at": existing.get("created_at"),
                    },
                    sample=existing.get("is_sample", False),
                )
                records[index] = updated
                self.storage.save(records)
                return updated
        return None

    def delete(self, record_id: str) -> bool:
        records = self.storage.load()
        remaining = [row for row in records if row["id"] != record_id]
        if len(remaining) == len(records):
            return False
        self.storage.save(remaining)
        return True

    def import_rows(self, rows: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        records = self.storage.load()
        imported = []
        errors = []
        for row_number, row in enumerate(rows, start=2):
            payload = _form_fields(row)
            row_errors = validate_record(payload)
            if row_errors:
                logger.warning("CSV import row %d rejected: %s", row_number, row_errors)
                errors.append({"row": row_number, "errors": list(row_errors.values())})
                continue
            record = build_record(payload)
            record["id"] = str(uuid4())
            records.append(record)
            imported.append(record)
        if imported:
            self.storage.save(records)
        return imported, errors

