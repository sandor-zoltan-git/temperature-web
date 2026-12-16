# Hőmérséklet-gyűjtő webservice (váz)

## Helyi futtatás
```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```
Interaktív API-dokumentáció: http://localhost:8000/docs

## Mérés beküldése
```bash
curl -X POST http://localhost:8000/readings \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <kulcs, ha be van állítva>" \
  -d '{"sensor_id": "nappali-1", "temperature": 21.7}'
```

## Lekérdezés
- `GET /readings` – összes (legfrissebb elöl), `?sensor_id=nappali-1&limit=50`
- `GET /readings/latest` – érzékelőnként a legutóbbi érték

## Telepítés Renderre
1. Töltsd fel a mappát egy GitHub/GitLab repóba.
2. Render Dashboard → **New → Blueprint**, válaszd ki a repót (a `render.yaml` alapján létrejön a szolgáltatás).
   Alternatíva: **New → Web Service**, Build: `pip install -r requirements.txt`, Start: `uvicorn main:app --host 0.0.0.0 --port $PORT`.
3. Opcionálisan add meg az `API_KEY` környezeti változót.

## Megjegyzés
Az adatok most memóriában vannak: újraindításkor / ingyenes csomagnál elalváskor elvesznek.
Következő lépés: Render PostgreSQL bekötése.
