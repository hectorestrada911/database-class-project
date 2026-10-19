// Course concept -> where Leadline uses it, with the real SQL. Shared by the
// Docs page and the product document so the two never disagree.

export interface Concept { concept: string; where: string; sql: string }

export const CONCEPTS: Concept[] = [
  {
    concept: 'ER model & relational design',
    where: '16 tables in three groups: job market data, per-user data, and lookups. See the ER diagram.',
    sql: `create table jobs (
  job_id      bigint generated always as identity primary key,
  company_id  bigint not null references companies on delete cascade,
  external_id text   not null,
  ...
  unique (company_id, external_id)
);`,
  },
  {
    concept: 'Primary & foreign keys',
    where: 'Surrogate identity keys on entities, composite keys on junction tables, FK actions chosen per relationship.',
    sql: `create table search_results (
  search_id bigint not null references searches on delete cascade,
  job_id    bigint not null references jobs on delete cascade,
  rank      smallint not null check (rank > 0),
  primary key (search_id, job_id),
  unique (search_id, rank)
);
-- a deleted resume should not erase search history:
resume_id bigint references resumes on delete set null`,
  },
  {
    concept: 'Normalization (3NF)',
    where: 'Skills, their aliases, contact roles and pipeline stages are lookup tables, so each label is stored once. Many-to-many links (job_skills, resume_skills) are junction tables.',
    sql: `create table skills        (skill_id smallint primary key, name text unique, category text);
create table skill_aliases (alias text primary key, skill_id smallint references skills);
create table job_skills    (job_id bigint references jobs, skill_id smallint references skills,
                            weight numeric(3,1), primary key (job_id, skill_id));`,
  },
  {
    concept: 'Constraints (CHECK, UNIQUE, NOT NULL)',
    where: 'The database rejects bad data even if the app has a bug: LinkedIn notes over 300 characters, emails without a subject, contacts with no way to reach them.',
    sql: `check (channel = 'email' or char_length(body) <= 300),
check (channel = 'linkedin' or subject is not null),
check (linkedin_url is not null or email is not null),
check (email ~* '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$')`,
  },
  {
    concept: 'SELECT, joins & subqueries',
    where: 'get_search() joins search_results, the v_open_jobs view, job_skills, skills and resume_skills, with correlated subqueries for matched and missing skills.',
    sql: `select sr.rank, sr.score, v.*,
  (select array_agg(s.name order by js.weight desc)
     from job_skills js
     join skills s using (skill_id)
     join resume_skills rs on rs.skill_id = js.skill_id and rs.resume_id = v_resume
    where js.job_id = v.job_id) as matched
from search_results sr
join v_open_jobs v using (job_id)
where sr.search_id = p_search_id;`,
  },
  {
    concept: 'Aggregates, GROUP BY, HAVING',
    where: 'Market pulse on the home page, the hiring-this-week view, and the reply-rate funnel.',
    sql: `create view v_company_hiring as
select c.company_id, c.name as company,
       count(*) as open_roles,
       count(*) filter (where j.posted_at > now() - interval '7 days') as posted_this_week
from companies c join jobs j using (company_id)
where j.is_open
group by c.company_id, c.name
having count(*) filter (where j.posted_at > now() - interval '7 days') > 0;`,
  },
  {
    concept: 'INSERT, UPDATE, DELETE',
    where: 'Every user action is one of these: upload resume, save contact, change stage, delete a message. Ingest uses INSERT ... ON CONFLICT DO UPDATE (upsert).',
    sql: `insert into jobs (company_id, external_id, title, ...)
select v_company, external_id, title, ... from incoming
on conflict (company_id, external_id) do update
  set title = excluded.title, last_seen_at = now(), is_open = true;

update jobs set is_open = false
where company_id = v_company and external_id not in (...);

delete from contacts where contact_id = p_contact_id and workspace_id = p_ws;`,
  },
  {
    concept: 'Views',
    where: 'v_open_jobs (fresh open jobs with company and age), v_company_hiring, v_pipeline, v_message_funnel.',
    sql: `create view v_message_funnel as
select workspace_id,
       count(*) as drafted,
       count(*) filter (where status in ('sent','replied')) as sent,
       round(100.0 * count(*) filter (where status = 'replied')
             / nullif(count(*) filter (where status in ('sent','replied')), 0), 1) as reply_rate
from messages group by workspace_id;`,
  },
  {
    concept: 'Stored procedures (functions)',
    where: '17 public PL/pgSQL functions are the entire API: run_search, get_job, save_message, set_stage, market_pulse and more. ingest_board is private to the server.',
    sql: `create function set_stage(p_ws uuid, p_job_id bigint, p_stage text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform touch_workspace(p_ws);
  insert into saved_jobs (workspace_id, job_id, stage) values (p_ws, p_job_id, p_stage)
  on conflict (workspace_id, job_id) do update set stage = excluded.stage;
end $$;`,
  },
  {
    concept: 'Triggers',
    where: 'Five triggers: classify job level from the title, stamp updated_at, write stage_history, stamp sent_at/replied_at, and move a job to "messaged" when a message is sent.',
    sql: `create function trg_message_advances_job() returns trigger language plpgsql as $$
begin
  if new.status <> 'draft' and (tg_op = 'INSERT' or old.status = 'draft') then
    insert into saved_jobs (workspace_id, job_id, stage)
    values (new.workspace_id, new.job_id, 'messaged')
    on conflict (workspace_id, job_id) do update
      set stage = 'messaged' where saved_jobs.stage = 'saved';
  end if;
  return new;
end $$;`,
  },
  {
    concept: 'Transactions',
    where: 'Each company import runs in one transaction (all of its jobs and skills land, or none do). Each RPC call is atomic: run_search inserts the search and all ranked results together.',
    sql: `// scripts/ingest.mjs
await sql.begin((tx) =>
  tx\`select ingest_board(\${ats}, \${token}, \${name}, \${tx.json(jobs)})\`)

-- benchmark: drop an index, measure, roll back. Live DB never changes.
begin; drop index jobs_open_posted_idx; explain analyze ...; rollback;`,
  },
  {
    concept: 'Indexes',
    where: 'B-tree partial index for freshness, GIN index on a generated tsvector for title search, B-tree on foreign keys used in joins. Measured in the evaluation section.',
    sql: `create index jobs_open_posted_idx on jobs (posted_at desc) where is_open;
create index jobs_title_doc_idx   on jobs using gin (title_doc);
create index job_skills_skill_idx on job_skills (skill_id);`,
  },
  {
    concept: 'Security',
    where: 'Row level security on every table and no table grants to the public key. The browser can only call SECURITY DEFINER functions, and each one checks the workspace first.',
    sql: `alter table jobs enable row level security;
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function run_search(uuid, text, bigint, text, boolean, int, int) to anon;`,
  },
]
