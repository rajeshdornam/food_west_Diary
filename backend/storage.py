import csv
import io
import json
import logging
from pathlib import Path
from typing import Any

from .config import CSV_FILE, DATA_DIR, JSON_FILE, LOG_FILE
from .sample_data import sample_records


logger = logging.getLogger("food_waste")
logger.setLevel(logging.INFO)
if not logger.handlers:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    handler = logging.FileHandler(LOG_FILE, encoding="utf-8")
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
    logger.addHandler(handler)


class StorageError(RuntimeError):
    pass


class JsonStorage:
    def __init__(self, path: Path = JSON_FILE):
        self.path = path

    def load(self) -> list[dict[str, Any]]:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        if not self.path.exists():
            records = sample_records()
            self.save(records)
            return records
        try:
            with self.path.open("r", encoding="utf-8") as file:
                data = json.load(file)
            if not isinstance(data, list) or any(not isinstance(row, dict) for row in data):
                raise ValueError("JSON root must be a list of record objects")
            return data
        except (json.JSONDecodeError, OSError, ValueError) as error:
            logger.exception("Could not read persistent JSON records")
            raise StorageError(f"Unable to read records file: {error}") from error

    def save(self, records: list[dict[str, Any]]) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        temporary = self.path.with_suffix(".tmp")
        try:
            with temporary.open("w", encoding="utf-8") as file:
                json.dump(records, file, ensure_ascii=False, indent=2)
            temporary.replace(self.path)
            CsvStorage(self.path.with_suffix(".csv")).save(records)
        except OSError as error:
            logger.exception("Could not persist records")
            raise StorageError(f"Unable to save records: {error}") from error


class CsvStorage:
    fieldnames = [
        "id", "food_name", "category", "quantity", "unit", "waste_kg",
        "date", "reason", "notes", "created_at", "is_sample",
    ]

    def __init__(self, path: Path = CSV_FILE):
        self.path = path

    def save(self, records: list[dict[str, Any]]) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        try:
            with self.path.open("w", newline="", encoding="utf-8-sig") as file:
                writer = csv.DictWriter(file, fieldnames=self.fieldnames, extrasaction="ignore")
                writer.writeheader()
                writer.writerows(records)
        except OSError as error:
            logger.exception("Could not mirror records to CSV")
            raise StorageError(f"Unable to save CSV records: {error}") from error


def read_csv_rows(file_object) -> tuple[list[dict[str, str]], list[dict[str, Any]]]:
    valid_rows: list[dict[str, str]] = []
    errors: list[dict[str, Any]] = []
    try:
        text_stream = io.TextIOWrapper(file_object, encoding="utf-8-sig", newline="")
        reader = csv.DictReader(text_stream)
        required = {"food_name", "category", "quantity", "unit", "date", "reason"}
        headers = {header.strip().lower() for header in (reader.fieldnames or [])}
        missing = required - headers
        if missing:
            return [], [{"row": 1, "errors": [f"Missing column: {column}." for column in sorted(missing)]}]
        for line_number, row in enumerate(reader, start=2):
            valid_rows.append({str(key).strip().lower(): (value or "").strip() for key, value in row.items() if key})
    except (csv.Error, UnicodeError) as error:
        logger.exception("Could not parse uploaded CSV")
        errors.append({"row": 0, "errors": [f"Unable to parse CSV: {error}"]})
    return valid_rows, errors

