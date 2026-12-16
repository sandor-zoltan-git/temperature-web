/**
 * Hőmérséklet-gyűjtő webservice – váz (Render-re telepíthető), Node.js + Express.
 *
 * Végpontok:
 *   GET  /health            -> állapotellenőrzés (Render health check)
 *   POST /readings          -> mérés beküldése {"sensor_id": "...", "temperature": 21.5}
 *   GET  /readings          -> mérések listázása (opcionális ?sensor_id=...&limit=...)
 *   GET  /readings/latest   -> minden érzékelő legutóbbi mérése
 *
 * Tárolás: egyelőre memóriában (újraindításkor elvész).
 * Opcionális védelem: ha az API_KEY környezeti változó be van állítva,
 * a POST kéréshez "X-API-Key" fejléc kell.
 */
const express = require("express");

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || "";
const MAX_STORED = parseInt(process.env.MAX_STORED || "10000", 10);

const app = express();
app.use(express.json());

const readings = [];
let nextId = 1;

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.post("/readings", (req, res) => {
  if (API_KEY && req.get("X-API-Key") !== API_KEY) {
    return res.status(401).json({ error: "Érvénytelen vagy hiányzó API kulcs" });
  }

  const { sensor_id, temperature } = req.body || {};
  const errors = [];

  if (typeof sensor_id !== "string" || sensor_id.trim().length < 1 || sensor_id.length > 64) {
    errors.push("sensor_id: kötelező szöveg, 1–64 karakter");
  }
  const temp =
    typeof temperature === "string" && temperature.trim() !== "" ? Number(temperature) : temperature;
  if (typeof temp !== "number" || !Number.isFinite(temp) || temp < -100 || temp > 200) {
    errors.push("temperature: kötelező szám -100 és 200 között");
  }
  if (errors.length) return res.status(422).json({ errors });

  const item = {
    id: nextId++,
    sensor_id: sensor_id.trim(),
    temperature: temp,
    received_at: new Date().toISOString(),
  };
  readings.push(item);
  if (readings.length > MAX_STORED) readings.shift();

  res.status(201).json(item);
});

app.get("/readings", (req, res) => {
  const { sensor_id } = req.query;
  let limit = parseInt(req.query.limit || "100", 10);
  if (!Number.isFinite(limit) || limit < 1) limit = 100;
  limit = Math.min(limit, 1000);

  const data = sensor_id ? readings.filter((r) => r.sensor_id === sensor_id) : readings;
  res.json(data.slice(-limit).reverse()); // legfrissebb elöl
});

app.get("/readings/latest", (req, res) => {
  const latest = {};
  for (const r of readings) latest[r.sensor_id] = r;
  res.json(Object.values(latest));
});

// Hibás JSON és egyéb hibák kezelése
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Hibás JSON a kérés törzsében" });
  }
  console.error(err);
  res.status(500).json({ error: "Belső hiba" });
});

app.listen(PORT, () => console.log(`Hőmérséklet-gyűjtő fut a ${PORT} porton`));
