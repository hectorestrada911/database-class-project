// Pulls freshly posted US jobs from public Greenhouse, Lever and Ashby boards
// and upserts them through ingest_board(), one transaction per company.
//
//   node scripts/ingest.mjs            all boards in data/boards.json
//   node scripts/ingest.mjs --limit 40 first 40 boards (quick refresh)
//
// Needs DATABASE_URL (.env locally, a repository secret in GitHub Actions).
import { readFileSync, existsSync } from "node:fs";
import postgres from "postgres";

if (!process.env.DATABASE_URL && existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m) process.env[m[1]] = m[2];
  }
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const MAX_AGE_DAYS = 90;
const CONCURRENCY = 16;
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg > 0 ? Number(process.argv[limitArg + 1]) : Infinity;

const sql = postgres(process.env.DATABASE_URL, { max: 4, ssl: "require", prepare: false, onnotice: () => {} });

const STATES =
  "AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY";
const US_RX = new RegExp(
  `united states|\\bu\\.?s\\.?a?\\b|,\\s*(${STATES})\\b|\\b(new york|san francisco|bay area|seattle|austin|boston|chicago|los angeles|san diego|denver|atlanta|miami|washington|palo alto|mountain view|sunnyvale|san jose|menlo park|redmond|portland|pittsburgh|philadelphia|dallas|houston|salt lake|phoenix|nashville|raleigh|minneapolis|detroit|columbus|irvine|santa monica|brooklyn|arlington|reston|huntsville|cambridge, ma)\\b`,
  "i"
);
const FOREIGN_RX =
  /\b(canada|toronto|vancouver|montreal|united kingdom|\buk\b|london|ireland|dublin|germany|berlin|munich|france|paris|spain|madrid|barcelona|netherlands|amsterdam|poland|warsaw|india|bangalore|bengaluru|hyderabad|pune|singapore|japan|tokyo|australia|sydney|melbourne|brazil|mexico|argentina|israel|tel aviv|china|shanghai|beijing|korea|seoul|emea|apac|latam|europe|switzerland|zurich|sweden|stockholm|denmark|portugal|lisbon|romania|serbia|ukraine|czech|prague|philippines|vietnam|taiwan|hong kong|new zealand|colombia|chile|costa rica|uruguay|south africa|nigeria|kenya|egypt|uae|dubai|saudi|turkey|istanbul|italy|milan|belgium|austria|finland|norway|greece|hungary|estonia|lithuania|latvia|bulgaria|croatia|slovakia|slovenia|pakistan|indonesia|malaysia|thailand)\b/i;

function isUS(location, remote) {
  const loc = String(location || "");
  if (US_RX.test(loc)) return true;
  if (FOREIGN_RX.test(loc)) return false;
  return remote || /^\s*remote\s*$/i.test(loc) || /remote\s*[-(,]\s*(us|united states|north america)/i.test(loc);
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
function decode(s) {
  return String(s || "").replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}
function htmlToText(html) {
  return decode(decode(html))
    .replace(/<\s*(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim()
    .slice(0, 8000);
}

const pretty = (t) => t.split(/[-_ ]+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ").replace(/\d+$/, "").trim();

async function getJSON(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { "user-agent": "leadline-ingest/1.0 (class project)" } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const cutoff = Date.now() - MAX_AGE_DAYS * 86400000;
const fresh = (iso) => iso && Date.parse(iso) > cutoff;

async function greenhouse(token) {
  const [board, data] = await Promise.all([
    getJSON(`https://boards-api.greenhouse.io/v1/boards/${token}`),
    getJSON(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs?content=true`)
  ]);
  if (!data?.jobs) return null;
  const jobs = data.jobs
    .map((j) => {
      const location = j.location?.name || "";
      return {
        external_id: String(j.id),
        title: j.title,
        location,
        is_remote: /remote/i.test(location) || /remote/i.test(j.title || ""),
        url: j.absolute_url,
        description: htmlToText(j.content),
        posted_at: j.first_published || j.updated_at
      };
    })
    .filter((j) => fresh(j.posted_at) && isUS(j.location, j.is_remote));
  return { name: board?.name || pretty(token), jobs };
}

async function lever(token) {
  const data = await getJSON(`https://api.lever.co/v0/postings/${token}?mode=json`);
  if (!Array.isArray(data)) return null;
  const jobs = data
    .map((j) => {
      const location = j.categories?.allLocations?.join(" / ") || j.categories?.location || "";
      const remote = j.workplaceType === "remote" || /remote/i.test(location) || /remote/i.test(j.text || "");
      const lists = (j.lists || []).map((l) => `${l.text}\n${htmlToText(l.content)}`).join("\n");
      return {
        external_id: j.id,
        title: j.text,
        location,
        is_remote: remote,
        url: j.hostedUrl,
        description: `${j.descriptionPlain || ""}\n${lists}\n${j.additionalPlain || ""}`.trim().slice(0, 8000),
        posted_at: j.createdAt ? new Date(j.createdAt).toISOString() : null
      };
    })
    .filter((j) => fresh(j.posted_at) && isUS(j.location, j.is_remote));
  return { name: pretty(token), jobs };
}

async function ashby(token) {
  const data = await getJSON(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}`);
  if (!data?.jobs) return null;
  const jobs = data.jobs
    .filter((j) => j.isListed !== false)
    .map((j) => {
      const country = j.address?.postalAddress?.addressCountry || "";
      const location = [j.location, ...(j.secondaryLocations || []).map((s) => s.location)].filter(Boolean).join(" / ");
      const remote = j.isRemote || j.workplaceType === "Remote";
      return {
        external_id: j.id,
        title: j.title,
        location: country && !location.includes(country) ? `${location}, ${country}` : location,
        is_remote: !!remote,
        url: j.jobUrl,
        description: (j.descriptionPlain || htmlToText(j.descriptionHtml)).slice(0, 8000),
        posted_at: j.publishedAt
      };
    })
    .filter((j) => fresh(j.posted_at) && isUS(j.location, j.is_remote));
  return { name: data.jobs[0]?.organizationName || pretty(token), jobs };
}

const FETCHERS = { greenhouse, lever, ashby };
const boards = JSON.parse(readFileSync(new URL("../data/boards.json", import.meta.url), "utf8"));
const queue = ["greenhouse", "lever", "ashby"].flatMap((ats) => (boards[ats] || []).map((token) => ({ ats, token }))).slice(0, LIMIT);

const totals = { boards: 0, empty: 0, inserted: 0, updated: 0, closed: 0, failed: 0 };
const started = Date.now();

async function work() {
  while (queue.length) {
    const { ats, token } = queue.shift();
    const board = await FETCHERS[ats](token);
    if (!board) {
      totals.failed++;
      continue;
    }
    const jobs = board.jobs.filter((j) => j.title && j.url?.startsWith("https://"));
    if (!jobs.length) {
      totals.empty++;
      continue;
    }
    try {
      const [{ r }] = await sql.begin((tx) => tx`select ingest_board(${ats}, ${token}, ${board.name.trim()}, ${tx.json(jobs)}) as r`);
      totals.boards++;
      totals.inserted += r.inserted;
      totals.updated += r.updated;
      totals.closed += r.closed;
      console.log(`${ats.padEnd(10)} ${board.name.padEnd(32)} +${r.inserted} ~${r.updated} -${r.closed}`);
    } catch (e) {
      totals.failed++;
      console.error(`${ats} ${token}: ${e.message}`);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, work));
console.log(JSON.stringify({ ...totals, seconds: Math.round((Date.now() - started) / 1000) }));
await sql.end();
