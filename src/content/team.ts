// Edit this file to update the team on the About and Blog pages.
// Teammates marked placeholder: true still need their name, role and blog paragraph.

export interface Member { name: string; role: string; focus: string; blog: string; placeholder?: boolean }

export const TEAM: Member[] = [
  {
    name: 'Hector Estrada',
    role: 'Founder & Database Lead',
    focus: 'Schema design, PostgreSQL functions and triggers, ingestion pipeline, product',
    blog:
      "I spent last year applying to software jobs the way everyone does: refresh LinkedIn, apply to whatever was new, hear nothing. I built automation for myself that could submit hundreds of applications, and what I learned is that volume is not the problem. The applications that turned into interviews almost all had one thing in common: a short note to a real person at the company. Leadline is the product version of that lesson. What makes it unique is where the work happens. The ranking, the skill extraction, the pipeline history and every security check live inside PostgreSQL as views, functions and triggers, so the database is the product, not a place we park data. The browser only ever calls functions, it cannot read a single table directly. I am proud that it shows real jobs posted today, not a demo dataset, and that it never pretends to know people it does not.",
  },
  {
    name: 'Teammate 2',
    role: 'Frontend & UX',
    focus: 'Search flow, job panel, message composer, visual design',
    blog: 'Paragraph coming from teammate 2: what they built, what they learned, and why Leadline is different from other job tools.',
    placeholder: true,
  },
  {
    name: 'Teammate 3',
    role: 'Data & Evaluation',
    focus: 'Index benchmarks, query plans, data quality checks',
    blog: 'Paragraph coming from teammate 3: what they built, what they learned, and why Leadline is different from other job tools.',
    placeholder: true,
  },
  {
    name: 'Teammate 4',
    role: 'Product & Go to Market',
    focus: 'Pricing, user research, documentation and presentation',
    blog: 'Paragraph coming from teammate 4: what they built, what they learned, and why Leadline is different from other job tools.',
    placeholder: true,
  },
]
