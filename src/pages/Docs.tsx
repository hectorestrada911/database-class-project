import { Link } from 'react-router-dom'
import { Database, ExternalLink, FileText, FolderGit2, Play } from 'lucide-react'
import ERDiagram from '../components/ERDiagram'
import { PageHeader } from '../components/ui'
import { CONCEPTS } from '../content/concepts'

const REPO = 'https://github.com/hectorestrada911/database-class-project'
const PDF = `${import.meta.env.BASE_URL}Leadline-Product-Document.pdf`

export default function Docs() {
  const cards = [
    { icon: FolderGit2, t: 'Source code', b: 'GitHub repository with the schema, functions, ingest script and website.', href: REPO, cta: 'Open GitHub' },
    { icon: Play, t: 'Executable', b: 'The running product. Search, open a job, write a message, track it.', to: '/find', cta: 'Launch Leadline' },
    { icon: FileText, t: 'Database Product Document', b: 'Technical PDF: design, implementation, course concepts, screenshots, evaluation and user guide.', href: PDF, cta: 'Open the PDF' },
    { icon: Database, t: 'Read it in the browser', b: 'The same document as a web page, easier to read on a phone.', to: '/document', cta: 'Open web version' },
  ]
  return (
    <div className="mx-auto max-w-5xl px-5">
      <PageHeader eyebrow="Source, Executable & Docs" title="Everything a grader needs, in one place." />

      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map(({ icon: Icon, t, b, href, to, cta }) => {
          const inner = (
            <>
              <Icon className="h-6 w-6 text-ember" />
              <p className="mt-4 text-lg font-semibold">{t}</p>
              <p className="mt-1 text-sm text-ink-soft">{b}</p>
              <p className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-ink group-hover:text-ember">
                {cta} <ExternalLink className="h-3.5 w-3.5" />
              </p>
            </>
          )
          const cls = 'group rounded-3xl border border-line bg-paper p-6 transition hover:-translate-y-0.5 hover:shadow-lift'
          return to ? (
            <Link key={t} to={to} className={cls}>{inner}</Link>
          ) : (
            <a key={t} href={href} target="_blank" rel="noreferrer" className={cls}>{inner}</a>
          )
        })}
      </div>

      <section className="prose-doc mt-16">
        <h2>Original code beyond AI assistance</h2>
        <p>
          We used AI coding assistants (Cursor with Claude) to scaffold the project and speed up writing React components. The design decisions and the parts that make this a
          database product are ours, and we rewrote or tuned most of what the assistant produced. Specifically:
        </p>
        <ul>
          <li>
            <strong>The schema</strong> (<code>supabase/migrations/…_schema.sql</code>): the 16-table design, which data became lookup tables, composite keys, every CHECK constraint
            and the foreign key delete rules were decided by the team. Skills are a junction table instead of a <code>text[]</code> column on jobs, so they stay in first normal form
            and skill demand can be counted with an index.
          </li>
          <li>
            <strong>Ranking inside SQL</strong> (<code>run_search</code>): the scoring formula (title phrase, full-text rank, resume skill coverage, freshness decay) was designed and
            then retuned after we saw every fresh job scoring 100. The fix is its own migration so the change is visible in history.
          </li>
          <li>
            <strong>Skill extraction in PostgreSQL</strong>: skill aliases carry a generated regex column, so the database tags resumes and jobs itself. The vocabulary of 101 skills and 267
            aliases comes from Hector's earlier job search tooling, with noisy aliases such as "go", "rest" and "scale" removed by hand.
          </li>
          <li>
            <strong>Ingestion</strong> (<code>scripts/ingest.mjs</code>): US location filtering, Greenhouse/Lever/Ashby date handling (we verified that Greenhouse
            <code>first_published</code> is the real post date), and one transaction per company.
          </li>
          <li>
            <strong>Evaluation</strong> (<code>scripts/benchmark.mjs</code>): the drop-measure-rollback method and the finding that one of our indexes is redundant.
          </li>
        </ul>

        <h2>AI usage disclosure</h2>
        <table>
          <thead>
            <tr><th>Where</th><th>What AI did</th><th>How we changed it</th></tr>
          </thead>
          <tbody>
            <tr><td>Code scaffolding</td><td>Generated first drafts of React pages and SQL functions</td><td>Reviewed every line, fixed bugs found in testing, rewrote scoring and constraints</td></tr>
            <tr><td>Homepage images</td><td>Generated the four photographs with an image model</td><td>Picked a consistent warm palette and cropped them for each section</td></tr>
            <tr><td>In the product</td><td>Optional OpenAI calls find extra postings and polish a message</td><td>Every AI link is fetched and checked before it is stored. AI output is limited to facts the user gave and checked for the 300 character limit</td></tr>
            <tr><td>Writing</td><td>Helped draft documentation</td><td>Edited for accuracy against the real code and real measurements</td></tr>
          </tbody>
        </table>

        <h2>Database design at a glance</h2>
      </section>
      <div className="mt-4">
        <ERDiagram />
      </div>

      <section className="prose-doc mt-10">
        <h2>Course concepts, with the real SQL</h2>
      </section>
      <div className="mt-4 space-y-4">
        {CONCEPTS.map((c) => (
          <details key={c.concept} className="group rounded-2xl border border-line bg-paper p-5 open:shadow-card">
            <summary className="cursor-pointer list-none">
              <span className="font-semibold">{c.concept}</span>
              <span className="mt-1 block text-sm text-ink-soft">{c.where}</span>
            </summary>
            <pre className="mt-4 overflow-x-auto rounded-xl bg-ink p-4 text-xs leading-relaxed text-cream">
              <code>{c.sql}</code>
            </pre>
          </details>
        ))}
      </div>
    </div>
  )
}
