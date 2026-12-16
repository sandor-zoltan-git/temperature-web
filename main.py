"""
Hőmérséklet-gyűjtő webservice – váz (Render-re telepíthető).

Végpontok:
  GET  /health                      -> állapotellenőrzés (Render health check)
  POST /readings                    -> mérés beküldése {"sensor_id": "...", "temperature": 21.5}
  GET  /readings                    -> mérések listázása (opcionális ?sensor_id=...&limit=...)
  GET  /readings/latest             -> minden érzékelő legutóbbi mérése

Tárolás: egyelőre memóriában (újraindításkor elvész) – később cserélhető adatbázisra.
Opcionális védelem: ha az API_KEY környezeti változó be van állítva, a POST kéréshez
"X-API-Key" fejléc kell.
"""
import os
from datetime import datetime, timezone
from threading import Lock
from typing import Optional

from fastapi import FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field

app = FastAPI(title="Hőmérséklet-gyűjtő", version="0.1.0")

API_KEY = os.getenv("API_KEY")  # ha üres, nincs hitelesítés
MAX_STORED = int(os.getenv("MAX_STORED", "10000"))

_readings: list[dict] = []
_lock = Lock()


class ReadingIn(BaseModel):
    sensor_id: str = Field(..., min_length=1, max_length=64, description="A beküldő hely/eszköz azonosítója")
    temperature: float = Field(..., ge=-100, le=200, description="Hőmérséklet °C-ban, tizedes szám")


class ReadingOut(ReadingIn):
    id: int
    received_at: datetime


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/readings", response_model=ReadingOut, status_code=201)
def create_reading(reading: ReadingIn, x_api_key: Optional[str] = Header(default=None)):
    if API_KEY and x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="Érvénytelen vagy hiányzó API kulcs")
    with _lock:
        item = {
            "id": (_readings[-1]["id"] + 1) if _readings else 1,
            "sensor_id": reading.sensor_id,
            "temperature": reading.temperature,
            "received_at": datetime.now(timezone.utc),
        }
        _readings.append(item)
        if len(_readings) > MAX_STORED:
            del _readings[0]
    return item


@app.get("/readings", response_model=list[ReadingOut])
def list_readings(sensor_id: Optional[str] = None, limit: int = Query(100, ge=1, le=1000)):
    with _lock:
        data = [r for r in _readings if sensor_id is None or r["sensor_id"] == sensor_id]
    return list(reversed(data[-limit:]))  # legfrissebb elöl


@app.get("/readings/latest", response_model=list[ReadingOut])
def latest_per_sensor():
    latest: dict[str, dict] = {}
    with _lock:
        for r in _readings:
            latest[r["sensor_id"]] = r
    return list(latest.values())
