import ERDiagram from '../components/ERDiagram'
import { Logo } from '../components/ui'
import { CONCEPTS } from '../content/concepts'
import { TEAM } from '../content/team'
import bench from '../../docs/benchmark.json'

const shot = (f: string) => `${import.meta.env.BASE_URL}img/screens/${f}`

const TABLES: [string, string][] = [
  ['companies', 'One row per company career board (ATS + board token). Source of truth for company names.'],
  ['jobs', 'Every ingested posting. Open/closed flag, posted time, URL, description, generated full-text column.'],
  ['skills', 'Controlled vocabulary of 101 hard and soft skills.'],
  ['skill_aliases', 'Surface forms ("postgres", "psql") mapped to a skill, with a generated regex pattern.'],
  ['job_skills', 'Many-to-many: which skills a job asks for, with a weight.'],
  ['workspaces', 'The user. A random UUID kept in the browser, plus name, school, grad year, proof point.'],
  ['resumes', 'Uploaded resume text, many per workspace.'],
  ['resume_skills', 'Many-to-many: skills found in a resume.'],
  ['searches', 'Each search a user runs, with its filters.'],
  ['search_results', 'The ranked jobs returned for a search, with score and rank.'],
  ['contact_roles', 'Lookup: the five kinds of people worth messaging, their search keywords and why.'],
  ['contacts', 'Real people a user found and saved, linked to a company and a contact role.'],
  ['messages', 'Drafted and sent messages, channel, status, timestamps.'],
  ['saved_jobs', 'The pipeline: one row per (workspace, job) with its stage.'],
  ['stages', 'Lookup: pipeline stages and their order.'],
  ['stage_history', 'Audit log of stage changes, written only by a trigger.'],
]

const FUNCTIONS: [string, string][] = [
  ['create_workspace()', 'INSERT a new workspace, return its UUID'],
  ['update_profile / get_profile', 'UPDATE and read the workspace, with the latest resume and its skills'],
  ['add_resume', 'INSERT resume, then INSERT ... SELECT its skills using extract_skill_ids()'],
  ['run_search', 'INSERT search, rank candidate jobs in one statement, INSERT results, return get_search()'],
  ['get_search / list_searches', 'Results with matched and missing skills, demand summary, search history'],
  ['get_job', 'Job, skills, pipeline stage, contact roles for its level, saved contacts, messages'],
  ['save_contact / delete_contact', 'INSERT and DELETE contacts, scoped to the workspace'],
  ['save_message / set_message_status / delete_message', 'Message CRUD. Triggers stamp times and advance the pipeline'],
  ['set_stage / unsave_job / get_pipeline', 'Pipeline upsert, delete, and board with funnel and history'],
  ['market_pulse', 'Public aggregates for the home page'],
  ['ingest_board (server only)', 'Upsert a company and its jobs, tag skills, close jobs that disappeared'],
]

function H2({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h2 className="mt-14 break-after-avoid border-b border-line pb-2 font-serif text-3xl">
      <span className="mr-3 text-ember">{n}.</span>
      {children}
    </h2>
  )
}

export default function ProductDocument() {
  return (
    <div className="light bg-paper text-ink">
      <style>{`
        @page { size: Letter; margin: 0.6in 0.6in 0.7in; }
        @media print { .no-print { display: none } .page-break { break-before: page } pre { white-space: pre-wrap } }
      `}</style>
      <div className="mx-auto max-w-[8.5in] px-8 py-10 print:px-0 print:py-0">
        {/* cover */}
        <section className="flex min-h-[9.4in] flex-col justify-between rounded-2xl bg-ink p-12 text-cream print:rounded-none">
          <Logo light />
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-ember">Database Product Document</p>
            <h1 className="mt-4 font-serif text-6xl leading-[1.02]">Leadline: fresh jobs, the right people, the right first message.</h1>
            <p className="mt-6 max-w-xl text-lg text-cream/70">
              Design, implementation, course concepts, evaluation and user guide for a PostgreSQL-backed job search product.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-6 text-sm text-cream/80">
            <div>
              <p className="font-semibold text-cream">SDSU CS 514 · Database Theory & Implementation</p>
              <p>Phase 1: Draft Database Product · October 19, 2026</p>
            </div>
            <div>
              <p className="font-semibold text-cream">Team</p>
              <p>{TEAM.map((m) => m.name).join(', ')}</p>
            </div>
          </div>
        </section>

        <div className="prose-doc page-break">
          <H2 n={1}>Executive summary</H2>
          <p>
            Leadline is a web product for early career job seekers. A user types a role or uploads a resume. Leadline returns jobs posted in the last few days, ranked against the
            resume, and for each job maps the five kinds of people worth contacting and drafts a message tailored to that person. A pipeline tracks what was sent and what got a reply.
          </p>
          <p>
            The product is built around a PostgreSQL 17 database hosted on Supabase. At the time of writing it holds <strong>{bench.jobs.toLocaleString()} open US jobs</strong> ingested
            from 445 company career boards. The database is not just storage: ranking, skill extraction, pipeline history, input validation and access control are all implemented in
            SQL as tables, constraints, views, functions, triggers and indexes. The website calls 17 database functions and cannot read any table directly.
          </p>

          <H2 n={2}>Problem and users</H2>
          <p>
            New grad roles receive hundreds of applications within days. Candidates who get interviews usually contact a person at the company, but finding the right person and writing
            a good note for each job takes hours. Our primary users are students and recent graduates; our future paying customers include career centers.
          </p>
          <h3>Functional requirements</h3>
          <ul>
            <li>Search by role, level, posting age and remote, optionally ranked by resume fit.</li>
            <li>Show only fresh, open, US jobs with a link to the employer's own posting.</li>
            <li>For each job, suggest contact roles, open a people search, and let the user save real contacts.</li>
            <li>Draft LinkedIn notes (300 characters max) and emails tailored to the contact role and shared skills.</li>
            <li>Track saved jobs through stages, log stage history, and report reply rate.</li>
          </ul>
          <h3>Non-functional requirements</h3>
          <ul>
            <li>No passwords or emails stored; each user's data visible only to their workspace key.</li>
            <li>Searches return in under two seconds end to end.</li>
            <li>Never invent people or postings.</li>
          </ul>

          <H2 n={3}>System architecture</H2>
          <div className="my-4 grid grid-cols-4 gap-3 text-center text-xs">
            {[
              ['Company career boards', 'Greenhouse, Lever, Ashby public JSON'],
              ['Ingest script', 'Node.js, one transaction per company'],
              ['PostgreSQL (Supabase)', '16 tables, 4 views, 5 triggers, 17 API functions, RLS'],
              ['Website', 'React + Vite, calls functions via Supabase RPC'],
            ].map(([t, b], i) => (
              <div key={t} className="relative rounded-xl border border-line bg-paper p-3">
                <p className="font-semibold text-ink">{t}</p>
                <p className="mt-1 text-muted">{b}</p>
                {i < 3 && <span className="absolute -right-3 top-1/2 -translate-y-1/2 text-ember">→</span>}
              </div>
            ))}
          </div>
          <p>
            An optional server layer (<code>server/</code>, served by Vite locally and by Vercel functions in production) holds the OpenAI key. It powers two features: web search for
            postings outside our boards, where every link is fetched before it is saved, and AI tailoring of a drafted message.
          </p>

          <H2 n={4}>Database design</H2>
          <p>
            The ER diagram below is drawn from the deployed schema. Tables fall into three groups: job market data written by ingestion, user data scoped to a workspace, and lookup
            tables.
          </p>
        </div>
        <div className="my-4 break-inside-avoid">
          <ERDiagram />
        </div>
        <div className="prose-doc">
          <table>
            <thead>
              <tr><th>Table</th><th>Purpose</th></tr>
            </thead>
            <tbody>
              {TABLES.map(([t, p]) => (
                <tr key={t}><td><code>{t}</code></td><td>{p}</td></tr>
              ))}
            </tbody>
          </table>

          <h3>Normalization</h3>
          <p>
            <strong>1NF.</strong> Every column is atomic. Skills are not stored as a list on jobs or resumes; the many-to-many relationships are junction tables <code>job_skills</code>{' '}
            and <code>resume_skills</code> with composite primary keys.
          </p>
          <p>
            <strong>2NF.</strong> In tables with composite keys, non-key columns depend on the whole key: <code>job_skills.weight</code> describes the pair (job, skill), and{' '}
            <code>saved_jobs.stage</code> describes the pair (workspace, job).
          </p>
          <p>
            <strong>3NF.</strong> No transitive dependencies. Company names live only in <code>companies</code>, not repeated on each job. Contact role labels, search keywords and
            explanations live in <code>contact_roles</code>; pipeline stage order lives in <code>stages</code>. Messages reference a contact role by key rather than storing its label.
          </p>
          <p>
            <strong>Deliberate derived columns.</strong> <code>jobs.title_doc</code> (a tsvector) and <code>skill_aliases.pattern</code> are GENERATED ALWAYS columns. They are
            functionally dependent on another column, but PostgreSQL maintains them, so they cannot drift, and they make the GIN index and regex matching possible.
          </p>

          <h3>Keys and referential actions</h3>
          <ul>
            <li>Entities use identity surrogate keys; <code>workspaces</code> uses a random UUID because it doubles as the access secret.</li>
            <li>Natural keys are enforced as UNIQUE: <code>(ats, board_token)</code>, <code>(company_id, external_id)</code>, <code>(search_id, rank)</code>.</li>
            <li>
              Deleting a workspace cascades to all its data. Deleting a resume sets <code>searches.resume_id</code> to NULL so history survives. Deleting a contact sets{' '}
              <code>messages.contact_id</code> to NULL so the sent message is kept.
            </li>
          </ul>
        </div>

        <div className="prose-doc page-break">
          <H2 n={5}>Course concepts applied</H2>
          <p>Each concept below is used by the running product. The SQL is copied from the migrations in the repository.</p>
          {CONCEPTS.map((c) => (
            <div key={c.concept} className="break-inside-avoid">
              <h3>{c.concept}</h3>
              <p>{c.where}</p>
              <pre>
                <code>{c.sql}</code>
              </pre>
            </div>
          ))}
        </div>

        <div className="prose-doc page-break">
          <H2 n={6}>Implementation</H2>
          <h3>Ingestion</h3>
          <p>
            <code>scripts/ingest.mjs</code> reads 536 public board tokens with 16 concurrent workers. It keeps US or US-remote postings published in the last 30 days, strips HTML from
            descriptions, and calls <code>ingest_board()</code> once per company inside a transaction. That function upserts the company and jobs, tags skills for new jobs using{' '}
            <code>extract_skill_ids()</code>, and marks jobs that disappeared from the board as closed. A full run takes about 2.5 minutes. A BEFORE trigger classifies each job's
            level (intern, new grad, senior and so on) from its title.
          </p>
          <h3>Ranking</h3>
          <p>
            <code>run_search()</code> filters open jobs by posting window, level, remote and a full-text match on the title (GIN index), then scores each candidate in a single SQL statement:
          </p>
          <pre>
            <code>{`score = phrase_match × (30 or 15)          title contains the exact role text
      + min(ts_rank_cd × 5, 1) × (20 or 10)   full-text relevance of the title
      + resume_coverage × 50                  weighted share of the job's skills on the resume
      + freshness^1.5 × (50 or 25)            1 at posting time, 0 at the edge of the window
(first weight without a resume, second with one)`}</code>
          </pre>
          <p>Resume coverage comes from a LATERAL join between job_skills and the resume's skills. Ranks are assigned with ROW_NUMBER() and stored in search_results.</p>
          <h3>API functions</h3>
          <table>
            <tbody>
              {FUNCTIONS.map(([f, d]) => (
                <tr key={f}><td><code>{f}</code></td><td>{d}</td></tr>
              ))}
            </tbody>
          </table>
          <h3>Website</h3>
          <p>
            React 19 with Vite and Tailwind CSS. The browser holds only the public Supabase key and the workspace UUID. Resumes are parsed in the browser with pdf.js; only the text is sent
            to the database. Message drafts are generated from templates per contact role and can be refined by OpenAI when a key is configured.
          </p>
        </div>

        <div className="prose-doc page-break">
          <H2 n={7}>Evaluation: indexed vs unindexed queries</H2>
          <p>
            We measured the four queries the product relies on with <code>EXPLAIN ANALYZE</code>, median of {bench.runs} runs each, on {bench.jobs.toLocaleString()} jobs. For the
            "without" runs the script drops the index inside a transaction, measures, and rolls back, so the live database is never modified (<code>scripts/benchmark.mjs</code>).
          </p>
          <table>
            <thead>
              <tr><th>Query</th><th>Index</th><th>With</th><th>Without</th><th>Speedup</th></tr>
            </thead>
            <tbody>
              {bench.rows.map((r) => (
                <tr key={r.index}>
                  <td>{r.case}</td>
                  <td><code>{r.index}</code></td>
                  <td>{r.with_ms} ms</td>
                  <td>{r.without_ms} ms</td>
                  <td><strong>{r.speedup}×</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3>What we learned</h3>
          <ul>
            <li>The partial index on <code>posted_at</code> gives the largest win: the planner reads the newest open jobs straight off the index instead of scanning and sorting every row.</li>
            <li>The <code>job_skills(skill_id)</code> index matters because the primary key is <code>(job_id, skill_id)</code>, which cannot be used to look up by skill alone.</li>
            <li>The GIN index on the title tsvector helps less at 9,000 rows than it will at 100,000, because a sequential scan of a small table is already cheap.</li>
            <li>
              <code>jobs_company_idx</code> shows no gain. The UNIQUE constraint on <code>(company_id, external_id)</code> already creates an index whose leading column is{' '}
              <code>company_id</code>, so our extra index is redundant. We will drop it in Phase 2 to save write cost during ingestion.
            </li>
          </ul>
          <h3>Comparison with existing tools</h3>
          <p>
            LinkedIn Jobs and Indeed aggregate postings but do not tell you who to contact or write the message. Handshake focuses on campus recruiting and in-platform messaging with
            recruiters who joined it. Tools like Simplify autofill applications, which increases volume without improving reply rate. Leadline's angle is the opposite of volume: fewer,
            fresher applications, each paired with a targeted human contact. On the database side, our use of a generated tsvector with a GIN index follows the standard PostgreSQL
            full-text design (inverted index over lexemes), and our skill matching is a small controlled-vocabulary tagger, a simpler cousin of the entity extraction used by commercial
            resume parsers.
          </p>
        </div>

        <div className="prose-doc page-break">
          <H2 n={8}>Screenshots</H2>
          {[
            ['home.png', 'Home page with live counts from market_pulse() and companies from v_company_hiring.'],
            ['finder.png', 'Search results from run_search(): score, freshness, level and skill chips. Sidebar shows demand aggregated across results.'],
            ['people.png', 'Job panel from get_job(): skills, apply link, pipeline stage, and the contact roles that fit this job level.'],
            ['composer.png', 'Message composer with live character limit. "I sent it" calls save_message(), whose trigger moves the job to Messaged.'],
          ].map(([f, c]) => (
            <figure key={f} className="my-6 break-inside-avoid">
              <img src={shot(f)} alt={c} className="w-full rounded-xl border border-line" />
              <figcaption className="mt-2 text-sm text-muted">{c}</figcaption>
            </figure>
          ))}
        </div>

        <div className="prose-doc page-break">
          <H2 n={9}>User guide</H2>
          <ol>
            <li><strong>Search.</strong> Type a role on the home page, or click "Or drop in your resume" and choose a PDF.</li>
            <li><strong>Filter.</strong> Choose a level, a posting window and Remote only. Toggle resume matching on or off.</li>
            <li><strong>Open a job.</strong> Review the skills and click Apply to go to the employer's posting.</li>
            <li><strong>Pick a person.</strong> Choose a contact role, click Find on LinkedIn or Search Google, and save who you find.</li>
            <li><strong>Message.</strong> Choose LinkedIn or Email and Warm or Direct, edit the draft, copy it, send it yourself, then click "I sent it".</li>
            <li><strong>Track.</strong> On Pipeline, move jobs through stages and mark replies. Your reply rate updates automatically.</li>
          </ol>
          <h3>Running locally</h3>
          <pre>
            <code>{`npm install
supabase link --project-ref <ref> && supabase db push
npm run ingest
npm run dev`}</code>
          </pre>

          <H2 n={10}>AI usage and our modifications</H2>
          <p>
            We used Cursor with Claude to scaffold code and draft documentation, and an image model for the four homepage photographs. We reviewed and tested all generated code. Our
            main changes: designing the schema and constraints ourselves, retuning the ranking after every fresh job scored 100, removing noisy skill aliases, verifying ATS date fields
            against live APIs, and correcting statements in AI-drafted documentation that did not match the code or the measurements. In the product, AI is optional and constrained: web results are
            fetched and checked before saving, and generated messages may only use facts the user provided.
          </p>

          <H2 n={11}>Limitations and next steps</H2>
          <ul>
            <li>Coverage is limited to companies on Greenhouse, Lever and Ashby; the AI web search partially fills the gap.</li>
            <li>The workspace key is a bearer secret; Phase 2 adds optional email sign-in through Supabase Auth.</li>
            <li>Drop the redundant company index, add job alert emails, and measure reply rate by message type.</li>
          </ul>

          <H2 n={12}>References</H2>
          <ul>
            <li>PostgreSQL 17 Documentation: Full Text Search, GIN Indexes, Triggers, Row Security Policies.</li>
            <li>Supabase Documentation: Database Functions and RPC, Row Level Security.</li>
            <li>Greenhouse Job Board API, Lever Postings API, Ashby Job Posting API (public endpoints).</li>
            <li>Silberschatz, Korth, Sudarshan. Database System Concepts, 7th ed. Chapters on normalization and indexing.</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
