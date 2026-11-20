import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, FileUp, Loader2, Paperclip, Search } from 'lucide-react'
import JobPanel from '../components/JobPanel'
import JobRow from '../components/JobRow'
import { LevelQuestion, Narrowing } from '../components/Narrowing'
import { btn } from '../components/ui'
import { brand } from '../lib/companies'
import { LEVELS, ago, api, place, type JobDetail, type JobResult, type Level, type Profile } from '../lib/api'
import { uploadResume } from '../lib/flow'
import { isPro, levelPref, openPaywall, setLevelPref, setSearchContext, usePlan, type LevelPref } from '../lib/plan'
import { DAILY, loadToday, pickToday, storedToday, type TodayState } from '../lib/today'

const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const dateLabel = () => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

/** A resume drop target that is also a button, so it works by tap, click or drag. */
function ResumeDrop({ onFile, busy }: { onFile: (f: File | undefined) => void; busy: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          onFile(e.dataTransfer.files?.[0])
        }}
        disabled={busy}
        className={`group flex w-full items-center gap-4 rounded-2xl border border-dashed px-6 py-7 text-left transition ${over ? 'border-sage bg-sage-soft' : 'border-line bg-paper hover:border-ink/30'}`}
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sand text-ink-soft transition group-hover:text-ink">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileUp className="h-5 w-5" />}
        </span>
        <span>
          <span className="block text-[17px] font-medium text-ink">{busy ? 'Reading your resume…' : 'Drop your resume here'}</span>
          <span className="block text-sm text-muted">or click to choose a PDF. It's read in your browser.</span>
        </span>
      </button>
      <input ref={ref} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
    </>
  )
}

/** A filter at the top of the list. */
const pill = (on: boolean) =>
  `inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium transition ${on ? 'border-ink bg-ink text-cream' : 'border-line text-ink-soft hover:border-ink/40 hover:text-ink'}`

export default function Today() {
  const [params, setParams] = useSearchParams()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [state, setState] = useState<TodayState | null>(null)
  const [phase, setPhase] = useState<'loading' | 'setup' | 'ask' | 'narrow' | 'ready'>('loading')
  const [error, setError] = useState('')
  const [asking, setAsking] = useState<{ role: string; resumeId: number | null } | null>(null)
  const [narrow, setNarrow] = useState<{ role: string; level: Level; remote: boolean; final: number | null } | null>(null)
  const [details, setDetails] = useState<Record<number, JobDetail>>({})
  const [panel, setPanel] = useState<JobResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [role, setRole] = useState('')
  const [uploading, setUploading] = useState(false)
  const [openCount, setOpenCount] = useState(0)
  const pending = useRef<TodayState | null>(null)
  const started = useRef(false)
  const { pro } = usePlan()

  const build = useCallback(async (r: string, pref: LevelPref, resumeId: number | null, animate = true) => {
    setError('')
    if (animate) {
      pending.current = null
      setNarrow({ role: r.trim(), level: pref.level, remote: pref.remote, final: null })
      setPhase('narrow')
    } else setBusy(true)
    try {
      const s = await pickToday({ role: r, level: pref.level, remote: pref.remote, resumeId, pro: isPro() })
      if (animate) {
        pending.current = s
        setNarrow((n) => (n ? { ...n, final: s.picks.length } : n))
      } else {
        setState(s)
        setPhase('ready')
      }
    } catch (e) {
      setNarrow(null)
      setError((e as Error).message)
      setPhase(loadToday() ? 'ready' : 'setup')
    } finally {
      setBusy(false)
    }
  }, [])

  const finishNarrowing = useCallback(() => {
    if (pending.current) setState(pending.current)
    pending.current = null
    setNarrow(null)
    setPhase('ready')
  }, [])

  /** Ask the one question if we never have, then pick. */
  const start = useCallback(
    (r: string, resumeId: number | null) => {
      if (r.trim().length < 2) return
      const pref = levelPref()
      if (!pref) {
        setAsking({ role: r.trim(), resumeId })
        setPhase('ask')
      } else build(r, pref, resumeId)
    },
    [build],
  )

  useEffect(() => {
    if (started.current) return
    started.current = true
    api.pulse().then((p) => setOpenCount(p.open_jobs)).catch(() => {})
    api
      .profile()
      .then((p) => {
        setProfile(p)
        const asked = params.get('role')
        const resumeId = Number(params.get('resume')) || p.resume?.resume_id || null
        const today = loadToday()
        if (asked) {
          setParams({}, { replace: true })
          if (today && today.role.toLowerCase() === asked.trim().toLowerCase() && today.resumeId === resumeId) {
            setState(today)
            setPhase('ready')
          } else start(asked, resumeId)
        } else if (today) {
          setState(today)
          setPhase('ready')
        } else {
          // A new day: same role as yesterday, ten new jobs.
          const prev = storedToday()
          const pref = levelPref()
          if (prev?.role && pref) build(prev.role, pref, resumeId)
          else setPhase('setup')
        }
      })
      .catch((e) => {
        setError((e as Error).message)
        setPhase('setup')
      })
  }, [params, setParams, start, build])

  // Who to message at each of the ten, and whether you already have.
  useEffect(() => {
    if (!state) return
    setRole(state.role)
    setSearchContext({ role: state.role, jobs: state.matched, fresh: state.held })
    for (const p of state.picks)
      api
        .job(p.job_id)
        .then((d) => setDetails((m) => ({ ...m, [p.job_id]: d })))
        .catch(() => {})
  }, [state])

  // Going Pro mid-day puts today's postings into today's ten.
  useEffect(() => {
    if (pro && state && !state.pro && phase === 'ready') build(state.role, { level: state.level === 'junior' || state.level === 'staff' ? 'any' : state.level, remote: state.remote }, state.resumeId, false)
  }, [pro, state, phase, build])

  async function onFile(file: File | undefined) {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const up = await uploadResume(file)
      setProfile(await api.profile())
      start(role.trim() || state?.role || up.role || 'software engineer', up.resumeId)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setUploading(false)
    }
  }

  function answer(p: LevelPref) {
    setLevelPref(p)
    const a = asking
    setAsking(null)
    if (a) build(a.role, p, a.resumeId)
  }

  function closePanel() {
    const id = panel?.job_id
    setPanel(null)
    if (id)
      api
        .job(id)
        .then((d) => setDetails((m) => ({ ...m, [id]: d })))
        .catch(() => {})
  }

  const picks = state?.picks ?? []
  const isDone = (id: number) => !!details[id]?.messages.some((m) => m.status !== 'draft')
  const doneCount = picks.filter((p) => isDone(p.job_id)).length
  const allDone = picks.length > 0 && doneCount === picks.length
  const resumeId = profile?.resume?.resume_id ?? null

  if (phase === 'loading')
    return (
      <div className="mx-auto max-w-3xl space-y-3 px-6 pt-16">
        <div className="skeleton h-14 w-2/3 rounded-xl" />
        <div className="skeleton mt-8 h-16 rounded-2xl" />
        <div className="skeleton h-16 rounded-2xl" />
        <div className="skeleton h-16 rounded-2xl" />
      </div>
    )

  if (phase === 'ask' && asking)
    return (
      <div className="px-6 pt-10">
        <LevelQuestion role={asking.role} open={openCount} onPick={answer} />
      </div>
    )

  if (phase === 'narrow' && narrow)
    return (
      <div className="px-6 pt-10">
        <Narrowing open={openCount} role={narrow.role} level={narrow.level} remote={narrow.remote} final={narrow.final} onDone={finishNarrowing} />
      </div>
    )

  if (phase === 'setup' || !state)
    return (
      <div className="mx-auto max-w-2xl px-6 pb-10 pt-20 sm:pt-24">
        <p className="rise text-sm text-muted">{dateLabel()}</p>
        <h1 className="rise mt-2 font-serif text-5xl leading-[1.02] sm:text-6xl">
          Ten jobs a day. <em>Picked for you.</em>
        </h1>
        <p className="rise rise-1 mt-5 text-[17px] leading-relaxed text-ink-soft">Give us your resume or a job title. That's all we need.</p>

        <div className="rise rise-2 mt-9">
          <ResumeDrop onFile={onFile} busy={uploading} />
          <div className="my-5 flex items-center gap-4 text-xs text-muted">
            <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              start(role, resumeId)
            }}
            className="flex h-14 items-center gap-2 rounded-xl border border-line bg-paper pl-5 pr-2 transition focus-within:border-ink/30 focus-within:ring-4 focus-within:ring-ink/5"
          >
            <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Type a job, like software engineer" aria-label="Job title" className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted" />
            <button type="submit" disabled={role.trim().length < 2} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-ink px-4 text-sm font-medium text-cream transition hover:bg-ink/85 disabled:opacity-40">
              Get my ten <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
          {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        </div>
      </div>
    )

  /** A filter changed: same job title, a new ten, without leaving the page. */
  function refine(next: LevelPref) {
    if (!state) return
    setLevelPref(next)
    build(role.trim() || state.role, next, resumeId, false)
  }
  const current: LevelPref = { level: state.level === 'junior' || state.level === 'staff' ? 'any' : state.level, remote: state.remote }

  return (
    <div className="mx-auto max-w-3xl px-6 pb-10 pt-14 sm:pt-16">
      <p className="rise text-sm text-muted">{dateLabel()}</p>
      <h1 className="rise mt-2 font-serif text-5xl leading-[1.02] sm:text-6xl">
        {picks.length === 0 ? 'Nothing new today.' : allDone ? `All ${NUMBER[picks.length] ?? picks.length}. See you tomorrow.` : `Your ${NUMBER[picks.length] ?? picks.length} for today.`}
      </h1>

      {/* search */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          start(role, resumeId)
        }}
        className="rise rise-1 mt-8 flex h-14 items-center gap-3 rounded-2xl border border-line bg-paper pl-5 pr-2 transition focus-within:border-ink/40"
      >
        <Search className="h-[18px] w-[18px] shrink-0 text-muted" />
        <input
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="Type or paste any job title"
          aria-label="Job title"
          enterKeyHint="search"
          className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-muted"
        />
        <button type="submit" disabled={role.trim().length < 2 || role.trim().toLowerCase() === state.role.toLowerCase()} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-medium text-cream transition hover:bg-ink/85 disabled:opacity-0">
          Search <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </form>

      {/* filters */}
      <div className="rise rise-2 mt-3 flex flex-wrap items-center gap-2">
        {LEVELS.map((l) => (
          <button key={l.id} onClick={() => refine({ ...current, level: l.id as LevelPref['level'] })} aria-pressed={current.level === l.id} className={pill(current.level === l.id)}>
            {l.label}
          </button>
        ))}
        <button onClick={() => refine({ ...current, remote: !current.remote })} aria-pressed={current.remote} className={pill(current.remote)}>
          Remote
        </button>
        <label className="ml-auto inline-flex h-9 max-w-full cursor-pointer items-center gap-2 text-sm text-ink-soft transition hover:text-ink">
          {uploading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Paperclip className="h-4 w-4 shrink-0" />}
          <span className="max-w-28 truncate">{uploading ? 'Reading your resume' : profile?.resume ? profile.resume.file_name : 'Add my resume'}</span>
          <input type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      </div>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

      {picks.length === 0 && <p className="mt-10 text-[17px] leading-relaxed text-ink-soft">No {state.role} jobs fit right now. Try a wider title or another level.</p>}

      {picks.length > 0 && (
        <div className="rise rise-2 mt-10 flex items-center gap-4">
          <div className="flex flex-1 gap-1.5" aria-hidden>
            {picks.map((p) => (
              <span key={p.job_id} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${isDone(p.job_id) ? 'bg-sage' : 'bg-line'}`} />
            ))}
          </div>
          <p className="shrink-0 text-sm tabular-nums text-ink-soft">
            <span className="text-ink">{doneCount}</span> of {picks.length} messaged
          </p>
        </div>
      )}

      {allDone && (
        <p className="rise mt-6 flex items-center gap-3 text-[15px] text-ink">
          <span className="burst pop grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sage text-cream">
            <Check className="h-4 w-4" />
          </span>
          <span className="flex-1">New ones land here in the morning.</span>
          <Link to="/pipeline" className={btn.ghost}>
            Pipeline <ArrowRight className="h-4 w-4" />
          </Link>
        </p>
      )}

      <ul key={`${state.role}${state.level}${state.remote}`} className={`jobs mt-4 divide-y divide-line border-y border-line transition-opacity duration-300 ${busy ? 'pointer-events-none opacity-40' : ''} ${picks.length ? '' : 'hidden'}`}>
        {picks.map((j, i) => (
          <JobRow
            key={j.job_id}
            i={i}
            company={j.company}
            title={j.title}
            sub={`${brand(j.company)} · ${place(j)}`}
            right={
              <>
                {state.usedResume && <span className="hidden sm:inline">{Math.round(j.score)}% fit · </span>}
                {ago(j.posted_at)}
              </>
            }
            done={isDone(j.job_id)}
            onClick={() => setPanel(j)}
          />
        ))}
      </ul>

      {!pro && state.held > 0 && (
        <button onClick={() => openPaywall('fresh')} className="group mt-5 flex w-full items-center gap-3 text-left text-sm text-ink-soft">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
          <span className="flex-1">
            <span className="font-medium text-gold">
              {state.held} more {state.held === 1 ? 'was' : 'were'} posted today.
            </span>{' '}
            Pro shows them the day they go up.
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-gold" />
        </button>
      )}

      {picks.length > 0 && (
        <p className="mt-5 text-sm text-muted">
          {picks.length < DAILY ? `Only ${picks.length} fit today. ` : 'Want more than ten? '}
          <Link to={`/find?role=${encodeURIComponent(state.role)}`} className="text-ink-soft underline decoration-1 underline-offset-4 hover:text-ink">
            {picks.length < DAILY ? 'Search a wider title' : state.matched >= 100 ? 'See every match' : `See all ${state.matched}`}
          </Link>
        </p>
      )}

      {panel && <JobPanel jobId={panel.job_id} score={state.usedResume ? panel.score : undefined} matched={panel.matched} profile={profile} onClose={closePanel} />}
    </div>
  )
}
