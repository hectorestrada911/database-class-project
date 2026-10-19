import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Eyebrow, PageHeader, btn } from '../components/ui'
import { TEAM } from '../content/team'

const img = (f: string) => `${import.meta.env.BASE_URL}img/${f}`

export default function About() {
  return (
    <div className="mx-auto max-w-6xl px-5">
      <PageHeader eyebrow="About Leadline" title={<>We help early career people <em className="text-ember">get a reply.</em></>}>
        Leadline is a hypothetical startup built for SDSU CS 514. It turns a role or a resume into freshly posted jobs, the right people to contact, and a message written for each of them.
      </PageHeader>

      <div className="grain relative overflow-hidden rounded-[2.5rem]">
        <img src={img('coffee-chat.jpg')} alt="Two people talking over coffee" className="aspect-[21/9] w-full object-cover" />
      </div>

      <section className="mt-20 grid gap-12 md:grid-cols-3">
        <div>
          <Eyebrow>Mission</Eyebrow>
          <p className="mt-3 font-serif text-3xl leading-snug">Replace the application black hole with real conversations.</p>
        </div>
        <div className="md:col-span-2 space-y-5 text-lg leading-relaxed text-ink-soft">
          <p>
            <span className="font-semibold text-ink">The problem.</span> A new grad posting gets hundreds of applications in its first two days. Most candidates find it a week later on an
            aggregator, apply cold, and never hear back. The people who do get interviews usually skipped the pile: they messaged a recruiter, an engineer on the team, or an alum. Doing
            that for every job takes hours of searching and writing.
          </p>
          <p>
            <span className="font-semibold text-ink">Our value.</span> Leadline does the slow parts. It reads company career boards directly every few hours so you see jobs while they are
            fresh. It ranks them against your resume. For each job it maps the five kinds of people worth contacting, opens the right search, and drafts a message that fits that person and the
            LinkedIn 300 character limit. A pipeline tracks what you sent and who replied.
          </p>
          <p>
            <span className="font-semibold text-ink">Who it is for.</span> Students and early career job seekers first, then career centers that want their graduates placed faster.
          </p>
        </div>
      </section>

      <section className="mt-24">
        <Eyebrow>Team</Eyebrow>
        <h2 className="mt-3 font-serif text-5xl">The people behind it</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {TEAM.map((m) => (
            <div key={m.name} className={`rounded-3xl border p-6 ${m.placeholder ? 'border-dashed border-line' : 'border-line bg-paper'}`}>
              <div className="grid h-14 w-14 place-items-center rounded-full bg-ink font-serif text-2xl text-cream">
                {m.name
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <p className="mt-5 text-lg font-semibold">{m.name}</p>
              <p className="text-sm font-medium text-ember">{m.role}</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">{m.focus}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-24 grid gap-10 rounded-[2.5rem] bg-ink p-10 text-cream md:grid-cols-2 md:p-14">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ember">Future startup path</p>
          <h2 className="mt-3 font-serif text-5xl leading-tight">From class project to company.</h2>
        </div>
        <ol className="space-y-5 text-cream/80">
          {[
            ['Now', 'Working product on PostgreSQL with 9,000+ live US jobs from 445 company boards.'],
            ['Next 3 months', 'Pilot with SDSU students. Measure reply rate per message type and tune the drafts.'],
            ['6 months', 'Pro plan at $12 a month: job alerts, follow-up reminders, AI tailored drafts.'],
            ['12 months', 'Campus plan sold to career centers with alumni networks and placement reporting.'],
          ].map(([when, what]) => (
            <li key={when} className="grid grid-cols-[7rem_1fr] gap-4">
              <span className="font-semibold text-cream">{when}</span>
              <span>{what}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-16 text-center">
        <Link to="/find" className={btn.ember}>
          Try Leadline <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  )
}
