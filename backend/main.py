from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
import sqlite3
import os
import json

app = FastAPI(title="Camp Registration API", version="1.0.0")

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
            accommodation TEXT NOT NULL CHECK(accommodation IN ('cabin', 'hotel')),
            payment_method TEXT NOT NULL CHECK(payment_method IN ('check', 'zelle')),
            campers TEXT NOT NULL,
            total_amount REAL NOT NULL DEFAULT 0,
            notes TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()


init_db()


# --- Models ---

class Camper(BaseModel):
    full_name: str
    age: int = Field(ge=0, le=120)
    gender: str


class RegistrationCreate(BaseModel):
    family_name: str
    church_name: str
    accommodation: str
    payment_method: str
    campers: List[Camper]
    notes: Optional[str] = ""


class RegistrationUpdate(BaseModel):
    family_name: Optional[str] = None
    church_name: Optional[str] = None
    accommodation: Optional[str] = None
    payment_method: Optional[str] = None
    campers: Optional[List[Camper]] = None
    notes: Optional[str] = None


# --- Pricing Logic ---

def calculate_total(campers: List[Camper]) -> float:
    """
    Pricing rules:
    - Adult (18+): $90
    - Child (5-17): $45
    - Under 5: Free
    - 4th child in a family is free
    """
    total = 0.0
    child_count = 0  # children aged 5-17

    for camper in campers:
        age = camper.age
        if age >= 18:
            total += 90.0
        elif age >= 5:
            child_count += 1
            if child_count == 4:
                # 4th child is free
                continue
            total += 45.0
        # Under 5 is free

    return total


# --- Routes ---

@app.get("/api/health")
def health_check():
    return {"status": "ok", "timestamp": datetime.utcnow().isoformat()}


@app.post("/api/registrations", status_code=201)
def create_registration(reg: RegistrationCreate, conn=Depends(get_db)):
    total = calculate_total(reg.campers)
    campers_json = json.dumps([c.dict() for c in reg.campers])

    cursor = conn.execute(
        """INSERT INTO registrations (family_name, church_name, accommodation, payment_method, campers, total_amount, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (reg.family_name, reg.church_name, reg.accommodation, reg.payment_method,
         campers_json, total, reg.notes or "")
    )
    conn.commit()
    reg_id = cursor.lastrowid

    row = conn.execute("SELECT * FROM registrations WHERE id = ?", (reg_id,)).fetchone()
    return _row_to_dict(row)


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
    if reg.campers is not None:
        updates["campers"] = json.dumps([c.dict() for c in reg.campers])
        updates["total_amount"] = calculate_total(reg.campers)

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
def calculate_price(campers: List[Camper]):
    total = calculate_total(campers)
    breakdown = []
    child_count = 0

    for camper in campers:
        age = camper.age
        if age >= 18:
            breakdown.append({"name": camper.full_name, "category": "Adult", "price": 90.0})
        elif age >= 5:
            child_count += 1
            if child_count == 4:
                breakdown.append({"name": camper.full_name, "category": "Child (4th - FREE)", "price": 0.0})
            else:
                breakdown.append({"name": camper.full_name, "category": "Child", "price": 45.0})
        else:
            breakdown.append({"name": camper.full_name, "category": "Under 5 (FREE)", "price": 0.0})

    return {"total": total, "breakdown": breakdown}


def _row_to_dict(row):
    d = dict(row)
    d["campers"] = json.loads(d["campers"])
    return d
