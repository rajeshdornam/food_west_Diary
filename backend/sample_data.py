from datetime import date, timedelta
from random import Random

from .config import CATEGORIES, REASONS
from .models import build_record


FOODS = {
    "Fruits": ["Bananas", "Apples", "Strawberries", "Avocados", "Oranges"],
    "Vegetables": ["Spinach", "Tomatoes", "Lettuce", "Carrots", "Bell peppers"],
    "Rice and Grains": ["Cooked rice", "Pasta", "Quinoa", "Bread rolls", "Oats"],
    "Dairy Products": ["Milk", "Yogurt", "Cheese", "Cream", "Butter"],
    "Meat and Fish": ["Grilled chicken", "Salmon", "Ground beef", "Tofu", "Tuna"],
    "Bakery": ["Sourdough", "Croissants", "Muffins", "Bagels", "Dinner rolls"],
    "Other": ["Soup", "Lentils", "Mixed leftovers", "Sauce", "Prepared salad"],
}


def sample_records(count: int = 36) -> list[dict]:
    random = Random(68)
    today = date.today()
    records = []
    for index in range(count):
        category = CATEGORIES[(index * 3 + random.randrange(len(CATEGORIES))) % len(CATEGORIES)]
        food = FOODS[category][index % len(FOODS[category])]
        record_date = today - timedelta(days=(index * 7 // 5 + index % 4))
        unit = ["kg", "grams", "portions"][index % 3]
        quantity = (
            round(random.uniform(0.12, 1.55), 2) if unit == "kg"
            else random.randrange(80, 801, 10) if unit == "grams"
            else random.randrange(1, 7)
        )
        if index == 0:
            unit, quantity = "kg", 0.08
        if index == 1:
            unit, quantity = "grams", 50
        records.append(
            build_record(
                {
                    "food_name": food,
                    "category": category,
                    "quantity": quantity,
                    "unit": unit,
                    "date": record_date.isoformat(),
                    "reason": REASONS[index % len(REASONS)],
                    "notes": ["", "Lunch service leftovers", "Stored past its best", "Batch was larger than needed"][index % 4],
                },
                sample=True,
            )
        )
    return records

