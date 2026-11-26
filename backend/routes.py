import logging
from datetime import date

from flask import Blueprint, Response, jsonify, request
from werkzeug.exceptions import HTTPException

from .analytics import build_analytics
from .config import CATEGORIES, DAILY_GOAL_KG, JSON_FILE, ROOT_DIR
from .reports import audit_log, chart_png, executive_summary
from .sample_data import sample_records
from .service import RecordService, ValidationError
from .storage import StorageError, read_csv_rows


api = Blueprint("api", __name__, url_prefix="/api")
service = RecordService()
logger = logging.getLogger("food_waste")


@api.get("/health")
def health():
    return jsonify({"status": "ok", "date": date.today().isoformat()})


@api.get("/meta")
def metadata():
    return jsonify({
        "categories": CATEGORIES,
        "units": ["kg", "grams", "portions"],
        "reasons": ["Spoiled", "Over-prepared", "Plate leftovers", "Expired", "Storage issue", "Other"],
        "daily_goal_kg": DAILY_GOAL_KG,
        "storage_file": str(JSON_FILE.relative_to(ROOT_DIR.parent)),
    })


@api.get("/records")
def get_records():
    records = service.list()
    query = request.args.get("q", "").strip().casefold()
    category = request.args.get("category", "")
    start = request.args.get("start", "")
    end = request.args.get("end", "")
    if query:
        records = [row for row in records if query in row["food_name"].casefold()]
    if category:
        records = [row for row in records if row["category"] == category]
    if start:
        records = [row for row in records if row["date"] >= start]
    if end:
        records = [row for row in records if row["date"] <= end]
    return jsonify(records)


@api.post("/records")
def create_record():
    try:
        record = service.create(request.get_json(silent=True))
        return jsonify(record), 201
    except ValidationError as error:
        return jsonify({"message": str(error), "errors": error.errors}), 400


@api.put("/records/<record_id>")
def update_record(record_id):
    try:
        record = service.update(record_id, request.get_json(silent=True))
        if record is None:
            return jsonify({"message": "Record not found."}), 404
        return jsonify(record)
    except ValidationError as error:
        return jsonify({"message": str(error), "errors": error.errors}), 400


@api.delete("/records/<record_id>")
def delete_record(record_id):
    if not service.delete(record_id):
        return jsonify({"message": "Record not found."}), 404
    return jsonify({"deleted": True})


@api.get("/analytics")
def analytics():
    return jsonify(build_analytics(service.list()))


@api.get("/reports/summary")
def summary():
    records = service.list()
    return jsonify({"markdown": executive_summary(records), "metrics": build_analytics(records)})


@api.get("/reports/export/<kind>")
def export(kind):
    records = service.list()
    if kind == "csv":
        from .storage import CsvStorage
        import io
        output = io.StringIO()
        import csv
        writer = csv.DictWriter(output, fieldnames=CsvStorage.fieldnames)
        writer.writeheader()
        writer.writerows(records)
        return Response(output.getvalue(), mimetype="text/csv", headers={"Content-Disposition": "attachment; filename=food-waste-records.csv"})
    if kind == "markdown":
        return Response(executive_summary(records), mimetype="text/markdown", headers={"Content-Disposition": "attachment; filename=food-waste-summary.md"})
    if kind == "audit":
        return Response(audit_log(records), mimetype="text/plain", headers={"Content-Disposition": "attachment; filename=food-waste-audit.txt"})
    if kind == "chart":
        return Response(chart_png(records), mimetype="image/png", headers={"Content-Disposition": "attachment; filename=food-waste-chart.png"})
    return jsonify({"message": "Unsupported export format."}), 404


@api.post("/import")
def import_csv():
    uploaded = request.files.get("file")
    if not uploaded or not uploaded.filename:
        return jsonify({"message": "Choose a CSV file to import."}), 400
    rows, parse_errors = read_csv_rows(uploaded.stream)
    imported, validation_errors = service.import_rows(rows)
    return jsonify({
        "imported_count": len(imported),
        "errors": parse_errors + validation_errors,
        "message": f"Imported {len(imported)} valid row(s); {len(parse_errors) + len(validation_errors)} row(s) need attention.",
    })


@api.post("/settings/clear-samples")
def clear_samples():
    records = service.list()
    remaining = [row for row in records if not row.get("is_sample", False)]
    service.storage.save(remaining)
    return jsonify({"removed": len(records) - len(remaining), "remaining": len(remaining)})


@api.post("/settings/reset")
def reset():
    records = sample_records()
    service.storage.save(records)
    return jsonify({"restored": len(records)})


@api.errorhandler(StorageError)
def handle_storage_error(error):
    logger.error("Storage operation failed: %s", error)
    return jsonify({"message": str(error)}), 500


@api.errorhandler(HTTPException)
def handle_http_error(error):
    return jsonify({"message": error.description}), error.code


@api.errorhandler(Exception)
def handle_unexpected_error(error):
    logger.exception("Unexpected API error")
    return jsonify({"message": "The request could not be completed. Check the server log for details."}), 500

