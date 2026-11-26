import csv
import io
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

from backend import routes
from backend.analytics import build_analytics
from backend.app import create_app
from backend.reports import chart_png
from backend.reports import executive_summary
from backend.sample_data import sample_records
from backend.storage import JsonStorage, StorageError
from backend.validation import validate_record


class MemoryStorage:
    def __init__(self):
        self.records = []

    def load(self):
        return [dict(record) for record in self.records]

    def save(self, records):
        self.records = [dict(record) for record in records]


def valid_payload(**overrides):
    payload = {
        "food_name": "Spinach",
        "category": "Vegetables",
        "quantity": 0.25,
        "unit": "kg",
        "date": (date.today() - timedelta(days=1)).isoformat(),
        "reason": "Spoiled",
        "notes": "",
    }
    return {**payload, **overrides}


class FoodWasteTests(unittest.TestCase):
    def test_seed_data_is_realistic_and_uses_all_units(self):
        records = sample_records()
        self.assertEqual(len(records), 36)
        self.assertEqual({row["unit"] for row in records}, {"kg", "grams", "portions"})
        self.assertEqual({row["category"] for row in records}, {
            "Fruits", "Vegetables", "Rice and Grains", "Dairy Products",
            "Meat and Fish", "Bakery", "Other",
        })
        self.assertTrue(all(row["waste_kg"] > 0 for row in records))

    def test_validation_rejects_empty_zero_and_future_entries(self):
        self.assertIn("food_name", validate_record(valid_payload(food_name=" ")))
        self.assertIn("quantity", validate_record(valid_payload(quantity=0)))
        future = (date.today() + timedelta(days=1)).isoformat()
        self.assertIn("date", validate_record(valid_payload(date=future)))

    def test_analytics_are_calculated_from_saved_records(self):
        records = sample_records(2)
        metrics = build_analytics(records)
        self.assertEqual(metrics["record_count"], 2)
        self.assertAlmostEqual(metrics["total_waste_kg"], round(sum(row["waste_kg"] for row in records), 2))
        self.assertEqual(len(metrics["daily_trend"]), 30)

    def test_empty_diary_still_generates_an_executive_summary(self):
        self.assertIn("Add food waste entries", executive_summary([]))

    def test_corrupted_json_is_reported_instead_of_overwritten(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "records.json"
            path.write_text("{bad json", encoding="utf-8")
            with self.assertRaises(StorageError):
                JsonStorage(path).load()
            self.assertEqual(path.read_text(encoding="utf-8"), "{bad json")

    def test_json_and_csv_storage_round_trip_from_the_same_location(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "records.json"
            records = sample_records(2)
            storage = JsonStorage(path)
            storage.save(records)
            self.assertEqual(storage.load(), records)
            self.assertTrue(path.with_suffix(".csv").exists())

    def test_chart_export_is_a_png(self):
        self.assertTrue(chart_png(sample_records(3)).startswith(b"\x89PNG"))

    def test_report_endpoints_export_summary_csv_audit_and_chart(self):
        storage = MemoryStorage()
        storage.records = sample_records(2)
        client = create_app().test_client()
        with patch.object(routes.service, "storage", storage):
            summary = client.get("/api/reports/summary")
            self.assertEqual(summary.status_code, 200)
            self.assertIn("Food Waste Executive Summary", summary.get_json()["markdown"])
            self.assertTrue(client.get("/api/reports/export/csv").get_data(as_text=True).startswith("id,food_name"))
            self.assertIn("RECORD AUDIT", client.get("/api/reports/export/audit").get_data(as_text=True))
            self.assertTrue(client.get("/api/reports/export/chart").data.startswith(b"\x89PNG"))

    def test_api_create_update_delete_and_validation(self):
        storage = MemoryStorage()
        client = create_app().test_client()
        with patch.object(routes.service, "storage", storage):
            rejected = client.post("/api/records", json=valid_payload(quantity=-2))
            self.assertEqual(rejected.status_code, 400)
            created = client.post("/api/records", json=valid_payload(id="caller-id", is_sample=True))
            self.assertEqual(created.status_code, 201)
            created_record = created.get_json()
            record_id = created_record["id"]
            self.assertNotEqual(record_id, "caller-id")
            self.assertFalse(created_record["is_sample"])
            self.assertEqual(client.get("/api/records").get_json()[0]["food_name"], "Spinach")
            updated = client.put(f"/api/records/{record_id}", json=valid_payload(food_name="Kale"))
            self.assertEqual(updated.get_json()["food_name"], "Kale")
            self.assertEqual(client.delete(f"/api/records/{record_id}").status_code, 200)
            self.assertEqual(client.get("/api/records").get_json(), [])

    def test_csv_import_reports_bad_rows_and_keeps_good_ones(self):
        storage = MemoryStorage()
        client = create_app().test_client()
        with patch.object(routes.service, "storage", storage):
            body = io.StringIO()
            writer = csv.DictWriter(
                body,
                fieldnames=["food_name", "category", "quantity", "unit", "date", "reason", "is_sample"],
                extrasaction="ignore",
            )
            writer.writeheader()
            writer.writerow(valid_payload(is_sample="true"))
            writer.writerow(valid_payload(food_name="", quantity=0))
            response = client.post(
                "/api/import",
                data={"file": (io.BytesIO(body.getvalue().encode("utf-8")), "entries.csv")},
                content_type="multipart/form-data",
            )
            result = response.get_json()
            self.assertEqual(response.status_code, 200)
            self.assertEqual(result["imported_count"], 1)
            self.assertEqual(len(result["errors"]), 1)
            self.assertEqual(len(storage.records), 1)
            self.assertFalse(storage.records[0]["is_sample"])


if __name__ == "__main__":
    unittest.main()
