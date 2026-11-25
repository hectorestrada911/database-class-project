import { env } from "./env.mjs";
import { discover } from "./discover.mjs";
import { importJob } from "./import.mjs";
import { write } from "./write.mjs";
import { tailor } from "./tailor.mjs";

const routes = {
  "GET /api/health": async () => ({ openai: !!env.openaiKey, model: env.openaiModel, database: !!env.databaseUrl }),
  "POST /api/discover": (body) => discover(body),
  "POST /api/import": (body) => importJob(body),
  "POST /api/write": (body) => write(body),
  "POST /api/tailor": (body) => tailor(body)
};

/** Framework-free so the same code runs under Vite in dev and as a Vercel function. */
export async function handle(method, path, body) {
  const fn = routes[`${method} ${path.replace(/\/$/, "")}`];
  if (!fn) return { status: 404, json: { error: "not found" } };
  try {
    return { status: 200, json: await fn(body || {}) };
  } catch (e) {
    return { status: e.status || 500, json: { error: e.message } };
  }
}
