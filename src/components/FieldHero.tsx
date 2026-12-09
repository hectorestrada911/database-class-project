import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Loader2, Paperclip, Search } from 'lucide-react'
import JobRow, { CompanyIcon } from './JobRow'
import { ai, api, ago, place, type FieldJob } from '../lib/api'
import { KNOWN_KEYS, known } from '../lib/companies'
import { uploadResume } from '../lib/flow'
import { catalogLink, jobLink } from '../lib/link'
import { setLevelPref, type LevelPref } from '../lib/plan'
import { useSession } from '../lib/auth'
import { useWrote } from '../lib/wrote'
import { LoginForm } from '../pages/Login'

/**
 * The fields the home page offers. `query` is a title search in the same
 * syntax the job search uses, so the count here is what a search would find;
 * `role` is what "Get my ten" searches for.
 */
export const FIELDS = [
  { id: 'software', label: 'Software', role: 'software engineer', query: 'software or backend or frontend or "full stack"' },
  { id: 'python', label: 'Python', role: 'python', query: '"python"' },
  {
    id: 'data',
    label: 'Data & AI',
    role: 'machine learning',
    query: '"machine learning" or "data scientist" or "data engineer" or "data analyst" or "research scientist" or "applied scientist" or "research engineer" or "AI engineer"',
  },
  { id: 'product', label: 'Product', role: 'product manager', query: '"product manager" or "product management"' },
  {
    id: 'design',
    label: 'Design',
    role: 'product designer',
    query: '"product designer" or "graphic designer" or "visual designer" or "brand designer" or "UX designer" or "content designer" or "UX researcher" or "user researcher" or "design manager"',
  },
  { id: 'health', label: 'Healthcare', role: 'clinical', query: 'clinical or clinician or nurse or physician or therapist or psychologist or medical or pharmacy or pharmacist or patient' },
  { id: 'finance', label: 'Finance', role: 'finance', query: 'finance or financial or tax or treasury or payroll or audit or "financial controller"' },
  { id: 'marketing', label: 'Marketing', role: 'marketing', query: 'marketing or brand or communications' },
]

const LEVEL_ASK: { id: LevelPref['level']; label: string }[] = [
  { id: 'intern', label: 'Internship' },
  { id: 'new_grad', label: 'New grad' },
  { id: 'mid', label: 'A few years' },
  { id: 'senior', label: 'Senior' },
]

const INTENT = 'leadline.intent'

function loadIntent(): { field: string; level: LevelPref['level']; query?: string } | null {
  try {
    const v = JSON.parse(localStorage.getItem(INTENT) || 'null')
    return v && typeof v.field === 'string' && typeof v.level === 'string' ? v : null
  } catch {
    return null
  }
}

/** The last row of the list: whatever the reader types. */
const OWN = FIELDS.length
const WAIT = 5000
const ROWS = 6
const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const canHover = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover)').matches

type Board = Awaited<ReturnType<typeof api.fieldBoard>>
type Shown = FieldJob & { name: string }

/** A number that runs to its new value instead of jumping. */
function Num({ v }: { v: number }) {
  const [shown, setShown] = useState(v)
  const last = useRef(v)
  useEffect(() => {
    const from = last.current
    if (from === v || still) {
      last.current = v
      return setShown(v)
    }
    const start = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / 500)
      const x = Math.round(from + (v - from) * (1 - Math.pow(1 - p, 3)))
      last.current = x
      setShown(x)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [v])
  return <>{shown.toLocaleString()}</>
}

/** One real role per company, newest first. A known spelling is used when we have it. */
function pickRows(jobs: FieldJob[] | undefined): Shown[] {
  const seen = new Set<string>()
  const out: Shown[] = []
  for (const j of jobs ?? []) {
    const name = known(j.company) ?? j.company
    const key = name.toLowerCase()
    // A few boards are stored under a raw id. Those are not a company to show.
    if (!name || /^[0-9a-f]{8}([ -][0-9a-f]{4}){3}/i.test(name) || seen.has(key)) continue
    seen.add(key)
    out.push({ ...j, name })
  }
  return out.slice(0, ROWS)
}

const big = 'font-serif text-[clamp(2.3rem,4.7vw,3.7rem)] leading-[1.12]'

/** Sample rows for the questions. They are on the page immediately. They are not open jobs. */
const LARPS: Record<string, { company: string; title: string; place: string; when: string }[]> = {
  software: [
    { company: 'OpenAI', title: 'Member of Technical Staff', place: 'San Francisco', when: '2h ago' },
    { company: 'Stripe', title: 'Software Engineer', place: 'New York', when: '5h ago' },
    { company: 'Anthropic', title: 'Research Engineer', place: 'San Francisco', when: 'yesterday' },
    { company: 'Figma', title: 'Product Engineer', place: 'New York', when: '2d ago' },
    { company: 'Notion', title: 'Full Stack Engineer', place: 'Remote', when: '3d ago' },
    { company: 'Databricks', title: 'Backend Engineer', place: 'Mountain View', when: '4d ago' },
  ],
  python: [
    { company: 'OpenAI', title: 'Python Engineer', place: 'San Francisco', when: '1h ago' },
    { company: 'Stripe', title: 'Backend Engineer', place: 'Seattle', when: '4h ago' },
    { company: 'Databricks', title: 'Data Engineer', place: 'Mountain View', when: 'yesterday' },
    { company: 'Snowflake', title: 'Software Engineer', place: 'Remote', when: '2d ago' },
    { company: 'Cloudflare', title: 'Systems Engineer', place: 'Austin', when: '3d ago' },
    { company: 'Plaid', title: 'Backend Engineer', place: 'New York', when: '4d ago' },
  ],
  data: [
    { company: 'OpenAI', title: 'Research Scientist', place: 'San Francisco', when: '3h ago' },
    { company: 'Anthropic', title: 'Applied Scientist', place: 'San Francisco', when: '6h ago' },
    { company: 'Databricks', title: 'Data Scientist', place: 'Mountain View', when: 'yesterday' },
    { company: 'Snowflake', title: 'Analytics Engineer', place: 'Remote', when: '2d ago' },
    { company: 'Cloudflare', title: 'Data Engineer', place: 'Austin', when: '3d ago' },
    { company: 'Cohere', title: 'Machine Learning Engineer', place: 'Remote', when: '5d ago' },
  ],
  product: [
    { company: 'Stripe', title: 'Product Manager', place: 'New York', when: '2h ago' },
    { company: 'Notion', title: 'Product Manager', place: 'San Francisco', when: '5h ago' },
    { company: 'Figma', title: 'Product Manager, Growth', place: 'New York', when: 'yesterday' },
    { company: 'Airbnb', title: 'Product Manager', place: 'Remote', when: '2d ago' },
    { company: 'Ramp', title: 'Product Manager', place: 'New York', when: '3d ago' },
    { company: 'Discord', title: 'Product Manager', place: 'San Francisco', when: '4d ago' },
  ],
  design: [
    { company: 'Figma', title: 'Product Designer', place: 'New York', when: '1h ago' },
    { company: 'Airbnb', title: 'Product Designer', place: 'San Francisco', when: '4h ago' },
    { company: 'Notion', title: 'Brand Designer', place: 'Remote', when: 'yesterday' },
    { company: 'Spotify', title: 'Visual Designer', place: 'New York', when: '2d ago' },
    { company: 'Pinterest', title: 'Product Designer', place: 'San Francisco', when: '3d ago' },
    { company: 'Discord', title: 'UX Designer', place: 'Remote', when: '4d ago' },
  ],
  health: [
    { company: 'Lyra Health', title: 'Clinical Operations', place: 'Remote', when: '2h ago' },
    { company: 'Color Health', title: 'Product Manager', place: 'San Francisco', when: '6h ago' },
    { company: 'Abridge', title: 'Research Scientist', place: 'New York', when: 'yesterday' },
    { company: 'WHOOP', title: 'Software Engineer', place: 'Boston', when: '2d ago' },
    { company: 'Benchling', title: 'Product Designer', place: 'San Francisco', when: '3d ago' },
    { company: 'Veeva', title: 'Implementation Consultant', place: 'Remote', when: '5d ago' },
  ],
  finance: [
    { company: 'Stripe', title: 'Software Engineer', place: 'New York', when: '2h ago' },
    { company: 'Ramp', title: 'Product Manager', place: 'New York', when: '5h ago' },
    { company: 'Brex', title: 'Software Engineer', place: 'San Francisco', when: 'yesterday' },
    { company: 'Coinbase', title: 'Backend Engineer', place: 'Remote', when: '2d ago' },
    { company: 'Robinhood', title: 'Software Engineer', place: 'Menlo Park', when: '3d ago' },
    { company: 'Plaid', title: 'Backend Engineer', place: 'New York', when: '4d ago' },
  ],
  marketing: [
    { company: 'Spotify', title: 'Brand Designer', place: 'New York', when: '3h ago' },
    { company: 'Reddit', title: 'Marketing Manager', place: 'Remote', when: '6h ago' },
    { company: 'Airbnb', title: 'Growth Manager', place: 'San Francisco', when: 'yesterday' },
    { company: 'Notion', title: 'Content Designer', place: 'New York', when: '2d ago' },
    { company: 'Figma', title: 'Brand Designer', place: 'San Francisco', when: '3d ago' },
    { company: 'Discord', title: 'Community Manager', place: 'Remote', when: '4d ago' },
  ],
}

/**
 * The top of the home page. A question, and the answers set as a list in
 * large type; the last answer is a line you type yourself. Beside it, the
 * newest jobs for the answer being pointed at, at companies people know.
 * Click a job and it opens with its link, who to message, and the resume
 * fit. Left alone, the list walks itself.
 */
export default function FieldHero({ onOpen, paused = false }: { onOpen: (jobId: number) => void; paused?: boolean }) {
  const nav = useNavigate()
  const [board, setBoard] = useState<Board | null>(null)
  const [at, setAt] = useState(() => {
    const saved = loadIntent()
    if (saved?.field === 'own') return OWN
    const i = FIELDS.findIndex((f) => f.id === saved?.field)
    return i < 0 ? 0 : i
  })
  const [pointed, setPointed] = useState(still)
  const [text, setText] = useState(() => loadIntent()?.query || '')
  const [q, setQ] = useState('')
  const [own, setOwn] = useState<Board[number] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const typing = useRef(0)
  const { session, ready: authReady } = useSession()
  const wrote = useWrote()
  const [step, setStep] = useState<'field' | 'level' | 'login' | 'board' | 'wait'>(() => (loadIntent() ? 'wait' : 'field'))
  const [chosen, setChosen] = useState<string>(() => loadIntent()?.field || 'software')
  const [picked, setPicked] = useState<LevelPref['level'] | null>(() => loadIntent()?.level ?? null)
  const [levelAt, setLevelAt] = useState(0)

  useEffect(() => {
    if (!authReady || step !== 'wait') return
    // Signed in and already answered: their matches. Everyone else starts on the question.
    setStep(session ? 'board' : 'field')
  }, [authReady, session, step])

  // Holds still while someone points at it, types into it, or has a job open.
  const held = pointed || paused || at === OWN

  useEffect(() => {
    let live = true
    // One query per field. Asking for all eight at once trips the database time limit and the column stays empty.
    const empty = (query: string): Board[number] => ({ query, open: 0, new_this_week: 0, jobs: [] })
    Promise.all(
      FIELDS.map((f) =>
        api
          .fieldBoard([f.query], KNOWN_KEYS, 30)
          .then((b) => b[0] ?? empty(f.query))
          .catch(() => empty(f.query)),
      ),
    ).then((rows) => live && setBoard(rows))
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    if (step !== 'board' || held || !board?.length) return
    const t = setTimeout(() => setAt((x) => (x + 1) % FIELDS.length), WAIT)
    return () => clearTimeout(t)
  }, [step, at, held, board])

  // The typed line searches as it is typed.
  const query = text.trim()
  useEffect(() => {
    if (query.length < 2 || jobLink(query)) return setOwn(null)
    const turn = ++typing.current
    const t = setTimeout(
      () =>
        api
          .fieldBoard([query], KNOWN_KEYS, 30)
          .then((b) => turn === typing.current && setOwn(b[0] ?? null))
          .catch(() => {}),
      280,
    )
    return () => clearTimeout(t)
  }, [query])

  const field = at === OWN ? { label: query || 'Something else', role: query } : FIELDS[at]
  const data = at === OWN ? own : board?.[at]
  const jobs = useMemo(() => pickRows(data?.jobs), [data])
  const go = (role: string) => role.trim().length > 1 && nav(`/today?role=${encodeURIComponent(role.trim())}`)
  const all = (role: string) => role.trim().length > 1 && nav(`/find?role=${encodeURIComponent(role.trim())}`)

  async function submit(text: string) {
    const list = catalogLink(text)
    if (list) {
      setLevelPref({ level: list.level === 'intern' ? 'intern' : 'new_grad', remote: false })
      nav(`/today?role=${encodeURIComponent(list.role)}`)
      return
    }
    const link = jobLink(text)
    if (!link) return all(text)
    setBusy(true)
    setError('')
    try {
      const j = await ai.importJob(link)
      nav(`/today?open=${j.job_id}`)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  async function onFile(f: File | undefined) {
    if (!f) return
    setBusy(true)
    setError('')
    try {
      const up = await uploadResume(f)
      nav(`/today?role=${encodeURIComponent(query || up.role || 'software engineer')}&resume=${up.resumeId}`)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  const loading = at === OWN ? query.length >= 2 && !own : !board
  const headline =
    step === 'field' ? 'What do you want to do?' : step === 'level' ? 'How far along are you?' : step === 'login' ? 'Sign in to see them.' : 'Reach the right person.'
  const ask = step !== 'board'

  function pickField(f: (typeof FIELDS)[number], i: number) {
    setChosen(f.id)
    setAt(i)
    setStep('level')
  }

  function pickLevel(level: LevelPref['level']) {
    const custom = at === OWN && query.length >= 2
    const field = FIELDS.find((f) => f.id === chosen) ?? FIELDS[at] ?? FIELDS[0]
    setPicked(level)
    setLevelPref({ level, remote: false })
    localStorage.setItem(INTENT, JSON.stringify({ field: custom ? 'own' : field.id, level, query: custom ? query : '' }))
    setStep(session ? 'board' : 'login')
  }

  return (
    <section className="mx-auto max-w-6xl px-6 pt-12 sm:pt-16" onMouseEnter={() => setPointed(true)} onMouseLeave={() => setPointed(still)}>
      <h1 key={headline} className="font-serif text-[clamp(2.7rem,7.3vw,5.75rem)] leading-[1.02]">
        {headline.split(' ').map((w, n) => (
          <span key={n}>
            <span className="word">
              <span style={{ '--i': n } as CSSProperties}>{w}</span>
            </span>{' '}
          </span>
        ))}
      </h1>
      <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink-soft">
        {step === 'field'
          ? "We'll find the jobs, and the recruiter to message."
          : step === 'level'
            ? 'The note goes to the person who hires at your level.'
            : step === 'login'
              ? 'The jobs, the recruiter, and the note stay with you.'
              : 'Every job comes with who to message, and what to say.'}
      </p>

      {!ask && (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit(q)
        }}
        className="mt-8 flex h-14 max-w-xl items-center gap-3 rounded-2xl border border-line bg-paper pl-5 pr-2 transition focus-within:border-ink/40"
      >
        <Search className="h-[18px] w-[18px] shrink-0 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search, or paste a job link"
          aria-label="Search, or paste a job link"
          enterKeyHint="search"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-muted"
        />
        <button type="submit" disabled={busy || q.trim().length < 2} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-medium text-cream transition hover:bg-ink/85 disabled:opacity-30">
          {busy && jobLink(q) ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />} {jobLink(q) ? 'Open' : 'Search'}
        </button>
      </form>
      )}

      <div className="mt-9 grid grid-cols-1 items-start gap-x-10 gap-y-10 sm:mt-12 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_33rem] lg:gap-x-16">
        <div className="min-w-0">
          <ul>
            {step === 'login' ? (
              <>
                <li className="line" style={{ '--i': 3 } as CSSProperties}>
                  <p className={`${big} text-ink`}>{at === OWN ? query || 'Your search' : (FIELDS.find((f) => f.id === chosen)?.label ?? field.label)}</p>
                </li>
                <li className="line" style={{ '--i': 4 } as CSSProperties}>
                  <p className={`${big} text-ink`}>{LEVEL_ASK.find((l) => l.id === picked)?.label}</p>
                </li>
              </>
            ) : step === 'level' ? (
              LEVEL_ASK.map((l, i) => (
                  <li key={l.id} className="line" style={{ '--i': i + 3 } as CSSProperties}>
                    <button
                      onMouseEnter={() => canHover && setLevelAt(i)}
                      onFocus={() => setLevelAt(i)}
                      onClick={() => pickLevel(l.id)}
                      className={`${big} group flex items-center text-left outline-none`}
                    >
                      <span className="field" data-on={i === levelAt}>
                        {l.label}
                        <span aria-hidden className="field-fill">
                          {l.label}
                        </span>
                      </span>
                      <ArrowRight className={`ml-[0.3em] h-[0.5em] w-[0.5em] shrink-0 text-ink transition duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${i === levelAt ? 'translate-x-0 opacity-100' : '-translate-x-[0.4em] opacity-0'}`} />
                    </button>
                  </li>
                ))
            ) : FIELDS.map((f, i) => {
              const on = i === at
              return (
                <li key={f.id} className="line" style={{ '--i': i + 3 } as CSSProperties}>
                  <button
                    onMouseEnter={() => canHover && (step === 'board' || step === 'field') && setAt(i)}
                    onFocus={() => setAt(i)}
                    onClick={() => {
                      if (step === 'field') return pickField(f, i)
                      if (step !== 'board') return
                      if (canHover || on) go(f.role)
                      else setAt(i)
                    }}
                    aria-current={on ? 'true' : undefined}
                    className={`${big} group flex items-center text-left outline-none`}
                  >
                    <span className="field" data-on={on}>
                      {f.label}
                      <span aria-hidden className="field-fill">
                        {f.label}
                      </span>
                      {on && !held && board && <span key={at} aria-hidden className="fill-across absolute bottom-[0.02em] left-0 h-[3px] w-full rounded-full bg-sage" style={{ '--wait': `${WAIT}ms` } as CSSProperties} />}
                    </span>
                    <ArrowRight className={`ml-[0.3em] h-[0.5em] w-[0.5em] shrink-0 text-ink transition duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${on ? 'translate-x-0 opacity-100' : '-translate-x-[0.4em] opacity-0'}`} />
                  </button>
                </li>
              )
            })}
            {step !== 'level' && step !== 'login' && <li className="line" style={{ '--i': OWN + 3 } as CSSProperties}>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (step === 'field') {
                    if (query.length < 2) return
                    setChosen('own')
                    setAt(OWN)
                    setStep('level')
                    return
                  }
                  submit(query)
                }}
              >
                <input
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value)
                    setAt(OWN)
                  }}
                  onFocus={() => setAt(OWN)}
                  placeholder={at === OWN ? 'Type a job, or paste a link' : 'Something else'}
                  aria-label="Type any job"
                  enterKeyHint="search"
                  autoComplete="off"
                  spellCheck={false}
                  className={`${big} w-full bg-transparent caret-sage outline-none transition-colors duration-300 placeholder:text-[#3f3f46] hover:placeholder:text-[#5b5b63] ${at === OWN ? 'text-ink' : 'text-[#3f3f46]'}`}
                />
              </form>
            </li>}
          </ul>

          {step === 'login' && (
            <button onClick={() => setStep('field')} className="rise rise-3 mt-6 text-[15px] text-ink-soft underline decoration-line underline-offset-[5px] hover:text-ink">
              Change
            </button>
          )}
          {step === 'board' && <p className="rise rise-3 mt-6 text-[15px] text-muted">
            <button onClick={() => file.current?.click()} disabled={busy} className="inline-flex items-center gap-2 text-ink-soft transition hover:text-ink">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
              <span className="underline decoration-line decoration-1 underline-offset-[5px]">{busy ? 'Reading your resume' : 'Or attach your resume'}</span>
            </button>
            <input ref={file} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            {error && <span className="ml-3 text-red-400">{error}</span>}
          </p>}
        </div>

        <div className="rise rise-2 min-w-0 md:pt-3">
          {ask ? (
            <div className="md:pt-6">
              {step === 'login' ? (
                <LoginForm bare onDone={() => setStep('board')} />
              ) : (
                <>
                  <p className="font-serif text-[clamp(2rem,4vw,3.25rem)] leading-[1.08]">
                    {step === 'level' ? 'So it reaches the right person.' : "We'll find the recruiter."}
                  </p>
                  <p className="mt-4 max-w-md text-[17px] leading-relaxed text-ink-soft">
                    {step === 'level'
                      ? 'A new grad should not write the recruiter who hires seniors.'
                      : 'You pick the work. We put a real person next to the job, and write the note you send.'}
                  </p>
                  <ul key={step === 'level' ? chosen : at} aria-hidden className="jobs mt-8 divide-y divide-line border-t border-line">
                    {(LARPS[(step === 'level' ? chosen : FIELDS[at]?.id) || 'software'] ?? LARPS.software).map((row, n) => (
                      <li key={row.company} className="row-in" style={{ '--i': n } as CSSProperties}>
                        <div className="flex w-full items-center gap-4 py-3.5">
                          <CompanyIcon name={row.company} className="h-11 w-11 rounded-xl" />
                          <span className="job-fade min-w-0 flex-1">
                            <span className="block truncate text-[17px] font-medium leading-snug text-ink">{row.title}</span>
                            <span className="block truncate text-sm text-ink-soft">
                              {row.company} · {row.place}
                            </span>
                          </span>
                          <span className={`job-fade shrink-0 text-sm tabular-nums ${/ago/.test(row.when) && !/d ago/.test(row.when) ? 'text-sage' : 'text-muted'}`}>{row.when}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          ) : (
          <>
          <p className="flex h-8 items-baseline gap-2 text-[15px] tabular-nums text-muted">
            <span key={at === OWN ? 'own' : field.label} className="row-in truncate font-medium capitalize text-ink">
              {field.label}
            </span>
            {data && (
              <span className="shrink-0">
                · <Num v={data.open} /> open ·{' '}
                <span className="text-sage">
                  <Num v={data.new_this_week} /> new
                </span>
              </span>
            )}
          </p>

          <div className="mt-2 min-h-[30.5rem] border-t border-line">
            {loading ? (
              <ul className="divide-y divide-line">
                {Array.from({ length: ROWS }, (_, n) => (
                  <li key={n} className="flex items-center gap-4 py-3.5">
                    <span className="skeleton h-11 w-11 shrink-0 rounded-xl" />
                    <span className="flex-1 space-y-2.5">
                      <span className="skeleton block h-3 w-2/3 rounded-full" />
                      <span className="skeleton block h-2.5 w-1/3 rounded-full" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : at === OWN && !query ? (
              <p className="py-8 text-[17px] text-ink-soft">Type any job. Nurse, analyst, recruiter, anything.</p>
            ) : (
              <ul key={at === OWN ? `own${query}` : at} className="jobs divide-y divide-line">
                {jobs.map((j, n) => {
                  const prior = wrote(j.company, j.job_id)
                  return (
                    <JobRow
                      key={j.job_id}
                      i={n}
                      company={j.company}
                      title={j.title}
                      sub={
                        <>
                          {j.name} · {place(j)}
                          {prior && <span className="text-gold"> · You already wrote {prior.company}</span>}
                        </>
                      }
                      right={<span className={/h ago|just now/.test(ago(j.posted_at)) ? 'text-sage' : ''}>{ago(j.posted_at)}</span>}
                      onClick={() => onOpen(j.job_id)}
                    />
                  )
                })}
                {data && (
                  <li className="row-in" style={{ '--i': jobs.length } as CSSProperties}>
                    <button onClick={() => all(field.role)} className="job group flex h-14 w-full items-center gap-2 text-left text-[15px] font-medium text-ink outline-none">
                      {data.open > 0 ? `See all ${data.open.toLocaleString()}` : 'Nothing open right now. Try another title'}
                      <ArrowRight className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-1" />
                    </button>
                  </li>
                )}
              </ul>
            )}
          </div>
          </>
          )}
        </div>
      </div>
    </section>
  )
}
