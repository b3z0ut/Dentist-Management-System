import os
from datetime import datetime

from functools import wraps

import jwt
from flask import Flask, jsonify, request, abort, g
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import CheckConstraint
from werkzeug.security import check_password_hash, generate_password_hash


db = SQLAlchemy()


def create_app():
    app = Flask(__name__)

    jwt_secret = os.getenv("JWT_SECRET", "dev-secret-change-me")
    jwt_issuer = os.getenv("JWT_ISSUER", "dentist-clinic")
    jwt_ttl_seconds = int(os.getenv("JWT_TTL_SECONDS", "86400"))

    database_url = os.getenv("DATABASE_URL", "sqlite:///dentist.db")
    app.config["SQLALCHEMY_DATABASE_URI"] = database_url
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    cors_origins = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    origins = [o.strip() for o in cors_origins.split(",") if o.strip()]
    CORS(app, resources={r"/api/*": {"origins": origins}})

    db.init_app(app)

    class Account(db.Model):
        __tablename__ = "accounts"

        id = db.Column(db.Integer, primary_key=True)
        username = db.Column(db.String(120), nullable=False, unique=True)
        password_hash = db.Column(db.String(255), nullable=False)
        role = db.Column(db.String(20), nullable=False)  # admin|doctor
        doctor_id = db.Column(db.Integer, db.ForeignKey("doctors.id"), nullable=True)

        created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

        __table_args__ = (
            CheckConstraint("role IN ('admin','doctor')", name="ck_accounts_role"),
        )

    class Patient(db.Model):
        __tablename__ = "patients"

        id = db.Column(db.Integer, primary_key=True)
        first_name = db.Column(db.String(80), nullable=False)
        last_name = db.Column(db.String(80), nullable=False)
        phone = db.Column(db.String(40), nullable=True)
        email = db.Column(db.String(120), nullable=True)
        date_of_birth = db.Column(db.String(10), nullable=True)  # YYYY-MM-DD
        notes = db.Column(db.Text, nullable=True)

        primary_doctor_id = db.Column(
            db.Integer, db.ForeignKey("doctors.id"), nullable=True
        )

        created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

        primary_doctor = db.relationship("Doctor", foreign_keys=[primary_doctor_id])

    class Doctor(db.Model):
        __tablename__ = "doctors"

        id = db.Column(db.Integer, primary_key=True)
        first_name = db.Column(db.String(80), nullable=False)
        last_name = db.Column(db.String(80), nullable=False)
        specialty = db.Column(db.String(120), nullable=True)
        phone = db.Column(db.String(40), nullable=True)
        email = db.Column(db.String(120), nullable=True)

        created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

        account = db.relationship("Account", uselist=False)

    class Appointment(db.Model):
        __tablename__ = "appointments"

        id = db.Column(db.Integer, primary_key=True)
        patient_id = db.Column(db.Integer, db.ForeignKey("patients.id"), nullable=False)
        doctor_id = db.Column(db.Integer, db.ForeignKey("doctors.id"), nullable=False)

        start_time = db.Column(db.String(25), nullable=False)  # ISO string
        end_time = db.Column(db.String(25), nullable=True)  # ISO string
        reason = db.Column(db.String(255), nullable=True)
        status = db.Column(db.String(20), nullable=False, default="scheduled")
        notes = db.Column(db.Text, nullable=True)

        created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

        __table_args__ = (
            CheckConstraint(
                "status IN ('scheduled','completed','cancelled')",
                name="ck_appointments_status",
            ),
        )

        patient = db.relationship("Patient")
        doctor = db.relationship("Doctor")

    def patient_to_dict(p: Patient):
        return {
            "id": p.id,
            "firstName": p.first_name,
            "lastName": p.last_name,
            "phone": p.phone,
            "email": p.email,
            "dateOfBirth": p.date_of_birth,
            "notes": p.notes,
            "primaryDoctorId": p.primary_doctor_id,
            "primaryDoctor": doctor_to_dict(p.primary_doctor)
            if p.primary_doctor
            else None,
            "createdAt": p.created_at.isoformat() + "Z" if p.created_at else None,
        }

    def doctor_to_dict(d: Doctor):
        return {
            "id": d.id,
            "firstName": d.first_name,
            "lastName": d.last_name,
            "specialty": d.specialty,
            "phone": d.phone,
            "email": d.email,
            "createdAt": d.created_at.isoformat() + "Z" if d.created_at else None,
        }

    def appointment_to_dict(a: Appointment):
        return {
            "id": a.id,
            "patientId": a.patient_id,
            "doctorId": a.doctor_id,
            "startTime": a.start_time,
            "endTime": a.end_time,
            "reason": a.reason,
            "status": a.status,
            "notes": a.notes,
            "createdAt": a.created_at.isoformat() + "Z" if a.created_at else None,
            "patient": patient_to_dict(a.patient) if a.patient else None,
            "doctor": doctor_to_dict(a.doctor) if a.doctor else None,
        }

    def account_to_dict(acct: Account):
        return {
            "id": acct.id,
            "username": acct.username,
            "role": acct.role,
            "doctorId": acct.doctor_id,
            "createdAt": acct.created_at.isoformat() + "Z" if acct.created_at else None,
        }

    def require_json():
        if not request.is_json:
            abort(400, description="Expected application/json")
        return request.get_json(silent=True) or {}

    def get_str(payload, key, required=False):
        value = payload.get(key)
        if value is None:
            if required:
                abort(400, description=f"Missing field: {key}")
            return None
        if not isinstance(value, str):
            abort(400, description=f"Field {key} must be a string")
        return value.strip()

    def _make_token(acct: Account):
        now = int(datetime.utcnow().timestamp())
        payload = {
            "iss": jwt_issuer,
            "iat": now,
            "exp": now + jwt_ttl_seconds,
            "sub": str(acct.id),
            "role": acct.role,
            "doctorId": acct.doctor_id,
            "username": acct.username,
        }
        return jwt.encode(payload, jwt_secret, algorithm="HS256")

    def _read_token():
        header = request.headers.get("Authorization") or ""
        if not header.startswith("Bearer "):
            return None
        return header[len("Bearer ") :].strip() or None

    def require_auth(role=None):
        def decorator(fn):
            @wraps(fn)
            def wrapper(*args, **kwargs):
                token = _read_token()
                if not token:
                    abort(401, description="Missing auth token")
                try:
                    payload = jwt.decode(
                        token,
                        jwt_secret,
                        algorithms=["HS256"],
                        issuer=jwt_issuer,
                    )
                except Exception:
                    abort(401, description="Invalid or expired token")

                acct_id = payload.get("sub")
                if not acct_id:
                    abort(401, description="Invalid token")
                acct = Account.query.get(int(acct_id))
                if not acct:
                    abort(401, description="Account not found")

                if role is not None and acct.role != role:
                    abort(403, description="Forbidden")

                g.account = acct
                return fn(*args, **kwargs)

            return wrapper

        return decorator

    def _is_sqlite():
        uri = app.config.get("SQLALCHEMY_DATABASE_URI", "")
        return uri.startswith("sqlite:")

    def _sqlite_has_column(table: str, column: str) -> bool:
        rows = db.session.execute(db.text(f"PRAGMA table_info({table})")).fetchall()
        return any(r[1] == column for r in rows)

    def _sqlite_has_table(table: str) -> bool:
        row = db.session.execute(
            db.text(
                "SELECT name FROM sqlite_master WHERE type='table' AND name=:name LIMIT 1"
            ),
            {"name": table},
        ).fetchone()
        return row is not None

    def _migrate_sqlite():
        if not _is_sqlite():
            return

        # Add patients.primary_doctor_id for older DBs.
        if _sqlite_has_table("patients") and not _sqlite_has_column(
            "patients", "primary_doctor_id"
        ):
            db.session.execute(db.text("ALTER TABLE patients ADD COLUMN primary_doctor_id INTEGER"))
            db.session.commit()

    @app.get("/api/health")
    def health():
        return {"ok": True}

    @app.post("/api/init")
    def init_db():
        with app.app_context():
            _migrate_sqlite()
            db.create_all()

            # Seed a default admin account for local/dev use.
            admin_username = os.getenv("ADMIN_USERNAME", "admin").strip()
            admin_password = os.getenv("ADMIN_PASSWORD", "admin").strip()
            existing = Account.query.filter_by(username=admin_username).first()
            if not existing:
                acct = Account(
                    username=admin_username,
                    password_hash=generate_password_hash(admin_password),
                    role="admin",
                    doctor_id=None,
                )
                db.session.add(acct)
                db.session.commit()
        return {"ok": True}

    # Auth
    @app.post("/api/auth/login")
    def login():
        payload = require_json()
        username = get_str(payload, "username", required=True)
        password = get_str(payload, "password", required=True)

        acct = Account.query.filter_by(username=username).first()
        if not acct or not check_password_hash(acct.password_hash, password):
            abort(401, description="Invalid username or password")

        return jsonify({"token": _make_token(acct), "account": account_to_dict(acct)})

    @app.get("/api/auth/me")
    @require_auth()
    def me():
        return jsonify({"account": account_to_dict(g.account)})

    # Patients
    @app.get("/api/patients")
    @require_auth("admin")
    def list_patients():
        patients = Patient.query.order_by(Patient.id.desc()).all()
        return jsonify([patient_to_dict(p) for p in patients])

    @app.post("/api/patients")
    @require_auth("admin")
    def create_patient():
        payload = require_json()
        first_name = get_str(payload, "firstName", required=True)
        last_name = get_str(payload, "lastName", required=True)

        primary_doctor_id = payload.get("primaryDoctorId")
        if primary_doctor_id is not None:
            if not isinstance(primary_doctor_id, int):
                abort(400, description="Field primaryDoctorId must be an integer or null")
            Doctor.query.get_or_404(primary_doctor_id)

        patient = Patient(
            first_name=first_name,
            last_name=last_name,
            phone=get_str(payload, "phone"),
            email=get_str(payload, "email"),
            date_of_birth=get_str(payload, "dateOfBirth"),
            notes=get_str(payload, "notes"),
            primary_doctor_id=primary_doctor_id,
        )
        db.session.add(patient)
        db.session.commit()
        return jsonify(patient_to_dict(patient)), 201

    @app.get("/api/patients/<int:patient_id>")
    @require_auth()
    def get_patient(patient_id: int):
        patient = Patient.query.get_or_404(patient_id)
        if g.account.role == "doctor":
            if not g.account.doctor_id or patient.primary_doctor_id != g.account.doctor_id:
                abort(403, description="Forbidden")
        return jsonify(patient_to_dict(patient))

    @app.put("/api/patients/<int:patient_id>")
    @require_auth("admin")
    def update_patient(patient_id: int):
        payload = require_json()
        patient = Patient.query.get_or_404(patient_id)

        if "firstName" in payload:
            patient.first_name = get_str(payload, "firstName", required=True)
        if "lastName" in payload:
            patient.last_name = get_str(payload, "lastName", required=True)
        if "phone" in payload:
            patient.phone = get_str(payload, "phone")
        if "email" in payload:
            patient.email = get_str(payload, "email")
        if "dateOfBirth" in payload:
            patient.date_of_birth = get_str(payload, "dateOfBirth")
        if "notes" in payload:
            patient.notes = get_str(payload, "notes")

        if "primaryDoctorId" in payload:
            primary_doctor_id = payload.get("primaryDoctorId")
            if primary_doctor_id is None:
                patient.primary_doctor_id = None
            else:
                if not isinstance(primary_doctor_id, int):
                    abort(400, description="Field primaryDoctorId must be an integer or null")
                Doctor.query.get_or_404(primary_doctor_id)
                patient.primary_doctor_id = primary_doctor_id

        db.session.commit()
        return jsonify(patient_to_dict(patient))

    @app.delete("/api/patients/<int:patient_id>")
    @require_auth("admin")
    def delete_patient(patient_id: int):
        patient = Patient.query.get_or_404(patient_id)
        # Prevent deleting patient with appointments
        appt_count = Appointment.query.filter_by(patient_id=patient_id).count()
        if appt_count > 0:
            abort(409, description="Cannot delete patient with appointments")
        db.session.delete(patient)
        db.session.commit()
        return "", 204

    # Doctors
    @app.get("/api/doctors")
    @require_auth("admin")
    def list_doctors():
        doctors = Doctor.query.order_by(Doctor.id.desc()).all()
        return jsonify([doctor_to_dict(d) for d in doctors])

    @app.post("/api/doctors")
    @require_auth("admin")
    def create_doctor():
        payload = require_json()
        first_name = get_str(payload, "firstName", required=True)
        last_name = get_str(payload, "lastName", required=True)

        doctor = Doctor(
            first_name=first_name,
            last_name=last_name,
            specialty=get_str(payload, "specialty"),
            phone=get_str(payload, "phone"),
            email=get_str(payload, "email"),
        )
        db.session.add(doctor)
        db.session.commit()
        return jsonify(doctor_to_dict(doctor)), 201

    @app.get("/api/doctors/<int:doctor_id>")
    @require_auth()
    def get_doctor(doctor_id: int):
        if g.account.role == "doctor":
            if not g.account.doctor_id or doctor_id != g.account.doctor_id:
                abort(403, description="Forbidden")
        doctor = Doctor.query.get_or_404(doctor_id)
        return jsonify(doctor_to_dict(doctor))

    @app.put("/api/doctors/<int:doctor_id>")
    @require_auth("admin")
    def update_doctor(doctor_id: int):
        payload = require_json()
        doctor = Doctor.query.get_or_404(doctor_id)

        if "firstName" in payload:
            doctor.first_name = get_str(payload, "firstName", required=True)
        if "lastName" in payload:
            doctor.last_name = get_str(payload, "lastName", required=True)
        if "specialty" in payload:
            doctor.specialty = get_str(payload, "specialty")
        if "phone" in payload:
            doctor.phone = get_str(payload, "phone")
        if "email" in payload:
            doctor.email = get_str(payload, "email")

        db.session.commit()
        return jsonify(doctor_to_dict(doctor))

    @app.delete("/api/doctors/<int:doctor_id>")
    @require_auth("admin")
    def delete_doctor(doctor_id: int):
        doctor = Doctor.query.get_or_404(doctor_id)
        appt_count = Appointment.query.filter_by(doctor_id=doctor_id).count()
        if appt_count > 0:
            abort(409, description="Cannot delete doctor with appointments")
        db.session.delete(doctor)
        db.session.commit()
        return "", 204

    # Doctor self-service
    @app.get("/api/doctor/me")
    @require_auth("doctor")
    def doctor_me():
        if not g.account.doctor_id:
            abort(409, description="Doctor account not linked")
        doctor = Doctor.query.get_or_404(g.account.doctor_id)
        return jsonify({"doctor": doctor_to_dict(doctor)})

    @app.get("/api/doctor/patients")
    @require_auth("doctor")
    def doctor_patients():
        if not g.account.doctor_id:
            abort(409, description="Doctor account not linked")
        patients = Patient.query.filter_by(primary_doctor_id=g.account.doctor_id).order_by(
            Patient.id.desc()
        )
        return jsonify([patient_to_dict(p) for p in patients])

    # Admin helpers: create/update a doctor login
    @app.post("/api/admin/doctors/<int:doctor_id>/account")
    @require_auth("admin")
    def upsert_doctor_account(doctor_id: int):
        payload = require_json()
        username = get_str(payload, "username", required=True)
        password = get_str(payload, "password", required=True)

        Doctor.query.get_or_404(doctor_id)

        existing = Account.query.filter_by(username=username).first()
        if existing and existing.doctor_id != doctor_id:
            abort(409, description="Username already in use")

        acct = Account.query.filter_by(doctor_id=doctor_id, role="doctor").first()
        if acct:
            acct.username = username
            acct.password_hash = generate_password_hash(password)
        else:
            acct = Account(
                username=username,
                password_hash=generate_password_hash(password),
                role="doctor",
                doctor_id=doctor_id,
            )
            db.session.add(acct)

        db.session.commit()
        return jsonify({"account": account_to_dict(acct)})

    # Appointments
    @app.get("/api/appointments")
    @require_auth()
    def list_appointments():
        include = request.args.get("include", "")
        q = Appointment.query
        if g.account.role == "doctor":
            if not g.account.doctor_id:
                abort(409, description="Doctor account not linked")
            q = q.filter_by(doctor_id=g.account.doctor_id)
        appointments = q.order_by(Appointment.id.desc()).all()
        if include == "patient,doctor":
            return jsonify([appointment_to_dict(a) for a in appointments])
        return jsonify(
            [
                {
                    "id": a.id,
                    "patientId": a.patient_id,
                    "doctorId": a.doctor_id,
                    "startTime": a.start_time,
                    "endTime": a.end_time,
                    "reason": a.reason,
                    "status": a.status,
                    "notes": a.notes,
                    "createdAt": a.created_at.isoformat() + "Z" if a.created_at else None,
                }
                for a in appointments
            ]
        )

    @app.post("/api/appointments")
    @require_auth("admin")
    def create_appointment():
        payload = require_json()
        patient_id = payload.get("patientId")
        doctor_id = payload.get("doctorId")
        if not isinstance(patient_id, int):
            abort(400, description="Field patientId must be an integer")
        if not isinstance(doctor_id, int):
            abort(400, description="Field doctorId must be an integer")

        # Ensure foreign keys exist
        Patient.query.get_or_404(patient_id)
        Doctor.query.get_or_404(doctor_id)

        start_time = get_str(payload, "startTime", required=True)

        appointment = Appointment(
            patient_id=patient_id,
            doctor_id=doctor_id,
            start_time=start_time,
            end_time=get_str(payload, "endTime"),
            reason=get_str(payload, "reason"),
            status=get_str(payload, "status") or "scheduled",
            notes=get_str(payload, "notes"),
        )
        db.session.add(appointment)
        db.session.commit()
        return jsonify(appointment_to_dict(appointment)), 201

    @app.get("/api/appointments/<int:appointment_id>")
    @require_auth()
    def get_appointment(appointment_id: int):
        appointment = Appointment.query.get_or_404(appointment_id)
        if g.account.role == "doctor":
            if not g.account.doctor_id or appointment.doctor_id != g.account.doctor_id:
                abort(403, description="Forbidden")
        return jsonify(appointment_to_dict(appointment))

    @app.put("/api/appointments/<int:appointment_id>")
    @require_auth("admin")
    def update_appointment(appointment_id: int):
        payload = require_json()
        appointment = Appointment.query.get_or_404(appointment_id)

        if "patientId" in payload:
            patient_id = payload.get("patientId")
            if not isinstance(patient_id, int):
                abort(400, description="Field patientId must be an integer")
            Patient.query.get_or_404(patient_id)
            appointment.patient_id = patient_id

        if "doctorId" in payload:
            doctor_id = payload.get("doctorId")
            if not isinstance(doctor_id, int):
                abort(400, description="Field doctorId must be an integer")
            Doctor.query.get_or_404(doctor_id)
            appointment.doctor_id = doctor_id

        if "startTime" in payload:
            appointment.start_time = get_str(payload, "startTime", required=True)
        if "endTime" in payload:
            appointment.end_time = get_str(payload, "endTime")
        if "reason" in payload:
            appointment.reason = get_str(payload, "reason")
        if "status" in payload:
            appointment.status = get_str(payload, "status") or appointment.status
        if "notes" in payload:
            appointment.notes = get_str(payload, "notes")

        db.session.commit()
        return jsonify(appointment_to_dict(appointment))

    @app.delete("/api/appointments/<int:appointment_id>")
    @require_auth("admin")
    def delete_appointment(appointment_id: int):
        appointment = Appointment.query.get_or_404(appointment_id)
        db.session.delete(appointment)
        db.session.commit()
        return "", 204

    @app.errorhandler(400)
    @app.errorhandler(401)
    @app.errorhandler(404)
    @app.errorhandler(409)
    @app.errorhandler(403)
    def handle_error(err):
        code = getattr(err, "code", 500)
        return jsonify({"error": getattr(err, "description", "Error")}), code

    with app.app_context():
        _migrate_sqlite()
        db.create_all()

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
