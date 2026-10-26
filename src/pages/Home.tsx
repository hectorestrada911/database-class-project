import { useEffect, useMemo, useState } from 'react'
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

const ROTATE_MS = 6500

// Skills too generic to make a note sound specific.
const GENERIC = /^(performance|debugging|code review|security|system design|unit testing|agile|data structures|object oriented|api design|communication|leadership|testing)$/i

// Board names are sometimes "Company - Division" or "Company USA".
const tidy = (name: string) => name.replace(/\s+-\s+.*$/, '').replace(/\s+(USA|US|Inc\.?|LLC)$/i, '').trim()

/** Types `target` one character at a time. Returns the text so far and whether it is finished. */
function useTyped(target: string) {
  const [s, setS] = useState('')
  useEffect(() => {
    setS('')
    if (!target) return
    let i = 0
    const t = setInterval(() => {
      i++
      setS(target.slice(0, i))
      if (i >= target.length) clearInterval(t)
    }, 38)
    return () => clearInterval(t)
  }, [target])
  return { text: s, done: s.length > 0 && s === target }
}

/**
 * What the search box will return for the role being typed into it: one real
 * job, the person to message there, and the note. Nothing is invented; the
 * job and company are from the database and the person is a role, never a name.
 */
function Preview({ job, show }: { job: Latest[number]; show: boolean }) {
  const [detail, setDetail] = useState<JobDetail | null>(null)

  useEffect(() => {
    let live = true
    api.job(job.job_id).then((d) => live && setDetail(d)).catch(() => {})
    return () => {
      live = false
    }
  }, [job])

  const role = detail?.job.job_id === job.job_id ? detail.roles?.[0] : undefined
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
    <div className={`transition-all duration-500 ${show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0'}`}>
      <div className="rounded-xl border border-line bg-paper p-4">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-sage">
            <span className="h-1.5 w-1.5 rounded-full bg-sage" /> Posted {ago(job.posted_at)}
          </span>
          <span className="truncate text-muted">
            {job.company} · {job.is_remote ? 'Remote' : job.location.split(',')[0]}
          </span>
        </div>
        <p className="mt-1.5 truncate text-[15px] text-ink">{job.title}</p>

        <ol key={job.job_id} className="relative mt-4 space-y-3 pl-5">
          <span aria-hidden className="thread absolute bottom-2 left-[3px] top-1 w-px bg-line" />
          <li className="rise rise-1 relative text-sm">
            <span className="absolute -left-5 top-1.5 h-[7px] w-[7px] rounded-full bg-ink" />
            <span className="text-muted">Message</span> <span className="text-ink">{role?.label ?? 'Technical Recruiter'}</span>
          </li>
          <li className="rise rise-3 relative text-sm">
            <span className="absolute -left-5 top-1.5 h-[7px] w-[7px] rounded-full bg-ink" />
            <span className="line-clamp-2 text-ink-soft">“{note}”</span>
          </li>
        </ol>
      </div>
      <Link to={`/find?role=${encodeURIComponent(target)}`} className="mt-3 inline-flex items-center gap-1.5 text-sm text-ink-soft transition hover:text-ink">
        Do this for {target} <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  )
}

export default function Home() {
  const [pulse, setPulse] = useState<Pulse | null>(null)
  const [latest, setLatest] = useState<Latest>([])
  const [i, setI] = useState(0)
  const openJobs = useCountUp(pulse?.open_jobs)

  useEffect(() => {
    api.pulse().then(setPulse).catch(() => {})
    api.latest(8).then(setLatest).catch(() => {})
  }, [])

  // One demo per job: distinct roles, so the box types something new each time.
  const demos = useMemo(() => {
    const seen = new Set<string>()
    return latest.filter((j) => {
      const r = roleAndTeam(j.title).role
      // Titles like "Summer 2027 - Software Engineer Intern" lead with the season, not the role.
      if (/\d|\b(summer|fall|spring|winter|remote|usa?)\b/.test(r) || r.length < 4) return false
      if (seen.has(r)) return false
      seen.add(r)
      return true
    })
  }, [latest])
  const demo = demos[i % Math.max(1, demos.length)]
  const typed = useTyped(demo ? roleAndTeam(demo.title).role : '')

  useEffect(() => {
    if (demos.length < 2) return
    const t = setInterval(() => setI((x) => (x + 1) % demos.length), ROTATE_MS)
    return () => clearInterval(t)
  }, [demos.length])

  const companies = [...new Set((pulse?.top_companies ?? []).map((c) => tidy(c.company)))].slice(0, 6)
  const more = pulse ? Math.max(0, pulse.companies_hiring - companies.length) : 0

  return (
    <div className="mx-auto max-w-2xl px-6">
      <section className="pb-16 pt-24 sm:pt-32">
        <h1 className="rise font-serif text-5xl leading-[1] sm:text-7xl">Know who to message.</h1>
        <p className="rise rise-1 mt-5 text-[17px] leading-relaxed text-ink-soft">The person behind every new job, and your note to them.</p>
        <div className="rise rise-2 mt-8">
          <StartSearch hint={typed.text} />
        </div>
        {demo && (
          <div className="mt-4 min-h-[11.5rem]">
            <Preview job={demo} show={typed.done} />
          </div>
        )}
        {pulse && (
          <p className="rise rise-3 mt-6 flex items-center gap-2 text-sm text-muted tabular-nums">
            <span className="live-dot" aria-hidden />
            <span className="text-ink">{openJobs.toLocaleString()}</span> open US roles
          </p>
        )}
      </section>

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
