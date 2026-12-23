# Local Development

## Requirements

- Python 3.11 or newer
- Node.js 22 or newer
- PostgreSQL 15 or newer

## Backend

From the repository root:

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment, then install dependencies:

**Windows PowerShell**
```powershell
.\.venv\Scripts\Activate.ps1
Copy-Item .env.example .env
pip install -r requirements.txt
python manage.py check
python manage.py migrate
python manage.py runserver
```

**macOS / Linux**
```bash
source .venv/bin/activate
cp .env.example .env
pip install -r requirements.txt
python manage.py check
python manage.py migrate
python manage.py runserver
```

Create a local PostgreSQL database named `pharmacy_management` before running migrations, or change `DATABASE_URL` in `.env`.

Health endpoint: `http://localhost:8000/api/v1/health/`

API documentation: `http://localhost:8000/api/docs/`

## Frontend

In a second terminal:

```bash
cd frontend
npm install
```

Copy `.env.example` to `.env.local` if you need to change the API URL, then run:

```bash
npm run dev
```

Open `http://localhost:5173`.

## Important

The dashboard currently uses placeholder values. It is a layout foundation, not connected to pharmacy records yet. Do not use it for real sales or stock decisions.
