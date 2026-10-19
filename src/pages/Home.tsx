import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import StartSearch from '../components/StartSearch'
import { api, ago, type Pulse } from '../lib/api'
import { roleAndTeam } from '../lib/messages'

type Latest = Awaited<ReturnType<typeof api.latest>>

const EXAMPLE = `Hi Jordan, I saw Figma just posted the Software Engineer role. I'm an SDSU '26 grad who works in TypeScript and React. I built a scheduling app that 2,000 students use every week. Would you be open to a quick chat?`

export default function Home() {
  const [pulse, setPulse] = useState<Pulse | null>(null)
  const [latest, setLatest] = useState<Latest>([])

  useEffect(() => {
    api.pulse().then(setPulse).catch(() => {})
    api.latest(10).then(setLatest).catch(() => {})
  }, [])

  return (
    <div className="mx-auto max-w-2xl px-6">
      <section className="pb-14 pt-28 sm:pt-36">
        <h1 className="rise font-serif text-[2.75rem] leading-[1.02] sm:text-6xl">
          Skip the applicant pile.
        </h1>
        <p className="rise rise-1 mt-5 max-w-lg text-[17px] leading-relaxed text-ink-soft">
          Type a role. Get jobs posted in the last day, the person at the company who should hear from you, and a note written for them.
        </p>
        <div className="rise rise-2 mt-8">
          <StartSearch dark />
        </div>
        {pulse && (
          <p className="rise rise-3 mt-5 text-sm text-muted tabular-nums">
            {pulse.open_jobs.toLocaleString()} open US roles · {pulse.last_24h.toLocaleString()} posted today
            {pulse.last_ingest ? ` · refreshed ${ago(pulse.last_ingest)}` : ''}
          </p>
        )}
      </section>

      {latest.length > 0 && (
        <section className="border-t border-line pt-6">
          <div className="flex items-center justify-between text-sm">
            <span className="inline-flex items-center gap-2 text-ink-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-ember" /> Just posted
            </span>
            <Link to="/find" className="text-muted hover:text-ink">All jobs →</Link>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {latest.map((j) => (
              <li key={j.job_id}>
                <Link
                  to={`/find?role=${encodeURIComponent(roleAndTeam(j.title).role)}`}
                  className="-mx-3 grid grid-cols-[4.5rem_1fr] items-baseline gap-3 rounded-lg px-3 py-3 transition hover:bg-sand sm:grid-cols-[4.5rem_10rem_1fr_auto]"
                >
                  <span className="text-sm tabular-nums text-muted">{ago(j.posted_at)}</span>
                  <span className="truncate text-sm text-ink-soft">{j.company}</span>
                  <span className="col-span-2 truncate text-[15px] text-ink sm:col-span-1">{j.title}</span>
                  <span className="hidden truncate text-sm text-muted sm:block sm:max-w-44">{j.is_remote ? 'Remote' : j.location.split(',')[0]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-24 border-t border-line pt-6">
        <p className="text-sm text-ink-soft">What you send</p>
        <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-ink">{EXAMPLE}</p>
        <p className="mt-3 text-sm text-muted">
          To a technical recruiter · {EXAMPLE.length} characters, fits a LinkedIn connection note · written from your resume and the posting
        </p>
      </section>

      <section id="pricing" className="mt-24 border-t border-line pt-6">
        <p className="text-sm text-ink-soft">Pricing</p>
        <dl className="mt-4 divide-y divide-line">
          {[
            ['Free', '$0', 'Five searches a day, jobs from the last 7 days, message drafts.'],
            ['Pro', '$12 / month', 'Unlimited searches, resume match scores, email drafts, reply tracking, alerts.'],
            ['Campus', '$4 / student', 'Everything in Pro for a whole school, with a career center dashboard.'],
          ].map(([name, price, note]) => (
            <div key={name} className="grid grid-cols-[6rem_8rem_1fr] items-baseline gap-4 py-4">
              <dt className="text-[15px] text-ink">{name}</dt>
              <dd className="text-[15px] tabular-nums text-ink">{price}</dd>
              <dd className="text-sm text-ink-soft">{note}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-muted">Everything is free while we're in beta.</p>
      </section>
    </div>
  )
}
