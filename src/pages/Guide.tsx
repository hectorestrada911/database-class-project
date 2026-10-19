import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui'

const STEPS = [
  {
    t: 'Tell Leadline what you want',
    b: 'On the home page or the Find jobs page, type a role such as "software engineer" or "data analyst". Or click "Or drop in your resume" and choose a PDF. Your resume is read in the browser, its text is stored in your workspace, and PostgreSQL extracts your skills.',
  },
  {
    t: 'Narrow the results',
    b: 'Pick a level (Internship, New grad, Mid, Senior), a posting window from 24 hours to 30 days, and Remote only if you want it. Every change reruns the search. Scores combine title match, how fresh the posting is, and, if you uploaded a resume, how many of the job\'s skills you already have.',
  },
  {
    t: 'Open a job',
    b: 'Click any card. The panel shows the skills the job asks for (green ones are on your resume), an Apply button that goes to the company\'s own posting, and a stage selector to add it to your pipeline.',
  },
  {
    t: 'Choose who to reach',
    b: 'Under "Who to reach", pick a Technical or University Recruiter, the Hiring Manager, a Peer on the Team, or Alumni. "Find on LinkedIn" and "Search Google" open a search already filled in for that company. When you find the right person, click "Add who you found" and save their name and LinkedIn URL or email.',
  },
  {
    t: 'Send a tailored message',
    b: 'The draft updates for the person, the job, your shared skills, and your profile. Switch between LinkedIn (300 characters max) and Email, and Warm or Direct. Edit freely. If an OpenAI key is configured, "Tailor it with AI" rewrites it from the job description. Click "Copy & open LinkedIn" or "Open in mail", send it yourself, then click "I sent it".',
  },
  {
    t: 'Track replies in your pipeline',
    b: 'Sending a message moves the job to Messaged automatically (a database trigger does this). On the Pipeline page change stages as you apply and interview, mark messages as replied, and watch your reply rate.',
  },
]

export default function Guide() {
  return (
    <div className="mx-auto max-w-4xl px-5">
      <PageHeader eyebrow="Overview & Instructions" title="How to use Leadline in five minutes.">
        No account needed. A private workspace key is created in your browser the first time you search.
      </PageHeader>

      <section className="prose-doc">
        <h2>Overview</h2>
        <p>
          Leadline is a web application backed by a PostgreSQL database hosted on Supabase. A background ingest job reads public Greenhouse, Lever and Ashby career boards for 536 companies
          and stores every US job posted in the last 30 days. The website is a React single page app that talks to the database only through 17 SQL functions, so ranking, skill matching,
          pipeline history and access checks all run inside PostgreSQL. An optional OpenAI step finds more postings on the web and tailors messages.
        </p>

        <h2>Using the product</h2>
      </section>
      <ol className="mt-6 space-y-4">
        {STEPS.map((s, i) => (
          <li key={s.t} className="grid grid-cols-[3rem_1fr] gap-4 rounded-3xl border border-line bg-paper p-6">
            <span className="font-serif text-4xl text-ember">{i + 1}</span>
            <div>
              <p className="text-lg font-semibold">{s.t}</p>
              <p className="mt-1.5 leading-relaxed text-ink-soft">{s.b}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="prose-doc mt-6">
        <h2>Running it yourself</h2>
        <p>You need Node.js 20 or newer. A free Supabase project works as the database.</p>
        <pre>
          <code>{`git clone https://github.com/hectorestrada911/database-class-project.git
cd database-class-project
npm install

# .env.local  (browser, public)
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable key>

# .env  (server only, never committed)
DATABASE_URL=postgresql://postgres.<project>:<password>@<pooler-host>:5432/postgres
OPENAI_API_KEY=sk-...        # optional, turns on AI search and AI tailoring

supabase link --project-ref <project>
supabase db push              # creates tables, views, functions, triggers, indexes
npm run ingest                # loads fresh jobs (about 2 minutes)
npm run dev                   # http://localhost:5173`}</code>
        </pre>
        <h3>Useful commands</h3>
        <table>
          <tbody>
            <tr><td><code>npm run dev</code></td><td>Website plus the local /api server (AI features)</td></tr>
            <tr><td><code>npm run ingest</code></td><td>Refresh jobs from all company boards</td></tr>
            <tr><td><code>npm run benchmark</code></td><td>Indexed vs unindexed query timings, written to docs/benchmark.json</td></tr>
            <tr><td><code>npm run build</code></td><td>Production build in dist/</td></tr>
          </tbody>
        </table>
        <p>
          More detail is in the <Link to="/docs">Source, Executable & Docs</Link> page and the technical product document.
        </p>
      </section>
    </div>
  )
}
