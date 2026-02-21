from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
import sqlite3
import os
import json

from fastapi.responses import StreamingResponse
import csv
import io
import re
import smtplib
import threading

app = FastAPI(title="Camp Registration API", version="1.0.0")

# --- SMTP Configuration ---
# Strip ALL whitespace (including hidden \xa0) from credentials
def _clean_env(val):
    """Remove ALL whitespace and non-ASCII from env var."""
    result = ""
    for ch in str(val):
        if ord(ch) > 32 and ord(ch) < 127:
            result += ch
    return result

def _clean_env_keep_spaces(val):
    """Replace non-ASCII with space, keep normal spaces."""
    result = ""
    for ch in str(val):
        if ord(ch) < 128 and ord(ch) >= 32:
            result += ch
        elif ord(ch) > 127:
            result += " "
    return result.strip()

SMTP_HOST = _clean_env(os.getenv("SMTP_HOST", "smtp.gmail.com"))
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = _clean_env(os.getenv("SMTP_USER", ""))
SMTP_PASS = _clean_env(os.getenv("SMTP_PASS", ""))
SMTP_FROM_NAME = _clean_env_keep_spaces(os.getenv("SMTP_FROM_NAME", "Camp Registration"))
ADMIN_EMAIL = _clean_env(os.getenv("ADMIN_EMAIL", ""))

# Allowed admin usernames (case-insensitive)
ALLOWED_ADMINS = os.getenv("ALLOWED_ADMINS", "Admin,Pastor,David").split(",")
ALLOWED_ADMINS = [name.strip().lower() for name in ALLOWED_ADMINS]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = os.getenv("DB_PATH", "/app/data/camp.db")


def get_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS registrations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family_name TEXT NOT NULL,
            church_name TEXT NOT NULL,
            position TEXT NOT NULL DEFAULT 'member',
            accommodation TEXT NOT NULL CHECK(accommodation IN ('cabin', 'hotel')),
            payment_method TEXT NOT NULL CHECK(payment_method IN ('check', 'zelle')),
            campers TEXT NOT NULL,
            total_amount REAL NOT NULL DEFAULT 0,
            paid INTEGER NOT NULL DEFAULT 0,
            notes TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()

    # Migration: add columns if missing (for existing databases)
    try:
        conn.execute("SELECT paid FROM registrations LIMIT 1")
    except Exception:
        conn.execute("ALTER TABLE registrations ADD COLUMN paid INTEGER NOT NULL DEFAULT 0")
        conn.commit()

    try:
        conn.execute("SELECT position FROM registrations LIMIT 1")
    except Exception:
        conn.execute("ALTER TABLE registrations ADD COLUMN position TEXT NOT NULL DEFAULT 'member'")
        conn.commit()

    conn.close()


init_db()


# --- Email Functions ---

def _force_ascii(text):
    """Replace any non-ASCII character with space."""
    result = ""
    for ch in str(text):
        if ord(ch) < 128:
            result += ch
        else:
            result += " "
    return result


def _send_email(to_email, subject, body_text):
    """Send plain-text email via SMTP in background."""
    if not SMTP_USER or not SMTP_PASS:
        print("[EMAIL] SMTP not configured - skipping")
        return

    def _send():
        try:
            safe_to = _clean_env(to_email)
            safe_subj = _force_ascii(subject)
            safe_body = _force_ascii(body_text)

            # Build raw email manually - no Python email library needed
            raw = "From: " + SMTP_USER + "\r\n"
            raw += "To: " + safe_to + "\r\n"
            raw += "Subject: " + safe_subj + "\r\n"
            raw += "Content-Type: text/plain; charset=us-ascii\r\n"
            raw += "MIME-Version: 1.0\r\n"
            raw += "\r\n"
            raw += safe_body

            # Encode to bytes - should be pure ASCII at this point
            raw_bytes = raw.encode("ascii", "replace")

            print("[EMAIL] Connecting to " + SMTP_HOST + ":" + str(SMTP_PORT))
            print("[EMAIL] Login user: " + SMTP_USER)
            print("[EMAIL] Password length: " + str(len(SMTP_PASS)))

            with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
                server.starttls()
                server.login(SMTP_USER, SMTP_PASS)
                server.sendmail(SMTP_USER, [safe_to], raw_bytes)
            print("[EMAIL] Sent to " + safe_to)
        except Exception as e:
            print("[EMAIL] Error: " + str(e))
            # Debug: show exact bytes of password to find the culprit
            print("[EMAIL] Debug SMTP_USER bytes: " + repr(SMTP_USER.encode("utf-8")))
            print("[EMAIL] Debug SMTP_PASS bytes: " + repr(SMTP_PASS.encode("utf-8")))

    threading.Thread(target=_send, daemon=True).start()


def send_registration_emails(reg_data):
    """Send simple confirmation to campers and admin."""
    family = _force_ascii(reg_data.get("family_name", ""))
    church = _force_ascii(reg_data.get("church_name", ""))
    pos = _force_ascii(reg_data.get("position", "member")).replace("_", " ").title()
    accommodation = _force_ascii(reg_data.get("accommodation", "")).title()
    payment = _force_ascii(reg_data.get("payment_method", "")).title()
    total = reg_data.get("total_amount", 0)
    reg_id = reg_data.get("id", 0)
    campers = reg_data.get("campers", [])

    camper_lines = ""
    for i, c in enumerate(campers, 1):
        name = _force_ascii(c.get("full_name", ""))
        age = str(c.get("age", ""))
        gender = _force_ascii(c.get("gender", "")).title()
        camper_lines += "  " + str(i) + ". " + name + " (Age: " + age + ", " + gender + ")\n"

    body = (
        "Camp Registration Confirmation\n"
        "========================================\n\n"
        "Registration ID: #" + str(reg_id) + "\n"
        "Family: " + family + "\n"
        "Church: " + church + "\n"
        "Position: " + pos + "\n"
        "Accommodation: " + accommodation + "\n"
        "Payment Method: " + payment + "\n\n"
        "Campers:\n" + camper_lines + "\n"
        "Total Amount Due: $" + "{:.2f}".format(total) + "\n\n"
        "========================================\n"
        "Thank you for registering! Please arrange\n"
        "your payment of $" + "{:.2f}".format(total) + " via " + payment + ".\n\n"
        "This is an automated confirmation.\n"
    )

    subject = "Camp Registration #" + str(reg_id) + " - " + family + " Family"

    sent_emails = set()
    for c in campers:
        email = str(c.get("email", "")).strip()
        if email and email not in sent_emails:
            _send_email(email, subject, body)
            sent_emails.add(email)

    if ADMIN_EMAIL and ADMIN_EMAIL not in sent_emails:
        admin_subject = "[New Registration] " + family + " - " + church + " #" + str(reg_id)
        _send_email(ADMIN_EMAIL, admin_subject, body)


# --- Models ---

POSITIONS = ["senior_pastor", "asst_pastor", "member", "friend"]

class Camper(BaseModel):
    full_name: str
    age: int = Field(ge=0, le=120)
    gender: str
    phone: str = ""
    email: str = ""


class RegistrationCreate(BaseModel):
    family_name: str
    church_name: str
    position: str
    accommodation: str
    payment_method: str
    campers: List[Camper]
    notes: Optional[str] = ""


class RegistrationUpdate(BaseModel):
    family_name: Optional[str] = None
    church_name: Optional[str] = None
    position: Optional[str] = None
    accommodation: Optional[str] = None
    payment_method: Optional[str] = None
    campers: Optional[List[Camper]] = None
    notes: Optional[str] = None
    paid: Optional[bool] = None


class PriceRequest(BaseModel):
    campers: List[Camper]
    accommodation: str
    position: str


# --- Pricing Logic ---

def calculate_total(campers, accommodation, position):
    """
    Pricing rules:
    - Under 4: Free
    - Age 4-10: Cabin $95, Hotel $125
    - Age 11+: Cabin $155, Hotel $205
    - 3rd child (age 4-10) per family is free
    - Senior Pastor / Asst. Pastor: 50% off ALL campers (including pastor)
    """
    total = 0.0
    child_count = 0
    is_pastor = position in ("senior_pastor", "asst_pastor")

    for i, camper in enumerate(campers):
        age = camper.age if hasattr(camper, "age") else camper.get("age", 0)

        if age < 4:
            price = 0.0
        elif age <= 10:
            child_count += 1
            if child_count == 3:
                price = 0.0
            else:
                price = 95.0 if accommodation == "cabin" else 125.0
        else:
            price = 155.0 if accommodation == "cabin" else 205.0

        # Pastor discount: 50% off ALL campers
        if is_pastor and price > 0:
            price = price * 0.5

        total += price

    return total


def calculate_breakdown(campers, accommodation, position):
    """Return detailed breakdown with categories."""
    breakdown = []
    child_count = 0
    is_pastor = position in ("senior_pastor", "asst_pastor")
    total = 0.0

    for i, camper in enumerate(campers):
        age = camper.age if hasattr(camper, "age") else camper.get("age", 0)
        name = camper.full_name if hasattr(camper, "full_name") else camper.get("full_name", "")

        if age < 4:
            price = 0.0
            category = "Under 4 (FREE)"
        elif age <= 10:
            child_count += 1
            if child_count == 3:
                price = 0.0
                category = "Child 4-10 (3rd Child FREE)"
            else:
                base = 95.0 if accommodation == "cabin" else 125.0
                if is_pastor:
                    price = base * 0.5
                    category = "Child 4-10 (50% Pastor Disc.)"
                else:
                    price = base
                    category = "Child 4-10"
        else:
            base = 155.0 if accommodation == "cabin" else 205.0
            if is_pastor:
                price = base * 0.5
                if i == 0:
                    category = position.replace("_", " ").title() + " (50% Disc.)"
                else:
                    category = "Age 11+ (50% Pastor Disc.)"
            else:
                price = base
                if i == 0:
                    category = "Primary - " + position.replace("_", " ").title()
                else:
                    category = "Age 11+"

        total += price
        breakdown.append({"name": name, "category": category, "price": price})

    return {"total": total, "breakdown": breakdown}


# --- Routes ---

@app.get("/api/health")
def health_check():
    return {"status": "ok", "timestamp": datetime.utcnow().isoformat()}


@app.post("/api/admin/login")
def admin_login(payload: dict):
    username = payload.get("username", "").strip().lower()
    if username in ALLOWED_ADMINS:
        return {"success": True, "username": username}
    raise HTTPException(status_code=403, detail="Access denied. You are not an authorized admin.")


@app.get("/api/admin/users")
def list_admin_users():
    return {"users": [name.title() for name in ALLOWED_ADMINS]}


@app.post("/api/registrations", status_code=201)
def create_registration(reg: RegistrationCreate, conn=Depends(get_db)):
    # Validate emails
    email_regex = r'^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$'
    for c in reg.campers:
        if c.email and not re.match(email_regex, c.email):
            raise HTTPException(status_code=400, detail=f"Invalid email for {c.full_name}: {c.email}")

    # Validate phone uniqueness across all registrations
    phones_in_request = [c.phone for c in reg.campers if c.phone]
    if len(phones_in_request) != len(set(phones_in_request)):
        raise HTTPException(status_code=400, detail="Duplicate phone numbers found in this registration")

    existing_rows = conn.execute("SELECT campers FROM registrations").fetchall()
    existing_phones = set()
    for row in existing_rows:
        for camper in json.loads(row["campers"]):
            if camper.get("phone"):
                existing_phones.add(camper["phone"])

    for phone in phones_in_request:
        if phone in existing_phones:
            raise HTTPException(status_code=400, detail=f"Phone number {phone} is already registered")

    total = calculate_total(reg.campers, reg.accommodation, reg.position)
    campers_json = json.dumps([c.dict() for c in reg.campers])

    cursor = conn.execute(
        """INSERT INTO registrations (family_name, church_name, position, accommodation, payment_method, campers, total_amount, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (reg.family_name, reg.church_name, reg.position, reg.accommodation, reg.payment_method,
         campers_json, total, reg.notes or "")
    )
    conn.commit()
    reg_id = cursor.lastrowid

    row = conn.execute("SELECT * FROM registrations WHERE id = ?", (reg_id,)).fetchone()
    result = _row_to_dict(row)

    # Send confirmation emails (async in background)
    send_registration_emails(result)

    return result


@app.get("/api/registrations")
def list_registrations(conn=Depends(get_db)):
    rows = conn.execute("SELECT * FROM registrations ORDER BY created_at DESC").fetchall()
    return [_row_to_dict(r) for r in rows]


@app.get("/api/registrations/{reg_id}")
def get_registration(reg_id: int, conn=Depends(get_db)):
    row = conn.execute("SELECT * FROM registrations WHERE id = ?", (reg_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Registration not found")
    return _row_to_dict(row)


@app.put("/api/registrations/{reg_id}")
def update_registration(reg_id: int, reg: RegistrationUpdate, conn=Depends(get_db)):
    existing = conn.execute("SELECT * FROM registrations WHERE id = ?", (reg_id,)).fetchone()
    if not existing:
        raise HTTPException(status_code=404, detail="Registration not found")

    updates = {}
    if reg.family_name is not None:
        updates["family_name"] = reg.family_name
    if reg.church_name is not None:
        updates["church_name"] = reg.church_name
    if reg.accommodation is not None:
        updates["accommodation"] = reg.accommodation
    if reg.payment_method is not None:
        updates["payment_method"] = reg.payment_method
    if reg.notes is not None:
        updates["notes"] = reg.notes
    if reg.paid is not None:
        updates["paid"] = 1 if reg.paid else 0
    if reg.position is not None:
        updates["position"] = reg.position
    if reg.campers is not None:
        # Validate emails
        email_regex = r'^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$'
        for c in reg.campers:
            if c.email and not re.match(email_regex, c.email):
                raise HTTPException(status_code=400, detail=f"Invalid email for {c.full_name}: {c.email}")

        # Validate phone uniqueness (excluding current registration)
        phones_in_request = [c.phone for c in reg.campers if c.phone]
        if len(phones_in_request) != len(set(phones_in_request)):
            raise HTTPException(status_code=400, detail="Duplicate phone numbers found in this registration")

        existing_rows = conn.execute("SELECT id, campers FROM registrations WHERE id != ?", (reg_id,)).fetchall()
        existing_phones = set()
        for row in existing_rows:
            for camper in json.loads(row["campers"]):
                if camper.get("phone"):
                    existing_phones.add(camper["phone"])

        for phone in phones_in_request:
            if phone in existing_phones:
                raise HTTPException(status_code=400, detail=f"Phone number {phone} is already registered")

        updates["campers"] = json.dumps([c.dict() for c in reg.campers])
        # Recalculate with current or updated accommodation/position
        accom = reg.accommodation if reg.accommodation else existing["accommodation"]
        pos = reg.position if reg.position else existing["position"]
        updates["total_amount"] = calculate_total(reg.campers, accom, pos)

    if updates:
        updates["updated_at"] = datetime.utcnow().isoformat()
        set_clause = ", ".join(f"{k} = ?" for k in updates)
        values = list(updates.values()) + [reg_id]
        conn.execute(f"UPDATE registrations SET {set_clause} WHERE id = ?", values)
        conn.commit()

    row = conn.execute("SELECT * FROM registrations WHERE id = ?", (reg_id,)).fetchone()
    return _row_to_dict(row)


@app.delete("/api/registrations/{reg_id}")
def delete_registration(reg_id: int, conn=Depends(get_db)):
    existing = conn.execute("SELECT * FROM registrations WHERE id = ?", (reg_id,)).fetchone()
    if not existing:
        raise HTTPException(status_code=404, detail="Registration not found")
    conn.execute("DELETE FROM registrations WHERE id = ?", (reg_id,))
    conn.commit()
    return {"message": "Registration deleted", "id": reg_id}


@app.post("/api/calculate-price")
def calculate_price(req: PriceRequest):
    return calculate_breakdown(req.campers, req.accommodation, req.position)


@app.patch("/api/registrations/{reg_id}/toggle-paid")
def toggle_paid(reg_id: int, conn=Depends(get_db)):
    existing = conn.execute("SELECT * FROM registrations WHERE id = ?", (reg_id,)).fetchone()
    if not existing:
        raise HTTPException(status_code=404, detail="Registration not found")
    new_paid = 0 if existing["paid"] else 1
    conn.execute("UPDATE registrations SET paid = ?, updated_at = ? WHERE id = ?",
                 (new_paid, datetime.utcnow().isoformat(), reg_id))
    conn.commit()
    row = conn.execute("SELECT * FROM registrations WHERE id = ?", (reg_id,)).fetchone()
    return _row_to_dict(row)


@app.get("/api/export/csv")
def export_csv(church_name: str = "", conn=Depends(get_db)):
    if church_name:
        rows = conn.execute(
            "SELECT * FROM registrations WHERE church_name = ? ORDER BY created_at DESC",
            (church_name,)
        ).fetchall()
    else:
        rows = conn.execute("SELECT * FROM registrations ORDER BY created_at DESC").fetchall()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Registration ID", "Family Name", "Church Name", "Position", "Camper Name",
        "Age", "Gender", "Phone", "Email", "Accommodation", "Payment Method",
        "Paid", "Camper Price", "Registration Total", "Notes", "Registered Date"
    ])

    for row in rows:
        reg = _row_to_dict(row)
        bd = calculate_breakdown(reg["campers"], reg["accommodation"], reg.get("position", "member"))

        for item in bd["breakdown"]:
            camper = None
            for c in reg["campers"]:
                if c.get("full_name") == item["name"]:
                    camper = c
                    break

            writer.writerow([
                reg["id"],
                reg["family_name"],
                reg["church_name"],
                reg.get("position", "member").replace("_", " ").title(),
                item["name"],
                camper.get("age", "") if camper else "",
                camper.get("gender", "") if camper else "",
                camper.get("phone", "") if camper else "",
                camper.get("email", "") if camper else "",
                reg["accommodation"],
                reg["payment_method"],
                "Yes" if reg.get("paid") else "No",
                "${:.2f} ({})".format(item["price"], item["category"]),
                "${:.2f}".format(reg["total_amount"]),
                reg.get("notes", ""),
                reg["created_at"],
            ])

    output.seek(0)
    filename = f"campers_{church_name.replace(' ', '_') if church_name else 'all'}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


def _row_to_dict(row):
    d = dict(row)
    d["campers"] = json.loads(d["campers"])
    d["paid"] = bool(d.get("paid", 0))
    return d
