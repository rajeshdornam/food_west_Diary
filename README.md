# Food Waste Diary

A responsive food-waste diary with a React/Vite dashboard and a Flask REST API. Entries are validated in the browser and in Python, saved locally to JSON, and mirrored to CSV. The dashboard, charts, reports, and threshold notices are calculated from those saved entries.

## Run locally

Requirements: Python 3.10+ and Node.js 18+.

1. Install the backend packages from the project root:

   ```powershell
   python -m pip install -r requirements.txt
   ```

2. Start the API from the project root:

   ```powershell
   python -m backend.app
   ```

3. In a second terminal, start the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

4. Open the Vite URL printed in the terminal (normally `http://127.0.0.1:5173`).

For a production frontend, run `npm run build` in `frontend`. The Flask app serves the built `frontend/dist` files from its root URL.

## Included workflows

- Dashboard and analytics based on persistent records, with weekly/category trends and daily threshold indicators.
- Add, search, filter, sort, edit, delete, and paginate entries.
- Bulk CSV import with row-by-row validation. Required CSV columns: `food_name`, `category`, `quantity`, `unit`, `date`, and `reason`; `notes` is optional.
- CSV, Markdown executive summary, plain-text audit log, and PNG category chart exports.
- Settings to remove only seeded sample records or restore the original 36-entry demonstration dataset.

The first API read seeds `backend/data/records.json` and `backend/data/records.csv`. Runtime data and error logs stay in `backend/data/`. Portions are represented as 150 g for cross-unit analytics.

## Verify

Run backend tests from the project root:

```powershell
python -m unittest discover -s tests -v
```

Build the frontend:

```powershell
cd frontend
npm run build
```
