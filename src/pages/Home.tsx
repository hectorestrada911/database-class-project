import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import StartSearch from '../components/StartSearch'
import { api, ago, type JobDetail, type Pulse } from '../lib/api'
import { draftMessage, roleAndTeam } from '../lib/messages'
import { FREE_NOTES, PRO_PRICE, openPaywall } from '../lib/plan'

type Latest = Awaited<ReturnType<typeof api.latest>>

/** Counts from 0 to n over ~700ms the first time n arrives. */
function useCountUp(n: number | undefined) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (n === undefined) return
    const start = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / 700)
      setV(Math.round(n * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [n])
  return v
}

const ROTATE_MS = 7000

// Skills too generic to make a note sound specific.
const GENERIC = /^(performance|debugging|code review|security|system design|unit testing|agile|data structures|object oriented|api design|communication|leadership|testing)$/i

// Board names are sometimes "Company - Division" or "Company USA".
const tidy = (name: string) => name.replace(/\s+-\s+.*$/, '').replace(/\s+(USA|US|Inc\.?|LLC)$/i, '').trim()

/**
 * The product, shown on one real job: posted hours ago, who to reach there,
 * and the note. Cycles through today's postings. Nothing here is invented;
 * the job, the company and the skills come from the database, and the person
 * is a role, never a name.
 */
function LiveExample({ jobs }: { jobs: Latest }) {
  const [i, setI] = useState(0)
  const [detail, setDetail] = useState<JobDetail | null>(null)
  const [fade, setFade] = useState(true)
  const job = jobs[i]

  useEffect(() => {
    if (jobs.length < 2) return
    const t = setInterval(() => {
      setFade(false)
      setTimeout(() => {
        setI((x) => (x + 1) % jobs.length)
        setFade(true)
      }, 260)
    }, ROTATE_MS)
    return () => clearInterval(t)
  }, [jobs.length])

  useEffect(() => {
    if (!job) return
    let live = true
    api.job(job.job_id).then((d) => live && setDetail(d)).catch(() => {})
    return () => {
      live = false
    }
  }, [job])

  if (!job) return null
  const role = detail?.roles?.[0]
  const skills = detail?.job.job_id === job.job_id ? detail.skills.filter((s) => !GENERIC.test(s)) : []
  const note = draftMessage({
    channel: 'linkedin',
    roleLabel: role?.label ?? 'Technical Recruiter',
    contactName: '',
    company: job.company,
    jobTitle: job.title,
    level: job.level,
    matched: skills.slice(0, 2),
    sender: { name: '', school: '', gradYear: null, proof: '' },
    tone: 'warm',
  }).body
  const target = roleAndTeam(job.title).role

  return (
    <div className={`transition-opacity duration-300 ${fade ? 'opacity-100' : 'opacity-0'}`}>
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-[7rem_1fr]">
        <p className="text-sm text-muted">The job</p>
        <div>
          <p className="text-sm text-sage">Posted {ago(job.posted_at)}</p>
          <p className="mt-0.5 text-[17px] text-ink">
            {job.title} <span className="text-ink-soft">at {job.company}</span>
          </p>
          <p className="text-sm text-muted">{job.is_remote ? 'Remote, US' : job.location}</p>
        </div>

        <p className="text-sm text-muted">The person</p>
        <div>
          <p className="text-[17px] text-ink">{role?.label ?? 'Technical Recruiter'} at {job.company}</p>
          <p className="text-sm text-muted">{role?.why ?? 'Owns the pipeline for this role and can move you to a hiring manager in a day.'}</p>
        </div>

        <p className="text-sm text-muted">The note</p>
        <div>
          <p className="text-[17px] leading-relaxed text-ink">{note}</p>
          <p className="mt-2 text-sm text-muted">{note.length} characters, fits a LinkedIn connection request. Add your resume and it's written from you.</p>
        </div>
      </div>
      <Link to={`/find?role=${encodeURIComponent(target)}`} className="mt-7 inline-flex h-10 items-center gap-2 rounded-lg bg-ink px-4 text-sm font-medium text-cream transition hover:bg-ink/85">
        Do this for {target} <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  )
}

export default function Home() {
  const [pulse, setPulse] = useState<Pulse | null>(null)
  const [latest, setLatest] = useState<Latest>([])
  const openJobs = useCountUp(pulse?.open_jobs)
  const today = useCountUp(pulse?.last_24h)

  useEffect(() => {
    api.pulse().then(setPulse).catch(() => {})
    api.latest(8).then(setLatest).catch(() => {})
  }, [])

  const companies = [...new Set((pulse?.top_companies ?? []).map((c) => tidy(c.company)))].slice(0, 6)
  const more = pulse ? Math.max(0, pulse.companies_hiring - companies.length) : 0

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
          <p className="rise rise-3 mt-5 flex flex-wrap items-center gap-x-2 text-sm text-muted tabular-nums">
            <span className="live-dot" aria-hidden />
            <span>
              <span className="text-ink">{today.toLocaleString()}</span> posted today
            </span>
            <span aria-hidden>·</span>
            <span>{openJobs.toLocaleString()} open US roles</span>
            {pulse.last_ingest && (
              <>
                <span aria-hidden>·</span>
                <span>refreshed {ago(pulse.last_ingest)}</span>
              </>
            )}
          </p>
        )}
      </section>

      {latest.length > 0 && (
        <section className="border-t border-line pt-6">
          <div className="flex items-center justify-between text-sm">
            <span className="inline-flex items-center gap-2 text-ink-soft">
              <span className="live-dot" aria-hidden /> Right now
            </span>
            <span className="text-muted">What you get, on a job posted today</span>
          </div>
          <div className="mt-6">
            <LiveExample jobs={latest.slice(0, 6)} />
          </div>
        </section>
      )}

      {companies.length > 0 && (
        <section className="mt-20 border-t border-line pt-6">
          <p className="text-sm text-ink-soft">Hiring this week</p>
          <p className="mt-3 text-[17px] leading-relaxed text-ink">
            {companies.join(', ')}
            {more > 0 && <span className="text-muted"> and {more.toLocaleString()} more companies</span>}
          </p>
          <p className="mt-2 text-sm text-muted">Pulled from company career pages every six hours. Jobs that close drop out on their own.</p>
        </section>
      )}

      {latest.length > 0 && (
        <section className="mt-20 border-t border-line pt-6">
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-soft">Just posted</span>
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

      <section id="pricing" className="mt-20 border-t border-line pt-6">
        <p className="text-sm text-ink-soft">Pricing</p>
        <dl className="mt-4 divide-y divide-line">
          {[
            ['Free', '$0', `Roles a day old and up, who to reach at each company, and your first ${FREE_NOTES} notes.`],
            ['Pro', `${PRO_PRICE} / month`, 'Roles the day they post, a note for every job, AI tailoring, whole-web search, email drafts, alerts.'],
            ['Campus', '$4 / student', 'Everything in Pro for a whole school, with a career center dashboard.'],
          ].map(([name, price, note]) => (
            <div key={name} className="grid grid-cols-[6rem_8rem_1fr_auto] items-baseline gap-4 py-4">
              <dt className="text-[15px] text-ink">{name}</dt>
              <dd className="text-[15px] tabular-nums text-ink">{price}</dd>
              <dd className="text-sm text-ink-soft">{note}</dd>
              <dd className="text-sm">
                {name === 'Pro' && (
                  <button onClick={() => openPaywall('pricing')} className="text-ink underline decoration-1 underline-offset-4 hover:text-ink-soft">
                    Start Pro
                  </button>
                )}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-muted">No card needed during beta.</p>
      </section>
    </div>
  )
}
