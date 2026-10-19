-- Leadline schema. Third normal form: every non-key column depends on the key,
-- the whole key, and nothing but the key. Lookups (skills, contact roles,
-- stages) live in their own tables so a label is stored exactly once.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- reference

create table companies (
  company_id   bigint generated always as identity primary key,
  name         text not null,
  ats          text not null check (ats in ('greenhouse', 'lever', 'ashby')),
  board_token  text not null,
  created_at   timestamptz not null default now(),
  unique (ats, board_token)
);

create table skills (
  skill_id  smallint generated always as identity primary key,
  name      text not null unique,
  category  text not null check (category in ('hard', 'soft'))
);

-- One row per surface form ("postgres", "psql" -> postgresql). The match
-- pattern is derived, so it is a generated column instead of data to keep in sync.
create table skill_aliases (
  alias     text primary key,
  skill_id  smallint not null references skills on delete cascade,
  pattern   text generated always as (
    '(^|[^a-z0-9+#.])'
    || regexp_replace(alias, '([.^$*+?()\[\]{}|\\])', '\\\1', 'g')
    || '([^a-z0-9+#]|$)'
  ) stored
);
create index skill_aliases_skill_idx on skill_aliases (skill_id);

create table contact_roles (
  contact_role_id  smallint primary key,
  label            text not null unique,
  search_keywords  text not null,
  why              text not null,
  best_for_level   text[] not null default '{}'
);

create table stages (
  stage       text primary key,
  sort_order  smallint not null unique
);

-- --------------------------------------------------------------------- jobs

create table jobs (
  job_id         bigint generated always as identity primary key,
  company_id     bigint not null references companies on delete cascade,
  external_id    text not null,
  title          text not null,
  location       text not null default '',
  is_remote      boolean not null default false,
  level          text not null default 'unknown'
                   check (level in ('intern', 'new_grad', 'junior', 'mid', 'senior', 'staff', 'unknown')),
  url            text not null check (url ~ '^https://'),
  description    text not null default '',
  posted_at      timestamptz not null,
  first_seen_at  timestamptz not null default now(),
  last_seen_at   timestamptz not null default now(),
  is_open        boolean not null default true,
  title_doc      tsvector generated always as (to_tsvector('english', title)) stored,
  unique (company_id, external_id)
);

create table job_skills (
  job_id    bigint   not null references jobs on delete cascade,
  skill_id  smallint not null references skills on delete cascade,
  weight    numeric(3, 1) not null default 1 check (weight > 0),
  primary key (job_id, skill_id)
);

-- --------------------------------------------------------------- user data

-- A workspace is the account. Its uuid is the bearer secret kept in the
-- browser, so no email or password is ever stored.
create table workspaces (
  workspace_id    uuid primary key default gen_random_uuid(),
  display_name    text check (char_length(display_name) <= 80),
  school          text check (char_length(school) <= 120),
  grad_year       smallint check (grad_year between 1980 and 2040),
  proof_point     text check (char_length(proof_point) <= 240),
  created_at      timestamptz not null default now(),
  last_active_at  timestamptz not null default now()
);

create table resumes (
  resume_id     bigint generated always as identity primary key,
  workspace_id  uuid not null references workspaces on delete cascade,
  file_name     text not null,
  body          text not null check (char_length(body) between 40 and 60000),
  uploaded_at   timestamptz not null default now()
);

create table resume_skills (
  resume_id  bigint   not null references resumes on delete cascade,
  skill_id   smallint not null references skills on delete cascade,
  primary key (resume_id, skill_id)
);

create table searches (
  search_id     bigint generated always as identity primary key,
  workspace_id  uuid not null references workspaces on delete cascade,
  resume_id     bigint references resumes on delete set null,
  role_query    text not null check (char_length(trim(role_query)) between 2 and 80),
  level_filter  text not null default 'any',
  remote_only   boolean not null default false,
  max_age_days  smallint not null default 14 check (max_age_days between 1 and 30),
  created_at    timestamptz not null default now()
);

create table search_results (
  search_id  bigint not null references searches on delete cascade,
  job_id     bigint not null references jobs on delete cascade,
  rank       smallint not null check (rank > 0),
  score      numeric(5, 1) not null,
  primary key (search_id, job_id),
  unique (search_id, rank)
);

create table contacts (
  contact_id       bigint generated always as identity primary key,
  workspace_id     uuid not null references workspaces on delete cascade,
  company_id       bigint not null references companies on delete cascade,
  contact_role_id  smallint not null references contact_roles,
  full_name        text not null check (char_length(trim(full_name)) between 2 and 120),
  linkedin_url     text check (linkedin_url ~ '^https://([a-z]+\.)?linkedin\.com/'),
  email            text check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at       timestamptz not null default now(),
  check (linkedin_url is not null or email is not null)
);

create table messages (
  message_id       bigint generated always as identity primary key,
  workspace_id     uuid not null references workspaces on delete cascade,
  job_id           bigint not null references jobs on delete cascade,
  contact_role_id  smallint not null references contact_roles,
  contact_id       bigint references contacts on delete set null,
  channel          text not null check (channel in ('linkedin', 'email')),
  subject          text,
  body             text not null check (char_length(body) between 20 and 3000),
  status           text not null default 'draft' check (status in ('draft', 'sent', 'replied')),
  created_at       timestamptz not null default now(),
  sent_at          timestamptz,
  replied_at       timestamptz,
  check (channel = 'email' or char_length(body) <= 300),
  check (channel = 'linkedin' or subject is not null)
);

create table saved_jobs (
  workspace_id  uuid   not null references workspaces on delete cascade,
  job_id        bigint not null references jobs on delete cascade,
  stage         text   not null default 'saved' references stages,
  note          text check (char_length(note) <= 500),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (workspace_id, job_id)
);

-- Written only by trigger. Gives the pipeline a history without the app
-- having to remember to log anything.
create table stage_history (
  history_id    bigint generated always as identity primary key,
  workspace_id  uuid   not null,
  job_id        bigint not null,
  from_stage    text references stages,
  to_stage      text not null references stages,
  changed_at    timestamptz not null default now(),
  foreign key (workspace_id, job_id) references saved_jobs on delete cascade
);

-- ------------------------------------------------------------------ indexes
-- Chosen from the queries in functions.sql; see docs for EXPLAIN ANALYZE.

create index jobs_open_posted_idx on jobs (posted_at desc) where is_open;
create index jobs_title_doc_idx   on jobs using gin (title_doc);
create index jobs_company_idx     on jobs (company_id);
create index job_skills_skill_idx on job_skills (skill_id);
create index resumes_ws_idx       on resumes (workspace_id, uploaded_at desc);
create index searches_ws_idx      on searches (workspace_id, created_at desc);
create index contacts_ws_co_idx   on contacts (workspace_id, company_id);
create index messages_ws_idx      on messages (workspace_id, created_at desc);
create index saved_jobs_stage_idx on saved_jobs (workspace_id, stage);

-- -------------------------------------------------------------------- views

create view v_open_jobs as
select j.job_id, j.title, j.location, j.is_remote, j.level, j.url, j.posted_at,
       c.company_id, c.name as company, c.ats,
       round(extract(epoch from now() - j.posted_at) / 3600)::int as hours_ago
from jobs j
join companies c using (company_id)
where j.is_open and j.posted_at > now() - interval '30 days';

create view v_company_hiring as
select c.company_id, c.name as company,
       count(*)                                                      as open_roles,
       count(*) filter (where j.posted_at > now() - interval '7 days') as posted_this_week,
       max(j.posted_at)                                              as latest_post
from companies c
join jobs j using (company_id)
where j.is_open
group by c.company_id, c.name
having count(*) filter (where j.posted_at > now() - interval '7 days') > 0;

create view v_pipeline as
select s.workspace_id, st.stage, st.sort_order, count(s.job_id) as jobs
from stages st
left join saved_jobs s on s.stage = st.stage
group by s.workspace_id, st.stage, st.sort_order;

create view v_message_funnel as
select workspace_id,
       count(*)                                        as drafted,
       count(*) filter (where status in ('sent', 'replied')) as sent,
       count(*) filter (where status = 'replied')      as replied,
       round(100.0 * count(*) filter (where status = 'replied')
             / nullif(count(*) filter (where status in ('sent', 'replied')), 0), 1) as reply_rate
from messages
group by workspace_id;

-- -------------------------------------------------------------- lockdown
-- Browsers hold only the anon key. They get no table access at all; every
-- read and write goes through the security definer functions.

alter table companies      enable row level security;
alter table skills         enable row level security;
alter table skill_aliases  enable row level security;
alter table contact_roles  enable row level security;
alter table stages         enable row level security;
alter table jobs           enable row level security;
alter table job_skills     enable row level security;
alter table workspaces     enable row level security;
alter table resumes        enable row level security;
alter table resume_skills  enable row level security;
alter table searches       enable row level security;
alter table search_results enable row level security;
alter table contacts       enable row level security;
alter table messages       enable row level security;
alter table saved_jobs     enable row level security;
alter table stage_history  enable row level security;

revoke all on all tables in schema public from anon, authenticated;
