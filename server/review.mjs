import postgres from "postgres";
import { env } from "./env.mjs";

let sql;

function db() {
  if (!env.databaseUrl) {
    const err = new Error("Reviews are off right now.");
    err.status = 503;
    throw err;
  }
  sql ??= postgres(env.databaseUrl, { max: 1, ssl: "require", prepare: false });
  return sql;
}

/** Saves one review. Callers cannot list them. */
export async function saveReview(input) {
  const body = String(input?.body || "").replace(/\s+/g, " ").trim();
  if (body.length < 2) {
    const err = new Error("Write a short note first.");
    err.status = 400;
    throw err;
  }
  if (body.length > 2000) {
    const err = new Error("Keep it under 2,000 characters.");
    err.status = 400;
    throw err;
  }
  const email = typeof input?.email === "string" && input.email.includes("@") ? input.email.trim().slice(0, 200) : null;
  await db()`insert into site_reviews (body, email) values (${body}, ${email})`;
  return { ok: true };
}
