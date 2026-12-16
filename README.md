# Hőmérséklet-gyűjtő webservice (váz) – Node.js

## Helyi futtatás (Node.js 18+ kell)
```bash
npm install
npm start          # vagy: npm run dev (automatikus újraindítás)
```
A szolgáltatás a http://localhost:3000 címen fut.

## Mérés beküldése
```bash
curl -X POST http://localhost:3000/readings \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <kulcs, ha be van állítva>" \
  -d '{"sensor_id": "nappali-1", "temperature": 21.7}'
```
Windows PowerShellből:
```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/readings `
  -ContentType "application/json" -Body '{"sensor_id":"nappali-1","temperature":21.7}'
```

## Lekérdezés
- `GET /readings` – összes (legfrissebb elöl), `?sensor_id=nappali-1&limit=50`
- `GET /readings/latest` – érzékelőnként a legutóbbi érték
- `GET /health` – állapotellenőrzés

## Telepítés Renderre
1. Töltsd fel a mappát egy GitHub/GitLab repóba (a `node_modules` mappát ne).
2. Render Dashboard → **New → Blueprint**, válaszd ki a repót (a `render.yaml` alapján létrejön).
   Alternatíva: **New → Web Service**, Build: `npm install`, Start: `npm start`.
3. Opcionálisan add meg az `API_KEY` környezeti változót.

## Megjegyzés
Az adatok most memóriában vannak: újraindításkor / ingyenes csomagnál elalváskor elvesznek.
Következő lépés: Render PostgreSQL bekötése.
