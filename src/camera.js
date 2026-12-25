// Photos from the ESP32-CAM, and reading the number on the meter.
import { all, run, json, now } from "./util.js";

const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const MAX_BYTES = 500000;
const KEEP_PHOTOS = 24;

// short pauses while testing, raise these for daily use
const PAUSE_MANUAL = 10;
const PAUSE_AUTO = 30;

const PROMPT =
  "This is a photo of an Indonesian prepaid electricity meter. It may be mirrored left to right. " +
  "Read the remaining kWh number on the LCD screen. Ignore barcodes, serial numbers and model names. " +
  "Look carefully for the small decimal point: the display usually has two digits after it, like 12.34. " +
  "Reply with only the number using a dot for decimals, or NONE if you cannot read it clearly.";

const latestPhoto = async (env) =>
  (await all(env, "SELECT ts,jpg FROM photo ORDER BY ts DESC,rowid DESC LIMIT 1"))[0];

export async function savePhoto(request, env) {
  if (!env.CAM_KEY || request.headers.get("x-cam-key") !== env.CAM_KEY) {
    return json({ error: "Wrong camera key" }, 401);
  }
  if (Number(request.headers.get("content-length")) > MAX_BYTES) {
    return json({ error: "Photo too large" }, 413);
  }

  const buffer = await request.arrayBuffer();
  const head = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  const isJpeg = head[0] === 0xff && head[1] === 0xd8;
  if (buffer.byteLength > MAX_BYTES || !isJpeg) {
    return json({ error: "Not a JPEG under 500 KB" }, 400);
  }

  await run(env, "INSERT INTO photo (ts,jpg) VALUES (?,?)", now(), buffer);
  await run(
    env,
    `DELETE FROM photo WHERE rowid NOT IN (SELECT rowid FROM photo ORDER BY ts DESC,rowid DESC LIMIT ${KEEP_PHOTOS})`,
  );
  return json({ ok: true });
}

export async function lastPhoto(env) {
  const photo = await latestPhoto(env);
  if (!photo) return new Response("No photo yet", { status: 404 });
  return new Response(new Uint8Array(photo.jpg), {
    headers: { "content-type": "image/jpeg", "cache-control": "no-store" },
  });
}

function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

async function askModel(env, image) {
  const result = await env.AI.run(MODEL, {
    max_tokens: 300,
    temperature: 0,
    chat_template_kwargs: { enable_thinking: false },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: PROMPT },
          { type: "image_url", image_url: { url: "data:image/jpeg;base64," + toBase64(image) } },
        ],
      },
    ],
  });
  const answer = result?.response ?? result?.choices?.[0].message.content;
  return String(answer).trim().slice(0, 80);
}

export async function readMeter(env, manual) {
  const photo = await latestPhoto(env);
  if (!photo) return { error: "No photo yet" };

  const [last] = await all(env, "SELECT ts,kwh,photo FROM airead ORDER BY ts DESC LIMIT 1");
  const tooSoon = last && now() - last.ts < (manual ? PAUSE_MANUAL : PAUSE_AUTO);
  const alreadyRead = last && !manual && last.photo === photo.ts;
  if (tooSoon || alreadyRead) return { error: "Just read, try again shortly" };

  const image = new Uint8Array(photo.jpg);
  if (image.length < 2500) return { error: "Photo looks blank" };

  const raw = await askModel(env, image);
  const match = raw.replace(",", ".").match(/^[0-9]{1,5}([.][0-9]{1,3})?[.]?$/);
  const kwh = match ? parseFloat(match[0]) : null;
  const ts = now();
  let note = "";

  // Saved without further checks for now, so a misread ends up in the history.
  if (kwh !== null) {
    const [current] = await all(env, "SELECT ts,sisa FROM meter ORDER BY ts DESC LIMIT 1");
    if (current && Math.abs(current.sisa - kwh) < 0.01) {
      note = "no change";
    } else {
      await run(env, "INSERT INTO meter (ts,sisa,isi) VALUES (?,?,0)", ts, kwh);
      note = "saved automatically";
    }
  }

  await run(
    env,
    "INSERT INTO airead (ts,photo,kwh,raw,note) VALUES (?,?,?,?,?)",
    ts,
    photo.ts,
    kwh,
    raw,
    note,
  );
  return { ok: true, kwh };
}
