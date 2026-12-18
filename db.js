/**
 * PostgreSQL (Neon) tárolás a meglévő "Temperature_data" táblához.
 *
 * A tábla oszlopai (Neonon létrehozva):
 *   id           integer   PRIMARY KEY
 *   timestamp    date      (ajánlott: timestamptz, lásd neon-javitas.sql)
 *   "sensor-id"  character varying
 *   temperature  numeric
 *
 * Környezeti változók:
 *   DATABASE_URL  – a Neon connection string
 *   TABLE_NAME    – alapértelmezés: Temperature_data (kis-nagybetű érzékeny!)
 */
const { Pool } = require("pg");

const TABLE_NAME = (process.env.TABLE_NAME || "").trim() || "Temperature_data";
const COL = { id: "id", ts: "timestamp", sensor: "sensor-id", temp: "temperature" };

// Idézőjeles azonosító (a nagybetű és a kötőjel miatt kötelező)
const q = (name) => '"' + String(name).replace(/"/g, '""') + '"';

const T = q(TABLE_NAME);
const ID = q(COL.id), TS = q(COL.ts), SENSOR = q(COL.sensor), TEMP = q(COL.temp);

// Egységes kimenet: { id, sensor_id, temperature, received_at }
const SELECT_COLS = `${ID} AS id, ${SENSOR} AS sensor_id, ${TEMP} AS temperature, ${TS}::timestamptz AS received_at`;

function createDbStore(connectionString) {
  const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: true },
    max: 5,
    idleTimeoutMillis: 30000,
  });
  pool.on("error", (err) => console.error("Adatbázis kapcsolat hiba:", err.message));

  let idHasDefault = true;

  async function init() {
    const { rows } = await pool.query(
      `SELECT column_name, data_type, column_default, is_identity
         FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = $1`,
      [TABLE_NAME]
    );
    if (rows.length === 0) {
      throw new Error(`A(z) "${TABLE_NAME}" tábla nem található az adatbázisban (TABLE_NAME ellenőrzése)`);
    }
    const cols = Object.fromEntries(rows.map((r) => [r.column_name, r]));
    const missing = Object.values(COL).filter((c) => !cols[c]);
    if (missing.length) {
      throw new Error(`Hiányzó oszlop(ok) a(z) "${TABLE_NAME}" táblában: ${missing.join(", ")}`);
    }

    const idCol = cols[COL.id];
    idHasDefault = idCol.column_default !== null || idCol.is_identity === "YES";
    if (!idHasDefault) {
      console.warn(
        "FIGYELEM: az id oszlopnak nincs automatikus értéke – a szolgáltatás MAX(id)+1-gyel számolja. " +
          "Ajánlott lefuttatni a neon-javitas.sql fájlt."
      );
    }
    if (cols[COL.ts].data_type === "date") {
      console.warn(
        "FIGYELEM: a timestamp oszlop típusa date, így csak a nap tárolódik, az időpont nem. " +
          "Ajánlott lefuttatni a neon-javitas.sql fájlt."
      );
    }
    console.log(`Tárolás: PostgreSQL, tábla: ${TABLE_NAME}`);
  }

  async function add(sensor_id, temperature) {
    if (idHasDefault) {
      const { rows } = await pool.query(
        `INSERT INTO ${T} (${SENSOR}, ${TEMP}, ${TS}) VALUES ($1, $2, now())
         RETURNING ${SELECT_COLS}`,
        [sensor_id, temperature]
      );
      return normalize(rows[0]);
    }
    // Tartalék: id kiosztása MAX(id)+1-gyel; ütközés (egyidejű beküldés) esetén újrapróbálja
    for (let attempt = 1; ; attempt++) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO ${T} (${ID}, ${SENSOR}, ${TEMP}, ${TS})
           SELECT COALESCE(MAX(${ID}), 0) + 1, $1, $2, now() FROM ${T}
           RETURNING ${SELECT_COLS}`,
          [sensor_id, temperature]
        );
        return normalize(rows[0]);
      } catch (err) {
        if (err.code === "23505" && attempt < 5) continue; // egyedi kulcs ütközés
        throw err;
      }
    }
  }

  async function list(sensor_id, limit) {
    const { rows } = await pool.query(
      `SELECT ${SELECT_COLS} FROM ${T}
        WHERE ($1::text IS NULL OR ${SENSOR} = $1)
        ORDER BY ${TS} DESC, ${ID} DESC
        LIMIT $2`,
      [sensor_id || null, limit]
    );
    return rows.map(normalize);
  }

  async function latest() {
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (${SENSOR}) ${SELECT_COLS} FROM ${T}
        ORDER BY ${SENSOR}, ${TS} DESC, ${ID} DESC`
    );
    return rows.map(normalize);
  }

  async function ping() {
    await pool.query("SELECT 1");
  }

  // A pg a numeric értéket szövegként adja vissza – itt számmá alakítjuk
  function normalize(r) {
    return {
      id: Number(r.id),
      sensor_id: r.sensor_id,
      temperature: Number(r.temperature),
      received_at: new Date(r.received_at).toISOString(),
    };
  }

  return { init, add, list, latest, ping, kind: "postgres" };
}

module.exports = { createDbStore };
