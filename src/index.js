import { PAGE } from "./page.js";
import { all, run, json, list } from "./util.js";
import { devices, readDevices, switchPlug } from "./tuya.js";
import { record, summary, powerLog, addMeter } from "./usage.js";
import { savePhoto, lastPhoto, readMeter } from "./camera.js";

// The camera has no password, it sends its own key instead.
async function upload(request, env, ctx) {
  try {
    const response = await savePhoto(request, env);
    if (response.ok && env.AI) {
      ctx.waitUntil(readMeter(env).catch((error) => console.log(error.message)));
    }
    return response;
  } catch (error) {
    return json({ error: error.message }, 500);
  }
}

function loggedIn(request, env) {
  const expected = "Basic " + btoa(`${env.LOGIN_USER || "admin"}:${env.PASSWORD}`);
  return Boolean(env.PASSWORD) && request.headers.get("authorization") === expected;
}

async function get(path, env) {
  if (path === "/api/photo") return lastPhoto(env);
  if (path === "/") {
    return new Response(PAGE, { headers: { "content-type": "text/html;charset=utf-8" } });
  }
  if (path === "/api/log") return powerLog(env);
  if (path === "/api/last") {
    const [row] = await all(env, "SELECT MAX(ts) AS t FROM airead");
    return json({ t: row.t });
  }
  if (path === "/api/data") {
    const plugs = await readDevices(env).catch((error) => [{ name: "Tuya", error: error.message }]);
    return json({ devices: plugs, ...(await summary(env)) });
  }
  return null;
}

async function change(path, method, body, env) {
  if (path === "/api/read" && method === "POST") {
    if (!env.AI) return json({ error: "Workers AI is not connected" }, 500);
    const result = await readMeter(env, true);
    return json(result, result.error ? 400 : 200);
  }

  if (path === "/api/meter") {
    if (method === "POST") return addMeter(env, body);
    await run(env, "DELETE FROM meter WHERE rowid=(SELECT rowid FROM meter ORDER BY ts DESC LIMIT 1)");
    return json({ ok: true });
  }

  if (path === "/api/load") {
    const { nama, watt, jam, id } = body;
    if (method === "DELETE") {
      await run(env, "DELETE FROM beban WHERE rowid=?", id);
    } else if (nama && watt > 0 && watt < 20000 && jam > 0 && jam <= 24) {
      const values = [String(nama).slice(0, 40), Number(watt), Number(jam)];
      await run(env, "INSERT INTO beban (nama,watt,jam) VALUES (?,?,?)", ...values);
    } else {
      return json({ error: "Fill in name, watt and hours (max 24)" }, 400);
    }
    return json({ ok: true });
  }

  if (path === "/api/switch") {
    const device = devices(env).find((d) => d.id === body.id);
    if (!device) return json({ error: "Unknown device" }, 404);
    if (!body.on && list(env.ALWAYS_ON).includes(device.name)) {
      return json({ error: device.name + " is locked on" }, 403);
    }
    await switchPlug(env, device.id, !!body.on);
    return json({ ok: true });
  }

  return new Response("Not found", { status: 404 });
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    const { method } = request;

    if (method === "POST" && pathname === "/api/photo") return upload(request, env, ctx);

    if (!loggedIn(request, env)) {
      return new Response("Login required", {
        status: 401,
        headers: { "www-authenticate": 'Basic realm="Miracle House"' },
      });
    }

    try {
      const page = await get(pathname, env);
      if (page) return page;

      // the custom header blocks cross-site form posts
      if (!request.headers.get("x-aksi") || method === "GET") {
        return new Response("Not found", { status: 404 });
      }
      return await change(pathname, method, await request.json(), env);
    } catch (error) {
      return json({ error: error.message }, 500);
    }
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(record(env));
  },
};
