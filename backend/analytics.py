from collections import defaultdict
from datetime import date, timedelta
from statistics import mean
from typing import Any

from .config import DAILY_GOAL_KG, DAILY_THRESHOLD_KG


def build_analytics(records: list[dict[str, Any]]) -> dict[str, Any]:
    today = date.today()
    total = sum(float(row.get("waste_kg", 0)) for row in records)
    categories: dict[str, float] = defaultdict(float)
    by_day: dict[str, float] = defaultdict(float)
    for row in records:
        categories[row["category"]] += float(row.get("waste_kg", 0))
        by_day[row["date"]] += float(row.get("waste_kg", 0))

    daily = [
        {"date": (today - timedelta(days=offset)).isoformat(),
         "label": (today - timedelta(days=offset)).strftime("%b %d"),
         "waste": round(by_day.get((today - timedelta(days=offset)).isoformat(), 0), 2)}
        for offset in range(29, -1, -1)
    ]
    weekly = []
    for start_index in range(0, len(daily), 7):
        week = daily[start_index:start_index + 7]
        weekly.append({
            "label": week[0]["label"] if week else today.strftime("%b %d"),
            "waste": round(sum(item["waste"] for item in week), 2),
        })
    monthly_totals: dict[str, float] = defaultdict(float)
    monthly_labels = []
    for offset in range(5, -1, -1):
        month_index = today.month - 1 - offset
        year = today.year + month_index // 12
        month = month_index % 12 + 1
        key = f"{year:04d}-{month:02d}"
        monthly_labels.append(key)
    for day, waste in by_day.items():
        month_key = day[:7]
        monthly_totals[month_key] += waste
    monthly = [
        {"label": date.fromisoformat(f"{key}-01").strftime("%b"), "waste": round(monthly_totals.get(key, 0), 2)}
        for key in monthly_labels
    ]

    today_waste = round(by_day.get(today.isoformat(), 0), 2)
    yesterday_waste = round(by_day.get((today - timedelta(days=1)).isoformat(), 0), 2)
    prior_7 = sum(by_day.get((today - timedelta(days=offset)).isoformat(), 0) for offset in range(7, 14))
    current_7 = sum(by_day.get((today - timedelta(days=offset)).isoformat(), 0) for offset in range(7))
    category_rows = [
        {"category": category, "waste": round(waste, 2), "share": round(waste / total * 100, 1) if total else 0}
        for category, waste in sorted(categories.items(), key=lambda item: item[1], reverse=True)
    ]
    top = category_rows[0] if category_rows else None
    alerts = [
        {"type": "warning", "message": f"Today's waste is {today_waste:.2f} kg, above the {DAILY_THRESHOLD_KG:.1f} kg daily threshold."}
        for _ in [0] if today_waste > DAILY_THRESHOLD_KG
    ]
    if not alerts and today_waste > DAILY_GOAL_KG:
        alerts.append({"type": "notice", "message": "Today's waste is above the 1.5 kg reduction goal. Review today's entries for opportunities."})
    return {
        "total_waste_kg": round(total, 2),
        "today_waste_kg": today_waste,
        "yesterday_waste_kg": yesterday_waste,
        "record_count": len(records),
        "average_daily_kg": round(mean(by_day.values()), 2) if by_day else 0,
        "most_wasted_category": top["category"] if top else "—",
        "most_wasted_category_kg": top["waste"] if top else 0,
        "category_distribution": category_rows,
        "daily_trend": daily,
        "weekly_trend": weekly,
        "monthly_trend": monthly,
        "daily_comparison": [
            {"label": "Yesterday", "waste": yesterday_waste},
            {"label": "Today", "waste": today_waste},
            {"label": "Daily goal", "waste": DAILY_GOAL_KG},
        ],
        "weekly_change_percent": round((current_7 - prior_7) / prior_7 * 100, 1) if prior_7 else None,
        "reduction_goal_kg": DAILY_GOAL_KG,
        "daily_threshold_kg": DAILY_THRESHOLD_KG,
        "alerts": alerts,
    }

