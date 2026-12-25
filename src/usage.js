// Power log, billing period and the "days left" estimate.
import { all, run, json, now, WIB } from "./util.js";
import { readDevices } from "./tuya.js";

// readings are taken every 5 minutes
const KWH = "SUM(watt)*5.0/60/1000";
const DAY = `CAST((ts+${WIB})/86400 AS INTEGER)`;

const tariff = (env) => Number(env.TARIF) || 966;

export async function record(env) {
  const ts = now();
  for (const d of await readDevices(env)) {
    if (d.error) continue;
    await run(env, "INSERT INTO readings (ts,device,watt) VALUES (?,?,?)", ts, d.name, d.on ? d.watt : 0);
  }
}

// My billing period runs from the 25th to the 24th, Jakarta time.
function period() {
  const local = new Date(Date.now() + WIB * 1000);
  let month = local.getUTCMonth();
  if (local.getUTCDate() < 25) month--;
  const startOf = (m) => Date.UTC(local.getUTCFullYear(), m, 25) / 1000 - WIB;
  return { start: startOf(month), end: startOf(month + 1) };
}

const dailyKwh = (env, since) =>
  all(env, `SELECT ${DAY} AS day,${KWH} AS kwh FROM readings WHERE ts>=? GROUP BY day ORDER BY day`, since);

export async function summary(env) {
  const current = period();
  const since = current.start;

  const byDevice = await all(
    env,
    `SELECT device,${KWH} AS kwh,MAX(watt) AS peak FROM readings WHERE ts>=? GROUP BY device`,
    since,
  );
  const daily = await dailyKwh(env, since);
  const purchases = await all(
    env,
    "SELECT ts,rupiah,admin,kwh FROM beli WHERE ts>=? ORDER BY ts DESC",
    since,
  );
  const loads = await all(env, "SELECT rowid AS id,nama,watt,jam FROM beban");
  const meter = (await all(env, "SELECT ts,sisa,isi FROM meter ORDER BY ts DESC LIMIT 400")).reverse();

  // real usage, taken from the difference between two meter readings
  let used = 0;
  let seconds = 0;
  for (let i = 1; i < meter.length; i++) {
    const before = meter[i - 1];
    const after = meter[i];
    if (after.ts < since || before.ts < since - 86400) continue;
    used += before.sisa + after.isi - after.sisa;
    seconds += after.ts - before.ts;
  }

  const last = meter[meter.length - 1] || null;
  // need at least 12 hours of data before trusting the average
  const avg = seconds >= 43200 && used > 0 ? used / (seconds / 86400) : null;
  const listed = loads.reduce((sum, l) => sum + (l.watt * l.jam) / 1000, 0);

  let left = null;
  let days = null;
  let perDay = avg;
  let basis = avg ? "meter readings" : null;

  if (last) {
    const [plugs] = await all(env, `SELECT ${KWH} AS kwh FROM readings WHERE ts>?`, last.ts);
    const plugKwh = plugs.kwh || 0;
    const age = (now() - last.ts) / 86400;

    if (!avg && listed) {
      perDay = listed + (age > 0.04 ? plugKwh / age : 0);
      basis = "your appliance list, rough";
    }
    left = Math.max(0, last.sisa - (avg ? avg * age : listed * age + plugKwh));
    if (perDay > 0) days = left / perDay;
  }

  const [ai] = await all(env, "SELECT ts,photo,kwh,raw,note FROM airead ORDER BY ts DESC LIMIT 1");
  const [photo] = await all(env, "SELECT MAX(ts) AS ts FROM photo");

  return {
    ai: ai || null,
    photo: photo.ts,
    period: current,
    byDevice,
    daily,
    purchases,
    loads,
    listed,
    tariff: tariff(env),
    last,
    used,
    avg,
    history: meter.slice(-5).reverse(),
    left,
    perDay,
    days,
    basis,
  };
}

export async function powerLog(env) {
  const rows = await all(env, "SELECT ts,device,watt FROM readings WHERE ts>? ORDER BY ts", now() - 86400);
  const daily = await dailyKwh(env, period().start);
  return json({ rows, daily, tariff: tariff(env) });
}

export async function addMeter(env, body) {
  const sisa = Number(body.sisa);
  const isi = Number(body.isi || 0);
  const valid = sisa >= 0 && sisa < 100000 && isi >= 0 && isi < 100000;
  if (body.sisa === "" || !valid) return json({ error: "Invalid number" }, 400);

  const [previous] = await all(env, "SELECT sisa FROM meter ORDER BY ts DESC LIMIT 1");
  if (previous && sisa > previous.sisa + isi + 0.01) {
    return json({ error: "Higher than the last reading. Fill in the new token kWh too." }, 400);
  }
  await run(env, "INSERT INTO meter (ts,sisa,isi) VALUES (?,?,?)", now(), sisa, isi);
  return json({ ok: true });
}
