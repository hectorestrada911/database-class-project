import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Copy } from 'lucide-react'
import FieldHero from '../components/FieldHero'
import { CompanyIcon } from '../components/JobRow'
import JobPanel from '../components/JobPanel'
import { copyText } from '../components/ui'
import { api, ago, place, type JobDetail, type Profile, type Pulse } from '../lib/api'
import { brand, known, reposts } from '../lib/companies'
import { draftMessage } from '../lib/messages'
import { currentVoice } from '../lib/voices'
import { FREE_NOTES, PRO_PRICE, openPaywall } from '../lib/plan'
import { skillLabel } from '../lib/skills'
import { GENERIC } from '../lib/tailor'
import { DAILY } from '../lib/today'

type Latest = Awaited<ReturnType<typeof api.latest>>
type News = Awaited<ReturnType<typeof api.companyNews>>

const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Types `target` one character at a time. */
function useTyped(target: string, ms = 38) {
  const [s, setS] = useState('')
  useEffect(() => {
    setS('')
    if (!target) return
    let i = 0
    const t = setInterval(() => {
      i++
      setS(target.slice(0, i))
      if (i >= target.length) clearInterval(t)
    }, ms)
    return () => clearInterval(t)
  }, [target, ms])
  return s
}

/** On screen before any job loads. The companies are real. The note is the product's, with no person named. */
const SAMPLES: { company: string; title: string; place: string; who: string }[] = [
  { company: 'OpenAI', title: 'Member of Technical Staff', place: 'San Francisco', who: 'Technical Recruiter' },
  { company: 'Stripe', title: 'Software Engineer', place: 'New York', who: 'University Recruiter' },
  { company: 'Anthropic', title: 'Research Engineer', place: 'San Francisco', who: 'Hiring Manager' },
  { company: 'Figma', title: 'Product Designer', place: 'New York', who: 'Technical Recruiter' },
  { company: 'Notion', title: 'Product Manager', place: 'Remote', who: 'University Recruiter' },
  { company: 'Databricks', title: 'Data Scientist', place: 'Mountain View', who: 'Hiring Manager' },
]

function sampleNote(s: (typeof SAMPLES)[number]) {
  return `Hey! I applied for the ${s.title} role at ${s.company}. Any chance you could refer me?`
}

/**
 * A note to the recruiter of a real posting, writing itself, then the next
 * posting's. Until that posting arrives, a famous company holds the spot.
 * The person is never named, because we never invent one.
 */
function Note({ jobs, details }: { jobs: Latest; details: Record<number, JobDetail> }) {
  const ready = useMemo(() => jobs.filter((j) => details[j.job_id]), [jobs, details])
  const [at, setAt] = useState(0)
  const job = ready.length ? ready[at % ready.length] : undefined
  const d = job ? details[job.job_id] : undefined
  const sample = SAMPLES[at % SAMPLES.length]
  const to = d?.roles?.[0]?.label ?? sample.who
  const voice = currentVoice()
  const note = useMemo(
    () =>
      job && d
        ? draftMessage({
            channel: 'linkedin',
            roleLabel: to,
            contactName: '',
            company: brand(job.company),
            jobTitle: job.title,
            level: job.level,
            matched: [],
            sender: { name: '', school: '', gradYear: null, proof: '' },
            tone: 'warm',
            ask: voice.ask || undefined,
            template: voice.template,
          }).body
        : sampleNote(sample),
    [job, d, to, voice, sample],
  )
  const typed = useTyped(still ? '' : note, 17)
  const shown = still ? note : typed
  const written = note.length > 0 && shown === note

  useEffect(() => {
    if (!written || still || ready.length < 2) return
    const t = setTimeout(() => setAt((x) => x + 1), 2800)
    return () => clearTimeout(t)
  }, [written, ready.length])

  return (
    <div aria-hidden className="min-w-0 select-none">
      <p key={job?.job_id ?? sample.company} className="row-in flex h-9 items-center gap-3 text-[15px] text-ink-soft">
        <CompanyIcon name={job ? job.company : sample.company} className="h-9 w-9 rounded-[10px]" />
        <span className="truncate">
          To the {to.toLowerCase()} at <span className="text-ink">{job ? brand(job.company) : sample.company}</span>
        </span>
      </p>
      <p className="mt-6 min-h-[15rem] font-serif text-[1.35rem] leading-[1.34] text-ink sm:min-h-[17rem] sm:text-[1.8rem]">
        {shown}
        {!still && <span className={`ml-0.5 inline-block h-[1em] w-[2px] translate-y-[0.14em] bg-sage ${written ? 'caret' : ''}`} />}
      </p>
      <p className="mt-4 text-sm tabular-nums text-muted">{shown.length} / 300</p>
    </div>
  )
}

/**
 * A resume with the words left out, so it is nobody's in particular. The one
 * line that names what the job asks for climbs to the top, and those skills
 * move to the front of the list. That is all the fitting does.
 */
function FittedResume({ skills }: { skills: string[] }) {
  const bar = (w: number, k: number) => <span key={k} className="h-1.5 rounded-full bg-[#dcdad5]" style={{ width: `${w}%` }} />
  const word = (s: string) => (
    <b key={s} className="shrink-0 text-xs font-bold leading-none text-[#111]">
      {s}
    </b>
  )
  const row = 'flex h-8 items-center gap-2'
  const dot = <span className="text-[#999]">•</span>
  const sink = { '--climb': '100%' } as CSSProperties
  const [a, b, c] = skills
  return (
    <div className="relative">
      {skills.length > 0 && (
        <p className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          This job asks for
          {skills.map((s) => (
            <span key={s} className="rounded-md border border-line bg-paper px-2 py-1 text-ink-soft">
              {s}
            </span>
          ))}
        </p>
      )}
      <div className="rounded-xl bg-[#fbfaf8] px-8 py-7 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)]">
        <span className="mx-auto block h-3 w-36 rounded-full bg-[#1c1c1c]" />
        <span className="mx-auto mt-2 block h-1.5 w-56 max-w-full rounded-full bg-[#dcdad5]" />

        <p className="mt-6 border-b border-[#1c1c1c] pb-1 text-[10px] font-bold tracking-[0.14em] text-[#1c1c1c]">EXPERIENCE</p>
        <div className="mt-2 flex items-center justify-between">
          <span className="h-2 w-32 rounded-full bg-[#55534f]" />
          <span className="h-1.5 w-20 rounded-full bg-[#dcdad5]" />
        </div>
        <div className="mt-1">
          <div className={`${row} sink`} style={sink}>
            {dot}
            {[48, 28].map(bar)}
          </div>
          <div className={`${row} sink`} style={sink}>
            {dot}
            {[30, 24, 20].map(bar)}
          </div>
          <div className={`${row} climb relative`} style={{ '--climb': '-200%' } as CSSProperties}>
            <span className="absolute -left-5 text-xs font-semibold text-[#16a34a]">↑</span>
            {dot}
            {bar(16, 0)}
            {a && word(a)}
            {bar(12, 1)}
            {b && word(b)}
            {bar(14, 2)}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="h-2 w-28 rounded-full bg-[#55534f]" />
          <span className="h-1.5 w-20 rounded-full bg-[#dcdad5]" />
        </div>
        <div className="mt-1">
          <div className={row}>
            {dot}
            {bar(22, 0)}
            {c && word(c)}
            {bar(30, 1)}
          </div>
          <div className={row}>
            {dot}
            {[40, 34].map(bar)}
          </div>
        </div>

        <p className="mt-5 border-b border-[#1c1c1c] pb-1 text-[10px] font-bold tracking-[0.14em] text-[#1c1c1c]">SKILLS</p>
        <div className="mt-2 flex h-8 items-center gap-2.5">
          {skills.slice(0, 3).map(word)}
          {[12, 9, 14, 10].map(bar)}
        </div>
      </div>
    </div>
  )
}

/**
 * The close of the page. Three real roles, and the note to each recruiter,
 * ready to copy. Nobody is named. We never invent a person.
 */
function Waiting({ jobs, details }: { jobs: Latest; details: Record<number, JobDetail> }) {
  const three = useMemo(() => jobs.filter((j) => details[j.job_id]).slice(0, 3), [jobs, details])
  const [at, setAt] = useState(0)
  const [copied, setCopied] = useState(false)
  const job = three[Math.min(at, Math.max(0, three.length - 1))]
  const d = job ? details[job.job_id] : undefined
  const to = d?.roles?.[0]?.label ?? 'Technical Recruiter'
  const voice = currentVoice()
  const body = useMemo(
    () =>
      job && d
        ? draftMessage({
            channel: 'linkedin',
            roleLabel: to,
            contactName: '',
            company: brand(job.company),
            jobTitle: job.title,
            level: job.level,
            matched: [],
            sender: { name: '', school: '', gradYear: null, proof: '' },
            tone: 'warm',
            link: job.url,
            ask: voice.ask || undefined,
            template: voice.template,
          }).body
        : '',
    [job, d, to, voice],
  )
  const [prose, url] = body.split('\n')

  useEffect(() => setCopied(false), [job?.job_id])

  if (!three.length) {
    const rows = SAMPLES.slice(0, 3)
    const shown = rows[0]
    return (
      <div className="mt-12 grid grid-cols-1 items-start gap-x-16 gap-y-10 lg:grid-cols-2">
        <ul aria-hidden className="divide-y divide-line border-y border-line">
          {rows.map((s, i) => (
            <li key={s.company} className="flex items-center gap-4 py-4">
              <CompanyIcon name={s.company} className="h-11 w-11 rounded-xl" />
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-[17px] font-medium ${i === 0 ? 'text-ink' : 'text-ink-soft'}`}>{s.title}</span>
                <span className="block truncate text-sm text-muted">
                  {s.company} · {s.place}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <div className="min-w-0">
          <p className="text-[15px] text-ink-soft">
            To the {shown.who.toLowerCase()} at <span className="text-ink">{shown.company}</span>
          </p>
          <p className="mt-5 font-serif text-[1.35rem] leading-[1.4] text-ink sm:text-[1.55rem]">{sampleNote(shown)}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mt-12 grid grid-cols-1 items-start gap-x-16 gap-y-10 lg:grid-cols-2">
      <ul className="divide-y divide-line border-y border-line">
        {three.map((j, i) => {
          const on = j.job_id === job?.job_id
          return (
            <li key={j.job_id}>
              <button onClick={() => setAt(i)} aria-current={on} className="group flex w-full items-center gap-4 py-4 text-left">
                <CompanyIcon name={j.company} className="h-11 w-11 rounded-xl" />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[17px] font-medium ${on ? 'text-ink' : 'text-ink-soft'}`}>{j.title.trim()}</span>
                  <span className="block truncate text-sm text-muted">
                    {brand(j.company)} · {place(j)} · {ago(j.posted_at)}
                  </span>
                </span>
                <ArrowRight className={`h-4 w-4 shrink-0 transition duration-300 ${on ? 'translate-x-0 text-ink opacity-100' : '-translate-x-1 text-muted opacity-0 group-hover:translate-x-0 group-hover:opacity-100'}`} />
              </button>
            </li>
          )
        })}
      </ul>

      {job && (
        <div key={job.job_id} className="row-in min-w-0">
          <p className="text-[15px] text-ink-soft">
            To the {to.toLowerCase()} at <span className="text-ink">{brand(job.company)}</span>
          </p>
          <p className="mt-5 font-serif text-[1.35rem] leading-[1.4] text-ink sm:text-[1.55rem]">{prose}</p>
          {url && <p className="mt-4 truncate text-sm text-muted">{url.replace(/^https?:\/\/(www\.)?/, '')}</p>}
          <div className="mt-6 flex items-center gap-4">
            <button
              onClick={async () => {
                await copyText(body)
                setCopied(true)
              }}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-ink px-5 text-[15px] font-medium text-cream transition hover:bg-ink/85"
            >
              {copied ? <Check className="check-in h-4 w-4 text-sage" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy message'}
            </button>
            <span className="text-sm tabular-nums text-muted">{body.length} / 300</span>
          </div>
        </div>
      )}
    </div>
  )
}

const h2 = 'font-serif text-[2.5rem] leading-[1.04] sm:text-6xl'
const lead = 'mt-5 max-w-sm text-[17px] leading-relaxed text-ink-soft'
const more = 'inline-flex items-center gap-1.5 text-[15px] text-ink underline decoration-line decoration-1 underline-offset-[6px] transition hover:decoration-ink'

/** Fades its children up the first time they scroll into view. */
function Reveal({ className = '', children, id }: { className?: string; children: ReactNode; id?: string }) {
  const ref = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(still)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), io.disconnect()), { rootMargin: '0px 0px -12% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return (
    <section ref={ref} id={id} className={`reveal ${seen ? 'in' : ''} ${className}`}>
      {children}
    </section>
  )
}

/** Companies people know that posted this week, drifting past. Point at one and it holds still; click and its newest role opens. */
function Ticker({ news, onOpen }: { news: News; onOpen: (jobId: number) => void }) {
  if (news.length < 6) return null
  const lap = { '--lap': `${news.length * 5}s` } as CSSProperties
  return (
    <div className="ticker overflow-hidden" style={lap}>
      <ul className="flex">
        {[...news, ...news].map((c, n) => (
          <li key={n} aria-hidden={n >= news.length}>
            <button tabIndex={n >= news.length ? -1 : 0} onClick={() => onOpen(c.latest_job_id)} title={`${c.latest_title} · ${ago(c.latest_post)}`} className="group mr-10 flex items-center gap-2.5 py-2">
              <CompanyIcon name={c.company} className="h-6 w-6 rounded-md" />
              <span className="text-[15px] text-ink-soft transition-colors group-hover:text-ink">{known(c.company)}</span>
              <span className="text-[13px] tabular-nums text-sage">+{c.posted_this_week}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

const SITE = 'https://database-class-project-lig4.vercel.app'

const CRITIQUES = [
  { hit: 'Icons were blank in Safari.', fix: 'The mark now loads from this site.' },
  { hit: 'You could write the same company twice.', fix: 'One person per company, remembered.' },
  { hit: 'Sent was another job board.', fix: 'It is the chart of where each reach went.' },
]

function ReviewBar() {
  return (
    <section className="border-b border-line bg-paper">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-6 py-4 sm:flex-row sm:items-center sm:gap-10">
        <a href={SITE} className="flex shrink-0 items-center gap-4">
          <img src="/leadline-qr.svg" width={112} height={112} alt="QR code that opens Leadline" className="h-28 w-28 rounded-xl bg-white p-2" />
          <span>
            <span className="block text-[15px] font-medium text-ink">Scan to open Leadline</span>
            <span className="mt-1 block max-w-[14rem] text-xs leading-snug text-muted">database-class-project-lig4.vercel.app</span>
          </span>
        </a>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted">Review critiques</p>
          <ul className="mt-2.5 space-y-1.5">
            {CRITIQUES.map((c) => (
              <li key={c.hit} className="text-sm leading-snug text-ink-soft">
                <span className="text-ink">{c.hit}</span> {c.fix}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

export default function Home() {
  const [pulse, setPulse] = useState<Pulse | null>(null)
  const [latest, setLatest] = useState<Latest>([])
  const [news, setNews] = useState<News>([])
  const [details, setDetails] = useState<Record<number, JobDetail>>({})
  const [open, setOpen] = useState<number | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)

  useEffect(() => {
    api.pulse().then(setPulse).catch(() => {})
    api
      .latest(20)
      .then((l) => setLatest(l.filter((j) => !reposts(j.company))))
      .catch(() => {})
    api.companyNews(600).then(setNews).catch(() => {})
  }, [])

  // Ten of the newest postings, from as many different companies as there are.
  const ten = useMemo(() => {
    const seen = new Set<string>()
    const first = latest.filter((j) => {
      const c = brand(j.company)
      if (seen.has(c)) return false
      seen.add(c)
      return true
    })
    return [...first, ...latest.filter((j) => !first.includes(j))].slice(0, DAILY)
  }, [latest])

  useEffect(() => {
    for (const j of ten)
      api
        .job(j.job_id)
        .then((d) => setDetails((m) => ({ ...m, [j.job_id]: d })))
        .catch(() => {})
  }, [ten])

  // What the sample resume is fitted to: the skills the newest postings name most.
  const asked = useMemo(() => {
    const counts = new Map<string, number>()
    for (const d of Object.values(details)) for (const s of d.skills) if (!GENERIC.test(s)) counts.set(s, (counts.get(s) ?? 0) + 1)
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => skillLabel(s))
    return (top.length ? top : (pulse?.top_skills ?? []).filter((s) => !GENERIC.test(s.name)).map((s) => skillLabel(s.name))).slice(0, 4)
  }, [details, pulse])

  // Companies most people have heard of that posted this week, busiest first.
  const names = useMemo(() => {
    const seen = new Set<string>()
    return news
      .filter((c) => {
        const k = known(c.company)
        if (!k || seen.has(k)) return false
        seen.add(k)
        return true
      })
      .slice(0, 18)
  }, [news])

  function openJob(id: number) {
    setOpen(id)
    if (!profile) api.profile().then(setProfile).catch(() => {})
  }

  return (
    <div className="overflow-x-clip">
      <ReviewBar />
      <FieldHero onOpen={openJob} paused={open !== null} />

      <div className="rise rise-3 mx-auto mt-16 max-w-6xl px-6 sm:mt-20">
        <div className="flex items-center gap-8 border-y border-line py-3">
          <p className="hidden shrink-0 text-sm text-muted sm:block">New this week</p>
          <div className="min-w-0 flex-1">
            <Ticker news={names} onOpen={openJob} />
          </div>
        </div>
      </div>

      <Reveal className="mx-auto mt-24 grid max-w-6xl grid-cols-1 items-start gap-12 px-6 sm:mt-32 lg:grid-cols-2 lg:gap-24">
        <div className="min-w-0">
          <h2 className={h2}>
            Who to message. <em>What to say.</em>
          </h2>
          <p className={lead}>The note is already written. It asks them to refer you.</p>
          <Link to="/today" className={`${more} mt-7`}>
            Message my daily 10 <ArrowRight className="h-4 w-4" />
          </Link>
          <dl className="mt-12 grid grid-cols-3 gap-4">
            {[
              ['10', 'messages a day'],
              ['1', 'recruiter per role'],
              ['Referral', 'what the note asks'],
            ].map(([n, t]) => (
              <div key={t}>
                <dd className="font-serif text-3xl leading-none sm:text-4xl">{n}</dd>
                <dt className="mt-2 text-sm text-muted">{t}</dt>
              </div>
            ))}
          </dl>
        </div>
        <Note jobs={ten} details={details} />
      </Reveal>

      <Reveal className="mx-auto mt-24 grid max-w-6xl grid-cols-1 items-center gap-12 px-6 sm:mt-32 lg:grid-cols-2 lg:gap-24">
        <div className="mx-auto w-full min-w-0 max-w-md lg:mx-0">
          <FittedResume skills={asked} />
        </div>
        <div className="min-w-0">
          <h2 className={h2}>
            Your resume, <em>fitted.</em>
          </h2>
          <p className={lead}>Same facts. What the job asks for comes first.</p>
          <Link to="/today" className={`${more} mt-7`}>
            Fit mine <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </Reveal>

      <Reveal id="pricing" className="mx-auto mt-24 max-w-6xl px-6 sm:mt-32">
        <h2 className={h2}>Free to start.</h2>
        <dl className="mt-10 divide-y divide-line border-y border-line">
          {[
            ['Free', '$0', `Your daily 10, the recruiter, a note that asks for a referral, ${FREE_NOTES} notes.`],
            ['Pro', `${PRO_PRICE} / month`, 'Jobs the day they post. A note for every job. AI rewording.'],
            ['Campus', '$4 / student', 'Pro for a whole school.'],
          ].map(([name, price, note]) => (
            <div key={name} className="grid grid-cols-[4.5rem_1fr] items-baseline gap-x-4 gap-y-1 py-5 sm:grid-cols-[6rem_8rem_1fr_auto]">
              <dt className="text-[15px] font-medium text-ink">{name}</dt>
              <dd className="text-[15px] tabular-nums text-ink">{price}</dd>
              <dd className="col-span-2 text-[15px] text-ink-soft sm:col-span-1">{note}</dd>
              <dd className="col-span-2 text-sm sm:col-span-1">
                {name === 'Pro' && (
                  <button onClick={() => openPaywall('pricing')} className="text-ink underline decoration-1 underline-offset-4 hover:text-ink-soft">
                    Start Pro
                  </button>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </Reveal>

      <Reveal className="mx-auto mt-24 grid max-w-6xl grid-cols-1 items-end gap-10 px-6 sm:mt-32 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <h2 className={h2}>
            A real database <em>underneath.</em>
          </h2>
          <Link to="/docs" className={`${more} mt-7`}>
            See how it’s built <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <dl className="grid grid-cols-4 gap-x-8 sm:gap-x-12">
          {[
            ['16', 'tables'],
            ['29', 'functions'],
            ['5', 'triggers'],
            ['4', 'views'],
          ].map(([n, t]) => (
            <div key={t}>
              <dd className="font-serif text-4xl tabular-nums leading-none sm:text-5xl">{n}</dd>
              <dt className="mt-2 text-sm text-muted">{t}</dt>
            </div>
          ))}
        </dl>
      </Reveal>

      <Reveal className="mx-auto mt-24 max-w-6xl px-6 sm:mt-32">
        <div className="border-t border-line pt-16">
          <h2 className="font-serif text-5xl leading-[1.02] sm:text-7xl">
            The recruiter <em>is waiting.</em>
          </h2>
          <Waiting jobs={ten} details={details} />
        </div>
      </Reveal>

      {open !== null && <JobPanel jobId={open} matched={[]} profile={profile} onClose={() => setOpen(null)} />}
    </div>
  )
}
