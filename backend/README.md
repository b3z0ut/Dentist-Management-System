# Backend (Flask)

## Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Run

```bash
cd backend
source .venv/bin/activate
python app.py
```

API runs on http://localhost:5000

## Auth

Most endpoints require a JWT.

1) Initialize DB + seed a default admin:

```bash
curl -X POST http://localhost:5000/api/init -H 'Content-Type: application/json' -d '{}'
```

2) Login (defaults are `admin` / `admin` unless overridden by env vars):

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"admin"}'
```

Use the returned token as:

```bash
Authorization: Bearer <token>
```

### Env vars

- `JWT_SECRET` (required for anything beyond local dev)
- `JWT_TTL_SECONDS` (default `86400`)
- `JWT_ISSUER` (default `dentist-clinic`)
- `ADMIN_USERNAME` (default `admin`)
- `ADMIN_PASSWORD` (default `admin`)

### Endpoints
- `GET /api/health`
- Auth: `POST /api/auth/login`, `GET /api/auth/me`
- Patients: `GET/POST /api/patients`, `GET/PUT/DELETE /api/patients/:id`
- Doctors: `GET/POST /api/doctors`, `GET/PUT/DELETE /api/doctors/:id`
- Admin: `POST /api/admin/doctors/:id/account` (create/update a doctor login)
- Doctor: `GET /api/doctor/patients`, `GET /api/doctor/me`
- Appointments: `GET/POST /api/appointments`, `GET/PUT/DELETE /api/appointments/:id`
  - `GET /api/appointments?include=patient,doctor` to embed patient/doctor objects
