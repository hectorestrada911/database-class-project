# Leadline

Fresh jobs, the right people, the right first message. SDSU CS 514 Final Database Product, Phase 1 draft.

Type a role or upload a resume. Leadline returns US jobs posted in the last few days, ranked against your resume, shows who to contact at each company (recruiter, hiring manager, a peer, alumni), and drafts a LinkedIn note or email for that person. A pipeline tracks what you sent and who replied.

## Stack

- **PostgreSQL 17 on Supabase.** 16 normalized tables, 4 views, 5 triggers, 17 API functions, row level security. All ranking and skill matching runs in SQL.
- **React + Vite + Tailwind** website. The browser calls database functions through Supabase RPC and cannot read tables directly.
- **Ingest script** that pulls public Greenhouse, Lever, and Ashby boards (536 companies), one transaction per company. Runs every 6 hours from GitHub Actions.
- **Optional OpenAI** (`server/`): web search for more postings (every link is checked before saving) and AI message tailoring. Served by Vite in dev and Vercel functions in production.

## Run it

```bash
npm install
# .env.local (public):  VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
# .env (secret):        DATABASE_URL, OPENAI_API_KEY (optional), OPENAI_MODEL (optional)
supabase link --project-ref <ref>
supabase db push      # schema, reference data, functions, triggers, indexes
npm run ingest        # load fresh jobs, about 2.5 minutes
npm run dev           # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Website and local `/api` (AI features) |
| `npm run ingest` | Refresh jobs from all boards |
| `npm run benchmark` | Indexed vs unindexed timings to `docs/benchmark.json` |
| `npm run pdf` | Render the product document to `public/Leadline-Product-Document.pdf` |

## Layout

```
supabase/migrations/   schema, reference data, functions and triggers, ranking
scripts/               ingest, benchmark, seed generator, PDF renderer
server/                OpenAI web search and message tailoring (server only)
api/                   Vercel function entry
src/                   website (pages, components, lib)
```

## Project pages

The site includes the Phase 1 pages: About, Overview & Instructions, Blog, and Source, Executable & Docs, plus the technical Database Product Document (`/#/document`, PDF in `public/`).
