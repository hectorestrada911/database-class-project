// Indexed vs unindexed timings for the queries the app actually runs.
// Each "without index" run drops the index inside a transaction and rolls
// back, so the live database is never changed.
//   node scripts/benchmark.mjs  -> prints a table and writes docs/benchmark.json
import { writeFileSync } from "node:fs";
import "../server/env.mjs";
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL, { ssl: "require", prepare: false, max: 1, onnotice: () => {} });
const RUNS = 7;

const CASES = [
  {
    name: "Title search: jobs whose title matches 'software engineer'",
    index: "jobs_title_doc_idx",
    query: `select job_id from jobs where title_doc @@ websearch_to_tsquery('english', 'software engineer') and is_open`
  },
  {
    name: "Freshness: open jobs posted in the last 24 hours, newest first",
    index: "jobs_open_posted_idx",
    query: `select job_id, posted_at from jobs where is_open and posted_at > now() - interval '1 day' order by posted_at desc limit 50`
  },
  {
    name: "Skill demand: jobs that ask for PostgreSQL",
    index: "job_skills_skill_idx",
    query: `select count(*) from job_skills where skill_id = (select skill_id from skills where name = 'postgresql')`
  },
  {
    name: "Company page: open jobs for one company",
    index: "jobs_company_idx",
    query: `select job_id, title from jobs where company_id = (select company_id from companies order by company_id limit 1 offset 10)`
  }
];

async function time(tx, query) {
  const plan = await tx.unsafe(`explain (analyze, format json) ${query}`);
  const p = plan[0]["QUERY PLAN"][0];
  const node = JSON.stringify(p.Plan).match(/"Node Type":"([^"]+)"/g).map((m) => m.slice(13, -1));
  return { ms: p["Execution Time"], nodes: [...new Set(node)].slice(0, 3).join(" > ") };
}

const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];

const rows = [];
const [{ jobs }] = await sql`select count(*)::int as jobs from jobs`;
for (const c of CASES) {
  const withIdx = [];
  let planWith = "";
  for (let i = 0; i < RUNS; i++) {
    const t = await sql.begin((tx) => time(tx, c.query));
    withIdx.push(t.ms);
    planWith = t.nodes;
  }
  const without = [];
  let planWithout = "";
  for (let i = 0; i < RUNS; i++) {
    try {
      await sql.begin(async (tx) => {
        await tx.unsafe(`drop index ${c.index}`);
        const t = await time(tx, c.query);
        without.push(t.ms);
        planWithout = t.nodes;
        throw new Error("rollback");
      });
    } catch (e) {
      if (e.message !== "rollback") throw e;
    }
  }
  const a = median(withIdx);
  const b = median(without);
  rows.push({ case: c.name, index: c.index, with_ms: +a.toFixed(3), without_ms: +b.toFixed(3), speedup: +(b / a).toFixed(1), plan_with: planWith, plan_without: planWithout });
}

console.log(`jobs table: ${jobs} rows, median of ${RUNS} runs\n`);
console.table(rows.map((r) => ({ query: r.case.slice(0, 48), index: r.index, "with (ms)": r.with_ms, "without (ms)": r.without_ms, speedup: `${r.speedup}x` })));
writeFileSync(new URL("../docs/benchmark.json", import.meta.url), JSON.stringify({ measured_at: new Date().toISOString(), jobs, runs: RUNS, rows }, null, 2));
await sql.end();
