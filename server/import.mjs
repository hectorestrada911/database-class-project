// One pasted posting. Fetch the page, read the title, and save it as a job.
// No web search and no model. A link we already have comes back immediately.
import { createHash } from "node:crypto";
import postgres from "postgres";
import { env } from "./env.mjs";

let sql;
const db = () => (sql ??= postgres(env.databaseUrl, { max: 2, ssl: "require", prepare: false, onnotice: () => {} }));

const CLOSED = /linkedin\.com|indeed\.com|glassdoor\.|ziprecruiter\.|builtin\.com|wellfound\.com|simplyhired\.|monster\.com|dice\.com/i;

function fail(message) {
  const err = new Error(message);
  err.status = 422;
  return err;
}

function cleanUrl(raw) {
  const text = String(raw || "").trim();
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  let url;
  try {
    url = new URL(withScheme);
  } catch {
    throw fail("That is not a job link.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw fail("That is not a job link.");
  if (!url.hostname.includes(".")) throw fail("That is not a job link.");
  if (CLOSED.test(url.hostname)) throw fail("Paste the posting on the company site. LinkedIn and Indeed stay closed.");
  url.hash = "";
  return url.toString();
}

function decode(s) {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

function meta(html, name) {
  const a = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)["']`, "i");
  const b = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${name}["']`, "i");
  return decode((html.match(a) || html.match(b) || [])[1] || "");
}

function titleCase(s) {
  return String(s || "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function companyFromHost(url) {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, "");
  const parts = u.pathname.split("/").filter(Boolean);
  if (host.endsWith("greenhouse.io")) return titleCase(parts[0] === "embed" ? u.searchParams.get("for") : parts[0]);
  if (host === "jobs.lever.co" || host.endsWith("ashbyhq.com")) return titleCase(parts[0]);
  const name = host.split(".")[0];
  if (name === "jobs" || name === "careers" || name === "boards") return titleCase(host.split(".")[1]);
  return titleCase(name);
}

function heading(html) {
  const m = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  return m ? decode(m[1].replace(/<[^>]+>/g, " ")) : "";
}

function readPosting(html, url) {
  const companyGuess = companyFromHost(url);
  const h1 = heading(html);
  const raw = meta(html, "og:title") || decode((html.match(/<title[^>]*>([^<]+)<\/title>/i) || [])[1] || "");
  const parts = raw.split(/\s*[|–]\s*/).map((p) => decode(p)).filter(Boolean);
  const rolePart = parts.find((p) => !/careers|jobs|job board/i.test(p) && p.toLowerCase() !== companyGuess.toLowerCase()) || parts.at(-1) || "";
  let title = h1.length >= 2 && h1.length <= 140 && !/careers|job application/i.test(h1) ? h1 : rolePart;
  let company = companyGuess;
  const at = title.match(/^(?:job application for\s+)?(.+?)\s+at\s+([^|–-]{2,80})$/i);
  if (at) {
    title = at[1].trim();
    company = decode(at[2]);
  }
  title = title.replace(/^job application for\s+/i, "").replace(/\s*[|–-]\s*(Greenhouse|Lever|Ashby|Workday).*$/i, "").trim();
  const text = decode(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).slice(0, 4000);
  const remote = /remote/i.test(`${title} ${meta(html, "og:description")} ${text.slice(0, 500)}`);
  if (title.length < 2 || company.length < 2) throw fail("Couldn't read a job from that link.");
  return { title: title.slice(0, 200), company: company.slice(0, 80), remote, description: text };
}

async function readPage(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "user-agent": "Mozilla/5.0 leadline", accept: "text/html" }
    });
    if (!res.ok) throw fail("That link did not open.");
    const reader = res.body?.getReader();
    if (!reader) throw fail("That link did not open.");
    const chunks = [];
    let size = 0;
    while (size < 80_000) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
    }
    reader.cancel().catch(() => {});
    return Buffer.concat(chunks).toString("utf8");
  } catch (e) {
    if (e.status) throw e;
    throw fail("That link did not open.");
  } finally {
    clearTimeout(timer);
  }
}

function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "web";
}

async function existing(url) {
  const [row] = await db()`
    select j.job_id, j.title, c.name as company, j.url, j.location, j.is_remote
    from jobs j join companies c using (company_id)
    where j.url = ${url}
    limit 1`;
  if (!row) return null;
  return { ...row, job_id: Number(row.job_id), is_remote: !!row.is_remote };
}

export async function importJob({ url }) {
  const clean = cleanUrl(url);
  const have = await existing(clean);
  if (have && !/[|]/.test(have.title) && !/careers/i.test(have.title)) return have;

  const html = await readPage(clean);
  const post = readPosting(html, clean);
  const job = {
    external_id: createHash("sha1").update(clean).digest("hex").slice(0, 20),
    title: post.title,
    location: post.remote ? "Remote, US" : "United States",
    is_remote: post.remote,
    url: clean,
    description: post.description,
    posted_at: new Date().toISOString()
  };
  await db().begin((tx) => tx`select ingest_board('web', ${slug(post.company)}, ${post.company}, ${tx.json([job])}, false) as r`);
  const saved = await existing(clean);
  if (!saved) throw fail("Couldn't save that job.");
  return saved;
}
