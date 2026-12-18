/**
 * Hőmérséklet-gyűjtő webservice – Node.js + Express, Render-re telepíthető.
 *
 * Végpontok:
 *   GET  /                  -> webes felület (grafikon, legutóbbi értékek)
 *   GET  /health            -> állapotellenőrzés (adatbázis-kapcsolattal együtt)
 *   POST /readings          -> mérés beküldése {"sensor_id": "...", "temperature": 21.5}
 *   GET  /readings          -> mérések listázása (opcionális ?sensor_id=...&limit=...)
 *   GET  /readings/latest   -> minden érzékelő legutóbbi mérése
 *
 * Tárolás:
 *   - ha a DATABASE_URL be van állítva -> PostgreSQL (pl. Neon)
 *   - különben -> helyi fájl (DATA_DIR/readings.jsonl), fejlesztéshez
 * Opcionális védelem: API_KEY környezeti változó -> a POST-hoz "X-API-Key" fejléc kell.
 */
const path = require("path");
const express = require("express");

const PORT = process.env.PORT || 3000;
const API_KEY = (process.env.API_KEY || "").trim();
const DATABASE_URL = (process.env.DATABASE_URL || "").trim();
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");

const store = DATABASE_URL
  ? require("./db").createDbStore(DATABASE_URL)
  : require("./storage").createFileStore(DATA_DIR);

const app = express();
app.use(express.json());
// Webes felület a gyökércímen (/): a public/index.html-t keresi, de ha az
// index.html a repó gyökerébe került, azt is megtalálja.
const fs = require("fs");
const PAGE = [path.join(__dirname, "public", "index.html"), path.join(__dirname, "index.html")]
  .find((p) => fs.existsSync(p));
console.log(PAGE ? `Webes felület: ${PAGE}` : "FIGYELEM: index.html nem található (public/index.html)");
app.get(["/", "/index.html"], (req, res) => {
  if (PAGE) return res.sendFile(PAGE);
  res.status(404).type("text").send("A webes felület fájlja (public/index.html) hiányzik a telepítésből.");
});

// Aszinkron útvonalak hibáinak továbbítása a hibakezelőhöz
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.get("/health", wrap(async (req, res) => {
  try {
    await store.ping();
    res.json({ status: "ok", storage: store.kind });
  } catch (err) {
    res.status(503).json({ status: "error", storage: store.kind, error: "Az adattár nem elérhető" });
  }
}));

app.post("/readings", wrap(async (req, res) => {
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

  const item = await store.add(sensor_id.trim(), temp);
  res.status(201).json(item);
}));

app.get("/readings", wrap(async (req, res) => {
  const sensor_id = typeof req.query.sensor_id === "string" ? req.query.sensor_id : undefined;
  let limit = parseInt(req.query.limit || "100", 10);
  if (!Number.isFinite(limit) || limit < 1) limit = 100;
  limit = Math.min(limit, 1000);
  res.json(await store.list(sensor_id, limit)); // legfrissebb elöl
}));

app.get("/readings/latest", wrap(async (req, res) => {
  res.json(await store.latest());
}));

// Hibakezelés
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Hibás JSON a kérés törzsében" });
  }
  console.error(err);
  res.status(500).json({ error: "Belső hiba" });
});

store
  .init()
  .then(() => app.listen(PORT, () => console.log(`Hőmérséklet-gyűjtő fut a ${PORT} porton`)))
  .catch((err) => {
    console.error("Indítási hiba (adattár):", err.message);
    process.exit(1);
  });
