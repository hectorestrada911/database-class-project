import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, FileUp, Loader2, Paperclip, Search } from 'lucide-react'
import JobPanel from '../components/JobPanel'
import JobRow from '../components/JobRow'
import { LevelQuestion, Narrowing } from '../components/Narrowing'
import { btn } from '../components/ui'
import { brand } from '../lib/companies'
import { useWrote } from '../lib/wrote'
import { AGES, LEVELS, ago, ai, api, place, type JobResult, type Level, type MessageStats, type Profile } from '../lib/api'
import { uploadResume } from '../lib/flow'
import { isPro, levelPref, openPaywall, setLevelPref, setSearchContext, usePlan, type LevelPref } from '../lib/plan'
import { IMPORTANT_QUERY, PICK_VERSION, dayKey, loadToday, nudgeHidden, pickToday, snoozeNudge, storedToday, type TodayState } from '../lib/today'
import { asRow, catalogLink, jobLink } from '../lib/link'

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
  const wrote = useWrote()
  const [params, setParams] = useSearchParams()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [state, setState] = useState<TodayState | null>(null)
  const [phase, setPhase] = useState<'loading' | 'setup' | 'ask' | 'narrow' | 'ready'>('loading')
  const [error, setError] = useState('')
  const [asking, setAsking] = useState<{ role: string; resumeId: number | null } | null>(null)
  const [narrow, setNarrow] = useState<{ role: string; level: Level; remote: boolean; final: number | null } | null>(null)
  const [doneIds, setDoneIds] = useState<Set<number>>(new Set())
  const [panel, setPanel] = useState<JobResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [role, setRole] = useState('')
  const [maxAge, setMaxAge] = useState(180)
  const [where, setWhere] = useState('')
  const windowRef = useRef({ maxAge: 180, location: '' })
  const [uploading, setUploading] = useState(false)
  const [web, setWeb] = useState(false)
  const [stats, setStats] = useState<MessageStats | null>(null)
  const [snoozed, setSnoozed] = useState<number[]>([])
  const webFor = useRef('')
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
      const w = windowRef.current
      const s = await pickToday({ role: r, level: pref.level, remote: pref.remote, resumeId, pro: isPro(), maxAge: w.maxAge, location: w.location })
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
    async (r: string, resumeId: number | null) => {
      const list = catalogLink(r)
      if (list) {
        const pref: LevelPref = { level: list.level === 'intern' ? 'intern' : 'new_grad', remote: levelPref()?.remote ?? false }
        setLevelPref(pref)
        setRole(list.role)
        build(list.role, pref, resumeId)
        return
      }
      const link = jobLink(r)
      if (link) {
        setBusy(true)
        setError('')
        try {
          setPanel(asRow(await ai.importJob(link)))
          setRole('')
        } catch (e) {
          setError((e as Error).message)
        } finally {
          setBusy(false)
        }
        return
      }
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
    const id = Number(params.get('open'))
    if (!id) return
    let live = true
    api
      .job(id)
      .then((d) => {
        if (!live) return
        setPanel(asRow(d.job))
        setParams(
          (p) => {
            const n = new URLSearchParams(p)
            n.delete('open')
            return n
          },
          { replace: true },
        )
      })
      .catch((e) => live && setError((e as Error).message))
    return () => {
      live = false
    }
  }, [params, setParams])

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
          const prev = storedToday()
          const pref = levelPref()
          // A saved narrow search stays narrow. A new picker starts from every important software role.
          if (pref && (!prev || prev.pickVersion !== PICK_VERSION)) {
            windowRef.current = { maxAge: 180, location: '' }
            setMaxAge(180)
            setWhere('')
            setRole('')
            build(IMPORTANT_QUERY, pref, resumeId)
          } else if (prev?.role && pref) build(prev.role, pref, resumeId)
          else setPhase('setup')
        }
      })
      .catch((e) => {
        setError((e as Error).message)
        setPhase('setup')
      })
  }, [params, setParams, start, build])

  useEffect(() => {
    if (phase !== 'ready') return
    api.messageStats().then(setStats).catch(() => {})
  }, [phase, panel])

  // One web search per role and level each day. The list is already on screen; new postings join it when the search finishes.
  useEffect(() => {
    if (phase !== 'ready' || !state || state.role === IMPORTANT_QUERY) return
    const id = `${state.role}|${state.level}`
    const stamp = `leadline.web.${dayKey()}.${id}`
    if (webFor.current === id || localStorage.getItem(stamp)) return
    webFor.current = id
    const snapshot = state
    setWeb(true)
    ai.discover(snapshot.role, snapshot.level)
      .then(async () => {
        localStorage.setItem(stamp, '1')
        const next = await pickToday({ role: snapshot.role, level: snapshot.level, remote: snapshot.remote, resumeId: snapshot.resumeId, pro: isPro(), maxAge: snapshot.maxAge, location: snapshot.location })
        setState(next)
      })
      .catch((e) => {
        webFor.current = ''
        const m = (e as Error).message
        setError(/credit|quota|billing/i.test(m) ? 'The web search needs credits on this key. The jobs already here stay.' : m)
      })
      .finally(() => setWeb(false))
  }, [phase, state])

  // Who to message at each job, and whether you already have.
  useEffect(() => {
    if (!state) return
    setRole(state.role === IMPORTANT_QUERY ? '' : state.role)
    setSearchContext({ role: state.role === IMPORTANT_QUERY ? 'software' : state.role, jobs: state.matched, fresh: state.held })
  }, [state])

  useEffect(() => {
    if (phase !== 'ready') return
    api
      .pipeline()
      .then((p) => setDoneIds(new Set(p.jobs.filter((j) => j.messages > 0).map((j) => j.job_id))))
      .catch(() => {})
  }, [phase, panel])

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
    setPanel(null)
  }

  const picks = state?.picks ?? []
  const isDone = (id: number) => doneIds.has(id)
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
        {panel && <JobPanel jobId={panel.job_id} matched={panel.matched} profile={profile} onClose={closePanel} />}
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
          Message my daily 10.
        </h1>
        <p className="rise rise-1 mt-5 text-[17px] leading-relaxed text-ink-soft">Pick a field. Each role comes with the recruiter, and a note that asks for a referral.</p>
        <div className="rise rise-1 mt-6 flex flex-wrap gap-2">
          {['Software', 'Python', 'Data', 'Product', 'Design', 'Healthcare', 'Finance', 'Marketing'].map(field => (
            <button key={field} type="button" onClick={() => start(field, resumeId)} className={pill(false)}>
              {field}
            </button>
          ))}
        </div>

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
            <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Type a job, or paste its link" aria-label="Job title or link" className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted" />
            <button type="submit" disabled={busy || role.trim().length < 2} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-ink px-4 text-sm font-medium text-cream transition hover:bg-ink/85 disabled:opacity-40">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />} {jobLink(role) ? 'Open' : 'Message my daily 10'}
            </button>
          </form>
          {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        </div>
        {panel && <JobPanel jobId={panel.job_id} score={state?.usedResume ? panel.score : undefined} matched={panel.matched} profile={profile} onClose={closePanel} />}
      </div>
    )

  /** A filter changed: same job title, a new list, without leaving the page. */
  function refine(next: LevelPref, window?: { maxAge?: number; location?: string }) {
    if (!state) return
    setLevelPref(next)
    const w = { maxAge: window?.maxAge ?? maxAge, location: window?.location ?? where }
    windowRef.current = w
    setMaxAge(w.maxAge)
    setWhere(w.location)
    build(role.trim() || state.role, next, resumeId, false)
  }
  const current: LevelPref = { level: state.level === 'junior' || state.level === 'staff' ? 'any' : state.level, remote: state.remote }
  const ageLabel = AGES.find((a) => a.d === (state.maxAge || 180))?.label ?? '6 months'
  const levelLabel = LEVELS.find((l) => l.id === current.level)?.label ?? 'Any level'

  /** The next role not yet messaged, so sending one leads straight into another. */
  function nextJob() {
    const at = picks.findIndex((p) => p.job_id === panel?.job_id)
    const rest = [...picks.slice(at + 1), ...picks.slice(0, Math.max(0, at))]
    setPanel(rest.find((p) => !isDone(p.job_id) && p.job_id !== panel?.job_id) ?? null)
  }

  return (
    <div className="mx-auto max-w-3xl px-6 pb-10 pt-14 sm:pt-16">
      <p className="rise text-sm text-muted">{dateLabel()}</p>
      <h1 className="rise mt-2 font-serif text-5xl leading-[1.02] sm:text-6xl">
        {picks.length === 0 ? 'Nothing matches.' : allDone ? `All ${picks.length}. See you tomorrow.` : `${picks.length} ${picks.length === 1 ? 'role' : 'roles'}.`}
      </h1>
      <p className="rise rise-1 mt-3 text-[17px] text-ink-soft">
        {state.role === IMPORTANT_QUERY ? 'Software, backend, frontend, and forward deployed' : state.role}. {levelLabel}. {ageLabel === 'Today' ? 'Posted today' : ageLabel === '6 months' ? 'Last 6 months' : `Last ${ageLabel}`}. {state.location || 'Anywhere in the US'}.
      </p>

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
          placeholder={role ? 'Type a title, or paste a job link' : 'All important roles'}
          aria-label="Job title or link"
          enterKeyHint="search"
          className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-muted"
        />
        <button type="submit" disabled={busy || (!jobLink(role) && (role.trim().length < 2 || role.trim().toLowerCase() === state.role.toLowerCase()))} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-medium text-cream transition hover:bg-ink/85 disabled:opacity-0">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />} {jobLink(role) ? 'Open' : 'Search'}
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
        {AGES.map((a) => (
          <button key={a.d} onClick={() => refine(current, { maxAge: a.d })} aria-pressed={(state.maxAge || 180) === a.d} className={pill((state.maxAge || 180) === a.d)}>
            {a.label}
          </button>
        ))}
        <input
          value={where}
          onChange={(e) => setWhere(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              refine(current, { location: where })
            }
          }}
          placeholder="City"
          aria-label="City"
          className="h-9 w-28 rounded-full border border-line bg-transparent px-3.5 text-sm text-ink outline-none placeholder:text-muted focus:border-ink/40"
        />
        <label className="ml-auto inline-flex h-9 max-w-full cursor-pointer items-center gap-2 text-sm text-ink-soft transition hover:text-ink">
          {uploading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Paperclip className="h-4 w-4 shrink-0" />}
          <span className="max-w-28 truncate">{uploading ? 'Reading your resume' : profile?.resume ? profile.resume.file_name : 'Add my resume'}</span>
          <input type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      </div>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

      {(stats?.waiting ?? [])
        .filter((w) => !snoozed.includes(w.message_id) && !nudgeHidden(w.message_id))
        .map((w) => {
          const days = Math.max(1, Math.round((Date.now() - new Date(w.sent_at).getTime()) / 864e5))
          const who = w.name?.split(/\s+/)[0] || 'Someone'
          return (
            <div key={w.message_id} className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-5 text-[15px]">
              <p className="min-w-0 flex-1 text-ink-soft">
                <span className="text-ink">{who}</span> at {w.company}. {w.kind ? `${w.kind}, ` : ''}
                {days} {days === 1 ? 'day' : 'days'}.
              </p>
              <button
                onClick={() =>
                  api.setMessageStatus(w.message_id, 'replied').then(() => api.messageStats().then(setStats).catch(() => {}))
                }
                className="font-medium text-sage"
              >
                They replied
              </button>
              <button
                onClick={() => {
                  snoozeNudge(w.message_id)
                  setSnoozed((ids) => [...ids, w.message_id])
                }}
                className="text-muted"
              >
                Not yet
              </button>
            </div>
          )
        })}

      {picks.length === 0 && (
        <p className="mt-10 text-[17px] leading-relaxed text-ink-soft">
          No {current.remote ? 'remote ' : ''}
          {state.role === IMPORTANT_QUERY ? 'software' : state.role} roles {state.location ? `in ${state.location} ` : ''}
          {ageLabel === 'Today' ? 'were posted today' : ageLabel === '6 months' ? 'are in the last 6 months' : `are in the last ${ageLabel}`}. Turn off a filter to see the rest.
        </p>
      )}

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
        {picks.map((j, i) => {
          const prior = wrote(j.company, j.job_id)
          return (
          <JobRow
            key={j.job_id}
            i={i}
            company={j.company}
            title={j.title}
            sub={
              <>
                {brand(j.company)} · {place(j)}
                {prior && !isDone(j.job_id) && <span className="text-gold"> · You already wrote {prior.company}</span>}
              </>
            }
            right={
              <>
                {state.usedResume && <span className="hidden sm:inline">{Math.round(j.score)}% fit · </span>}
                {ago(j.posted_at)}
              </>
            }
            done={isDone(j.job_id)}
            onClick={() => setPanel(j)}
          />
          )
        })}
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

      {web && <p className="mt-5 text-sm text-muted">Searching the web for more.</p>}
      {!web && picks.length >= 3000 && <p className="mt-5 text-sm text-muted">The first 3,000. A tighter title shows the rest.</p>}

      {panel && <JobPanel jobId={panel.job_id} score={state.usedResume ? panel.score : undefined} matched={panel.matched} profile={profile} onClose={closePanel} onNext={nextJob} />}
    </div>
  )
}
