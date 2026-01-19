# Dentist Web Application (Flask + React)

This repo contains:
- `backend/`: Flask API + SQLite database
- `frontend/`: React (Vite) UI

## Run backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Backend runs at http://localhost:5000 (SQLite file `dentist.db` created in `backend/`).

### Initialize + login

Seed a default admin account (defaults: `admin` / `admin`):

```bash
curl -X POST http://localhost:5000/api/init -H 'Content-Type: application/json' -d '{}'
```

Then sign in from the UI.

## Run frontend

```bash
cd frontend
npm install
npm run dev
```

Open the UI at http://localhost:5173

## Notes
- Frontend API base URL can be set via `frontend/.env` using `VITE_API_BASE_URL` (see `frontend/.env.example`).
- CORS is configured in the backend for `http://localhost:5173` and `http://127.0.0.1:5173` by default.

## Roles

- **Admin**: manages patients/doctors/appointments and assigns patients to doctors.
- **Doctor**: can view only their assigned patients + their own appointments.
