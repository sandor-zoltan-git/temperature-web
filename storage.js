/**
 * Fájl alapú tárolás (JSON Lines) – helyi fejlesztéshez, ha nincs DATABASE_URL.
 * Ugyanazt az aszinkron felületet adja, mint a db.js.
 */
const fs = require("fs");
const path = require("path");

function createFileStore(dataDir) {
  const file = path.join(dataDir, "readings.jsonl");
  const readings = [];
  let nextId = 1;

  async function init() {
    fs.mkdirSync(dataDir, { recursive: true });
    if (fs.existsSync(file)) {
      for (const line of fs.readFileSync(file, "utf8").split("\n")) {
        if (!line.trim()) continue;
        try {
          const r = JSON.parse(line);
          readings.push(r);
          if (r.id >= nextId) nextId = r.id + 1;
        } catch {
          console.warn("Sérült sor kihagyva a readings.jsonl fájlban");
        }
      }
    }
    console.log(`Tárolás: fájl, ${file} (${readings.length} mérés betöltve)`);
  }

  async function add(sensor_id, temperature) {
    const item = { id: nextId++, sensor_id, temperature, received_at: new Date().toISOString() };
    fs.appendFileSync(file, JSON.stringify(item) + "\n", "utf8");
    readings.push(item);
    return item;
  }

  async function list(sensor_id, limit) {
    const data = sensor_id ? readings.filter((r) => r.sensor_id === sensor_id) : readings;
    return data.slice(-limit).reverse();
  }

  async function latest() {
    const m = {};
    for (const r of readings) m[r.sensor_id] = r;
    return Object.values(m);
  }

  async function ping() {}

  return { init, add, list, latest, ping, kind: "file" };
}

module.exports = { createFileStore };
