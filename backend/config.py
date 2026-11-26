from pathlib import Path


ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"
JSON_FILE = DATA_DIR / "records.json"
CSV_FILE = DATA_DIR / "records.csv"
LOG_FILE = DATA_DIR / "food_waste.log"

CATEGORIES = [
    "Fruits",
    "Vegetables",
    "Rice and Grains",
    "Dairy Products",
    "Meat and Fish",
    "Bakery",
    "Other",
]
UNITS = ["kg", "grams", "portions"]
REASONS = [
    "Spoiled",
    "Over-prepared",
    "Plate leftovers",
    "Expired",
    "Storage issue",
    "Other",
]
DAILY_THRESHOLD_KG = 2.0
DAILY_GOAL_KG = 1.5

