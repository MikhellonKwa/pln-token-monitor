// Small Tuya Cloud client (the API behind Smart Life plugs).
import { list } from "./util.js";

const encoder = new TextEncoder();
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");

// Every request is signed with HMAC-SHA256, see the Tuya docs on "signature".
async function request(env, method, path, body, token = "") {
  const text = body ? JSON.stringify(body) : "";
  const t = Date.now().toString();
  const bodyHash = hex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
  const toSign = env.TUYA_ID + token + t + [method, bodyHash, "", path].join("\n");

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(env.TUYA_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sign = hex(await crypto.subtle.sign("HMAC", key, encoder.encode(toSign))).toUpperCase();

  const headers = {
    client_id: env.TUYA_ID,
    t,
    sign,
    sign_method: "HMAC-SHA256",
    "content-type": "application/json",
  };
  if (token) headers.access_token = token;

  const response = await fetch(env.TUYA_HOST + path, { method, headers, body: text || undefined });
  const data = await response.json();
  if (!data.success) throw new Error(`Tuya ${data.code}: ${data.msg}`);
  return data.result;
}

async function getToken(env) {
  const result = await request(env, "GET", "/v1.0/token?grant_type=1");
  return result.access_token;
}

// DEVICES looks like "Computer:<id>,System:<id>"
export const devices = (env) =>
  list(env.DEVICES).map((entry) => {
    const [name, id] = entry.split(":").map((part) => part.trim());
    return { name, id };
  });

async function readPlugs(env) {
  if (!env.TUYA_ID || !env.TUYA_SECRET || !devices(env).length) return [];
  const token = await getToken(env);
  const locked = list(env.ALWAYS_ON);

  return Promise.all(
    devices(env).map(async (device) => {
      try {
        const status = await request(env, "GET", `/v1.0/devices/${device.id}/status`, null, token);
        const values = Object.fromEntries(status.map((s) => [s.code, s.value]));
        return {
          ...device,
          on: values.switch_1 ?? values.switch ?? false,
          watt: (values.cur_power ?? 0) / 10,
          locked: locked.includes(device.name),
        };
      } catch (error) {
        return { ...device, error: error.message };
      }
    }),
  );
}

// One plug can sit behind another. Subtract the inner one so nothing is counted twice.
export async function readDevices(env) {
  const readings = await readPlugs(env);
  const [outerName, innerName] = (env.NESTED || "System>Computer").split(">");
  const outer = readings.find((d) => d.name === outerName);
  const inner = readings.find((d) => d.name === innerName);

  if (outer && inner && !outer.error) {
    if (inner.error) outer.error = "Waiting for " + innerName;
    else if (inner.on) outer.watt = Math.max(0, Math.round((outer.watt - inner.watt) * 10) / 10);
  }
  return readings;
}

export async function switchPlug(env, id, on) {
  const commands = [{ code: "switch_1", value: on }];
  await request(env, "POST", `/v1.0/devices/${id}/commands`, { commands }, await getToken(env));
}
