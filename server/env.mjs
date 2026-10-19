import { existsSync, readFileSync } from "node:fs";

// Local runs read .env; on Vercel the same names come from project settings.
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

export const env = {
  get openaiKey() {
    return process.env.OPENAI_API_KEY || "";
  },
  get openaiModel() {
    return process.env.OPENAI_MODEL || "gpt-5-mini";
  },
  get databaseUrl() {
    return process.env.DATABASE_URL || "";
  }
};
