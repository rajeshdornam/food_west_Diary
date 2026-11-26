import io
from datetime import date
from typing import Any

from .analytics import build_analytics


def executive_summary(records: list[dict[str, Any]]) -> str:
    metrics = build_analytics(records)
    categories = metrics["category_distribution"]
    lines = [
        "# Food Waste Executive Summary",
        f"Generated {date.today().strftime('%B %d, %Y')}",
        "",
        "## At a glance",
        f"- **Total recorded waste:** {metrics['total_waste_kg']:.2f} kg across {metrics['record_count']} entries",
        f"- **Average on recorded days:** {metrics['average_daily_kg']:.2f} kg",
        f"- **Today's waste:** {metrics['today_waste_kg']:.2f} kg",
        f"- **Highest waste category:** {metrics['most_wasted_category']} ({metrics['most_wasted_category_kg']:.2f} kg)",
        "",
        "## Category distribution",
    ]
    lines.extend(
        f"- {item['category']}: {item['waste']:.2f} kg ({item['share']:.1f}%)"
        for item in categories
    )
    if not categories:
        lines.append("- No records available yet.")
    lines.extend(["", "## Observations"])
    if categories:
        weekly_change = metrics["weekly_change_percent"]
        lines.append(f"- {metrics['most_wasted_category']} is the leading recorded waste category.")
        if weekly_change is not None and weekly_change > 0:
            lines.append(f"- Waste increased {weekly_change:.1f}% compared with the prior 7 days.")
        elif weekly_change is not None and weekly_change < 0:
            lines.append(f"- Waste decreased {abs(weekly_change):.1f}% compared with the prior 7 days.")
        else:
            lines.append("- Weekly waste is unchanged or there is not enough prior-week data for comparison.")
        if metrics["alerts"]:
            lines.extend(f"- Attention: {alert['message']}" for alert in metrics["alerts"])
        else:
            lines.append("- No daily threshold warnings at the time of generation.")
    else:
        lines.append("- Add food waste entries to produce actionable observations.")
    lines.extend(["", "## Daily trend", "| Date | Waste (kg) |", "| --- | ---: |"])
    lines.extend(f"| {item['date']} | {item['waste']:.2f} |" for item in metrics["daily_trend"] if item["waste"])
    return "\n".join(lines)


def audit_log(records: list[dict[str, Any]]) -> str:
    ordered = sorted(records, key=lambda row: (row["date"], row.get("created_at", "")))
    lines = ["FOOD WASTE DIARY — RECORD AUDIT", f"Generated: {date.today().isoformat()}", ""]
    lines.extend(
        f"{row['date']} | {row['food_name']} | {row['category']} | "
        f"{row['quantity']:g} {row['unit']} ({row['waste_kg']:.3f} kg) | "
        f"Reason: {row['reason']} | ID: {row['id']}"
        for row in ordered
    )
    return "\n".join(lines)


def chart_png(records: list[dict[str, Any]]) -> bytes:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    metrics = build_analytics(records)
    labels = [row["category"] for row in metrics["category_distribution"]]
    values = [row["waste"] for row in metrics["category_distribution"]]
    figure, axis = plt.subplots(figsize=(9, 4.8))
    figure.patch.set_facecolor("#f8fafc")
    axis.set_facecolor("#f8fafc")
    if values:
        axis.barh(labels[::-1], values[::-1], color="#10b981")
    else:
        axis.text(0.5, 0.5, "No records available", ha="center", va="center", transform=axis.transAxes)
    axis.set_title("Food Waste by Category", loc="left", color="#14532d", pad=18, fontsize=15, fontweight="bold")
    axis.set_xlabel("Waste (kg)")
    axis.spines[["top", "right", "left"]].set_visible(False)
    axis.grid(axis="x", alpha=0.15)
    figure.tight_layout()
    output = io.BytesIO()
    figure.savefig(output, format="png", dpi=160, bbox_inches="tight")
    plt.close(figure)
    return output.getvalue()

