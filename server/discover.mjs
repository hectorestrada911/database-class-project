// "Search the web for more": OpenAI web search finds recent postings beyond
// the company boards we already ingest. Every link is fetched before it is
// stored, so a hallucinated or dead posting never reaches the database.
import { createHash } from "node:crypto";
import postgres from "postgres";
import { env } from "./env.mjs";
import { parseJSON, respond } from "./openai.mjs";

let sql;
const db = () => (sql ??= postgres(env.databaseUrl, { max: 2, ssl: "require", prepare: false, onnotice: () => {} }));

const LEVEL_WORDS = {
  intern: "internship",
  new_grad: "new grad or entry level",
  junior: "entry level or junior",
  mid: "mid level",
  senior: "senior",
  staff: "staff or principal",
  any: ""
};

const INSTRUCTIONS = `You find real, currently open job postings on the public web.
Rules:
- Only postings located in the United States or US remote.
- Only postings published in the last 30 days. If you cannot tell the date, skip it unless the page clearly says it is new.
- The url must be the posting itself on the employer's careers site or its applicant tracking system (Greenhouse, Lever, Ashby, Workday, SmartRecruiters, iCIMS, Jobvite). No aggregators like LinkedIn, Indeed, Glassdoor, ZipRecruiter, Built In, Wellfound.
- Never invent a posting, company or url. Fewer real results beat more guessed ones.
Reply with JSON only, no prose:
{"jobs":[{"title":"","company":"","location":"","remote":false,"url":"","posted_date":"YYYY-MM-DD or null","summary":"one sentence","skills":["up to 4"]}]}`;

const BLOCKED_HOSTS = /linkedin\.com|indeed\.com|glassdoor\.|ziprecruiter\.|builtin\.com|wellfound\.com|simplyhired\.|monster\.com|dice\.com/i;

const CLOSED = /job (is )?no longer (available|open)|position has been filled|this job has expired|page not found/;

/** The first slice of the page is enough to tell a dead posting from a live one. */
async function stillOpen(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch(url, { redirect: "follow", signal: ctrl.signal, headers: { "user-agent": "Mozilla/5.0 leadline-verify" } });
    if (!res.ok) return false;
    const reader = res.body?.getReader();
    if (!reader) return true;
    const chunks = [];
    let size = 0;
    while (size < 24000) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      size += value.byteLength;
    }
    reader.cancel().catch(() => {});
    const text = new TextDecoder().decode(await new Blob(chunks).arrayBuffer()).toLowerCase();
    return !CLOSED.test(text);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "unknown";

const recent = new Map();
const FRESH_MS = 10 * 60 * 1000;

export async function discover({ role, level = "any" }) {
  const r = String(role || "").trim().slice(0, 80);
  if (r.length < 2) throw Object.assign(new Error("role is required"), { status: 400 });

  const key = `${r.toLowerCase()}|${level}`;
  const hit = recent.get(key);
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.value;

  const text = await respond({
    instructions: INSTRUCTIONS,
    input: `Find up to 20 ${LEVEL_WORDS[level] || ""} "${r}" job postings in the United States published in the last 30 days. Stop when you have 20 real ones. Today is ${new Date().toISOString().slice(0, 10)}.`,
    webSearch: true
  });
  const found = (parseJSON(text).jobs || []).filter(
    (j) => j && j.title && j.company && /^https:\/\//.test(j.url || "") && !BLOCKED_HOSTS.test(j.url)
  );

  const monthAgo = Date.now() - 31 * 86400000;
  const checked = await Promise.all(found.map(async (j) => ((await stillOpen(j.url)) ? j : null)));
  const verified = checked.filter(Boolean).filter((j) => {
    const t = Date.parse(j.posted_date || "");
    return Number.isNaN(t) || t > monthAgo;
  });

  const byCompany = new Map();
  for (const j of verified) {
    const t = Date.parse(j.posted_date || "");
    const posted = Number.isNaN(t) ? new Date() : new Date(Math.min(t + 12 * 3600000, Date.now()));
    const list = byCompany.get(j.company.trim()) || [];
    list.push({
      external_id: createHash("sha1").update(j.url).digest("hex").slice(0, 20),
      title: String(j.title).slice(0, 200),
      location: String(j.location || (j.remote ? "Remote, US" : "United States")).slice(0, 200),
      is_remote: !!j.remote || /remote/i.test(j.location || ""),
      url: j.url,
      description: [j.summary, j.skills?.length ? `Skills: ${j.skills.join(", ")}` : ""].filter(Boolean).join("\n\n").slice(0, 4000),
      posted_at: posted.toISOString()
    });
    byCompany.set(j.company.trim(), list);
  }

  const saved = await Promise.all(
    [...byCompany].map(([company, jobs]) => db().begin((tx) => tx`select ingest_board('web', ${slug(company)}, ${company}, ${tx.json(jobs)}, false) as r`))
  );
  const inserted = saved.reduce((n, [{ r: out }]) => n + out.inserted, 0);
  const value = { suggested: found.length, verified: verified.length, inserted, companies: byCompany.size };
  recent.set(key, { at: Date.now(), value });
  return value;
}
