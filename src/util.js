export const json = (body, status = 200) => Response.json(body, { status });
export const now = () => Math.floor(Date.now() / 1000);

export const WIB = 7 * 3600;

export const list = (value) =>
  (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export async function all(env, sql, ...values) {
  const result = await env.DB.prepare(sql)
    .bind(...values)
    .all();
  return result.results;
}

export const run = (env, sql, ...values) =>
  env.DB.prepare(sql)
    .bind(...values)
    .run();
