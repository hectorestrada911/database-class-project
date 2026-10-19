// Vercel entry point: /api/health, /api/discover, /api/write.
import { handle } from "../server/router.mjs";

export const config = { maxDuration: 120 };

export default async function handler(req, res) {
  const path = new URL(req.url, "http://x").pathname;
  const out = await handle(req.method, path, req.body);
  res.status(out.status).json(out.json);
}
