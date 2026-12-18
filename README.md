# Hőmérséklet-gyűjtő webservice – Node.js + Neon (PostgreSQL)

## Tárolás
- Ha a `DATABASE_URL` be van állítva → PostgreSQL (Neon).
- Ha nincs → helyi fájl (`./data/readings.jsonl`), csak fejlesztéshez.

A szolgáltatás a Neonon létrehozott `Temperature_data` táblát használja
(oszlopok: `id`, `timestamp`, `"sensor-id"`, `temperature`). Induláskor ellenőrzi, hogy a tábla és
az oszlopok léteznek-e. Más táblanévhez állítsd be a `TABLE_NAME` változót (kis-nagybetű érzékeny).

**Ajánlott:** futtasd le a `neon-javitas.sql` fájlt a Neon SQL Editorban:
- az `id` automatikus sorszámot kap,
- a `timestamp` dátum helyett pontos időpontot tárol.

Az API válaszaiban a mezők neve változatlan: `id`, `sensor_id`, `temperature`, `received_at`.

## Neon connection string
Neon Console → a projekted → **Connect** → másold ki a connection stringet
(`postgresql://...neon.tech/neondb?sslmode=require`).

## Helyi futtatás (Node.js 20+)
```bash
npm install
# Windows PowerShell:  $env:DATABASE_URL="postgresql://..."
# macOS/Linux:         export DATABASE_URL="postgresql://..."
npm start
```
Vagy a `.env.example` alapján készíts `.env` fájlt, és indítsd így: `node --env-file=.env server.js`
Ellenőrzés: http://localhost:3000/health → `{"status":"ok","storage":"postgres"}`

## Mérés beküldése
```bash
curl -X POST http://localhost:3000/readings \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <kulcs, ha be van állítva>" \
  -d '{"sensor_id": "nappali-1", "temperature": 21.7}'
```
PowerShell:
```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/readings `
  -ContentType "application/json" -Body '{"sensor_id":"nappali-1","temperature":21.7}'
```

## Webes felület
A szolgáltatás gyökércímén (pl. `https://<cimed>.onrender.com/`) egy oldal mutatja:
- helyenként a legutóbbi értéket és hogy mikor érkezett (1 óránál régebbi: narancs),
- grafikont (hely és időszak választható, egérrel a pontok adatai láthatók),
- az utolsó 50 mérést táblázatban.
Az oldal percenként magától frissül. A fájl: `public/index.html`.

## Lekérdezés
- `GET /readings` – legfrissebb elöl, `?sensor_id=nappali-1&limit=50`
- `GET /readings/latest` – érzékelőnként a legutóbbi érték
- `GET /health` – állapot és az adatbázis elérhetősége

## Telepítés Renderre (ingyenes csomag)
1. Töltsd fel a mappát egy GitHub repóba (`node_modules`, `data`, `.env` nélkül).
2. Render Dashboard → **New → Blueprint**, válaszd ki a repót.
3. A létrehozáskor add meg a `DATABASE_URL` értékét (Neon connection string), opcionálisan az `API_KEY`-t.
