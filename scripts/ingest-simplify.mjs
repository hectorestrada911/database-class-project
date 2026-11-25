// New grad and internship roles from public lists. Simplify publishes JSON.
// SpeedyApply publishes a markdown table of USA roles. We keep active US
// postings from the last 6 months and skip links the boards already have.
//
//   node scripts/ingest-simplify.mjs
//   node scripts/ingest-simplify.mjs --dry
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import postgres from "postgres";

if (!process.env.DATABASE_URL && existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const SOURCES = [
  { name: "new grad", url: "https://raw.githubusercontent.com/SimplifyJobs/New-Grad-Positions/dev/.github/scripts/listings.json", mark: "new_grad" },
  { name: "internships", url: "https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/.github/scripts/listings.json", mark: "intern" },
  { name: "summer 2027", url: "https://raw.githubusercontent.com/SimplifyJobs/Summer2027-Internships/dev/.github/scripts/listings.json", mark: "intern" },
  { name: "speedyapply new grad", url: "https://raw.githubusercontent.com/speedyapply/2026-SWE-College-Jobs/main/NEW_GRAD_USA.md", mark: "new_grad", format: "md" },
  { name: "speedyapply intern", url: "https://raw.githubusercontent.com/speedyapply/2026-SWE-College-Jobs/main/README.md", mark: "intern", format: "md" }
];
const MAX_AGE_DAYS = 180;
const DRY = process.argv.includes("--dry");

const STATES =
  "AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY";
const US_RX = new RegExp(
  `united states|\\bu\\.?s\\.?a?\\b|,\\s*(${STATES})\\b|\\b(new york|nyc|san francisco|bay area|seattle|austin|boston|chicago|los angeles|san diego|denver|atlanta|miami|washington|palo alto|mountain view|sunnyvale|san jose|menlo park|redmond|portland|pittsburgh|philadelphia|dallas|houston|salt lake|phoenix|nashville|raleigh|minneapolis|detroit|columbus|irvine|santa monica|brooklyn|arlington|reston|huntsville|cambridge, ma|cupertino)\\b`,
  "i"
);
const FOREIGN_RX =
  /\b(canada|toronto|vancouver|montreal|united kingdom|\buk\b|london|ireland|dublin|germany|berlin|munich|france|paris|spain|madrid|barcelona|netherlands|amsterdam|poland|warsaw|india|bangalore|bengaluru|hyderabad|pune|singapore|japan|tokyo|australia|sydney|melbourne|brazil|mexico|argentina|israel|tel aviv|china|shanghai|beijing|korea|seoul|emea|apac|latam|europe|switzerland|zurich|sweden|stockholm|denmark|portugal|lisbon|romania|serbia|ukraine|czech|prague|philippines|vietnam|taiwan|hong kong|new zealand|colombia|chile|costa rica|uruguay|south africa|nigeria|kenya|egypt|uae|dubai|saudi|turkey|istanbul|italy|milan|belgium|austria|finland|norway|greece|hungary|estonia|lithuania|latvia|bulgaria|croatia|slovakia|slovenia|pakistan|indonesia|malaysia|thailand)\b/i;

function isUS(location) {
  const loc = String(location || "");
  if (US_RX.test(loc)) return true;
  if (FOREIGN_RX.test(loc)) return false;
  return false;
}

function ageToPosted(age) {
  const m = String(age || "").match(/(\d+)\s*(mo|w|d)/i);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  const days = unit === "mo" ? n * 30 : unit === "w" ? n * 7 : n;
  if (days > MAX_AGE_DAYS) return null;
  return Math.floor(Date.now() / 1000 - days * 86400);
}

/** SpeedyApply publishes a markdown table, not JSON. Each row is one real posting. */
function parseMarkdown(text) {
  const out = [];
  for (const line of text.split("\n")) {
    if (!line.startsWith("|") || line.includes("---")) continue;
    const cells = line.split("|").slice(1, -1).map((s) => s.trim());
    if (cells.length < 5) continue;
    const company = (cells[0].match(/<strong>([^<]+)<\/strong>/) || [])[1];
    if (!company || /^company$/i.test(company)) continue;
    const title = cells[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
    const location = cells[2].replace(/<[^>]+>/g, "").trim();
    const posting = cells.slice(3).find((c) => /href="https:/.test(c));
    const ageCell = cells.find((c) => /^\d+\s*(mo|w|d)$/i.test(c.replace(/<[^>]+>/g, "").trim()));
    const hrefs = [...String(posting || "").matchAll(/href="(https:\/\/[^"]+)"/g)].map((m) => m[1]).filter((h) => !/imgur\.com/i.test(h));
    const url = hrefs.at(-1);
    const posted = ageToPosted(ageCell);
    if (!title || !url || !posted) continue;
    out.push({
      active: true,
      id: createHash("sha1").update(url).digest("hex").slice(0, 20),
      title,
      company_name: company,
      url,
      locations: [location || "United States"],
      date_posted: posted
    });
  }
  return out;
}

function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "simplify";
}

function atsId(url) {
  const gh = url.match(/greenhouse\.io\/[^/]+\/jobs\/(\d+)/i);
  if (gh) return gh[1];
  const lever = url.match(/jobs\.lever\.co\/[^/]+\/([0-9a-f-]{36})/i);
  if (lever) return lever[1];
  const ashby = url.match(/jobs\.ashbyhq\.com\/[^/]+\/([0-9a-f-]{36})/i);
  if (ashby) return ashby[1];
  return null;
}

const sql = postgres(process.env.DATABASE_URL, { max: 4, ssl: "require", prepare: false, onnotice: () => {} });
const cutoff = Date.now() / 1000 - MAX_AGE_DAYS * 86400;
const activeIds = [];
const totals = { sources: {} };

for (const source of SOURCES) {
  const res = await fetch(source.url, { headers: { "user-agent": "leadline-ingest/1.0 (class project)" } });
  if (!res.ok) {
    console.error(`${source.name} returned ${res.status}`);
    process.exit(1);
  }
  const rows = source.format === "md" ? parseMarkdown(await res.text()) : await res.json();
  for (const j of rows) if (j?.active && j.id && source.format !== "md") activeIds.push(String(j.id));

  const fresh = rows.filter((j) => {
    if (!j?.active || !j.title || !j.company_name) return false;
    if (!/^https:\/\//.test(j.url || "")) return false;
    const posted = Number(j.date_posted || 0);
    if (!posted || posted < cutoff) return false;
    const loc = (j.locations || []).join(" / ");
    if (source.format === "md") return !FOREIGN_RX.test(loc) || US_RX.test(loc);
    return isUS(loc);
  });

  const urls = fresh.map((j) => j.url);
  const ids = fresh.map((j) => atsId(j.url)).filter(Boolean);
  const haveUrl = new Set(urls.length ? (await sql`select url from jobs where url = any(${urls})`).map((r) => r.url) : []);
  const haveId = new Set(ids.length ? (await sql`select external_id from jobs where external_id = any(${ids})`).map((r) => r.external_id) : []);

  const byCompany = new Map();
  let skipped = 0;
  for (const j of fresh) {
    const id = atsId(j.url);
    if (haveUrl.has(j.url) || (id && haveId.has(id))) {
      skipped++;
      continue;
    }
    const name = String(j.company_name).trim().slice(0, 80);
    const location = (j.locations || []).join(" / ").slice(0, 200);
    const posted = new Date(Math.min(Number(j.date_posted) * 1000, Date.now())).toISOString();
    const list = byCompany.get(name) || [];
    list.push({
      external_id: String(j.id).slice(0, 40),
      title: String(j.title).slice(0, 200),
      location,
      is_remote: /remote/i.test(location),
      url: j.url,
      description: "",
      posted_at: posted
    });
    byCompany.set(name, list);
  }

  const part = { listed: rows.length, fresh: fresh.length, skipped, companies: byCompany.size, inserted: 0, updated: 0, marked: 0 };
  if (!DRY) {
    for (const [name, jobs] of byCompany) {
      try {
        const [{ r }] = await sql.begin((tx) => tx`select ingest_board('web', ${slug(name)}, ${name}, ${tx.json(jobs)}, false) as r`);
        part.inserted += r.inserted;
        part.updated += r.updated;
      } catch (e) {
        console.error(`${name}: ${e.message}`);
      }
    }
    const saved = [...byCompany.values()].flat().map((j) => j.url);
    if (saved.length) {
      const marked = await sql`
        update jobs set level = ${source.mark}
        where url = any(${saved}) and level = 'unknown'
        returning job_id`;
      part.marked = marked.length;
    }
  }
  totals.sources[source.name] = part;
}

if (!DRY && activeIds.length) {
  const closed = await sql`
    update jobs j set is_open = false
    from companies c
    where j.company_id = c.company_id
      and c.ats = 'web'
      and j.is_open
      and j.external_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      and not (j.external_id = any(${activeIds}))
    returning j.job_id`;
  totals.closed = closed.length;
}
console.log(JSON.stringify(totals));
await sql.end();
