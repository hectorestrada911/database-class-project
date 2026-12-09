import { useCallback, useEffect, useRef, useState } from 'react'
import { skillLabel } from '../lib/skills'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, Globe, Loader2, Paperclip, Search, Sparkles } from 'lucide-react'
import JobPanel from '../components/JobPanel'
import JobRow from '../components/JobRow'
import { LevelQuestion, Narrowing } from '../components/Narrowing'
import { AGES, LEVELS, ago, ai, api, place, type JobResult, type Level, type Profile, type SearchResponse } from '../lib/api'
import { brand } from '../lib/companies'
import { useWrote } from '../lib/wrote'
import { lastSearch, uploadResume } from '../lib/flow'
import { asRow, catalogLink, jobLink } from '../lib/link'
import { onePosting, searchRole } from '../lib/today'
import {
  FREE_NOTES,
  FRESH_HOURS,
  PRO_PRICE,
  OPEN_ACCESS,
  TESTING,
  hintSeen,
  levelPref,
  markHintSeen,
  openPaywall,
  setLevelPref,
  setSearchContext,
  usePlan,
  type LevelPref,
} from '../lib/plan'

type SearchOpts = { role: string; resumeId: number | null; level: Level; remoteOnly: boolean; maxAge: number; location: string }

/** Today's roles on the Free plan, held until tomorrow. */
function FreshLock({ jobs, role }: { jobs: JobResult[]; role: string }) {
  return (
    <button onClick={() => openPaywall('fresh')} className="group mt-5 flex w-full items-center gap-3 text-left text-sm text-ink-soft">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
      <span className="flex-1">
        <span className="font-medium text-gold">
          {jobs.length} {role} {jobs.length === 1 ? 'role was' : 'roles were'} posted today.
        </span>{' '}
        Pro shows them now.
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-gold" />
    </button>
  )
}

/** One line for the free notes. Hidden while every note is open for testing. */
function NotesLine({ jobs, role }: { jobs: number; role: string }) {
  const { pro, left } = usePlan()
  if (pro || OPEN_ACCESS || TESTING) return null
  const rest = Math.max(0, jobs - FREE_NOTES)
  return (
    <p className="mt-5 text-sm text-muted">
      {left > 0 ? `${left} of ${FREE_NOTES} notes left.` : rest > 0 ? `${rest} more ${role} notes are written.` : 'Notes are written for every job.'}{' '}
      <button onClick={() => openPaywall('notes')} className="text-ink-soft underline decoration-1 underline-offset-4 hover:text-ink">
        Pro is {PRO_PRICE} a month
      </button>
    </p>
  )
}

function WebSearchCard({ role, level, onDone }: { role: string; level: Level; onDone: () => void }) {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const { pro } = usePlan()

  useEffect(() => {
    ai.health().then((h) => setEnabled(h.openai))
  }, [])

  const open = pro || OPEN_ACCESS || TESTING

  async function go() {
    if (!open) return openPaywall('web')
    setBusy(true)
    setNote('')
    try {
      const r = await ai.discover(role, level)
      setNote(
        r.inserted
          ? `Added ${r.inserted} new ${r.inserted === 1 ? 'posting' : 'postings'} from ${r.companies} ${r.companies === 1 ? 'company' : 'companies'}. ${r.suggested - r.verified} dead links were thrown out.`
          : `Checked ${r.suggested} links. Nothing new that we don't already have.`,
      )
      onDone()
    } catch (e) {
      setNote((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-10 border-t border-line pt-8">
      <p className="flex items-center gap-2 text-[15px] text-ink-soft">
        <Sparkles className="h-4 w-4 text-sage" /> Past the boards we already have. Up to 20 “{role}” roles from the last 30 days. Every link is opened before it is saved.
      </p>
      <button onClick={go} disabled={busy || (open && enabled === false)} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-ink px-5 text-[15px] font-medium text-cream transition hover:bg-ink/85 disabled:opacity-40">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
        {busy ? 'Searching' : 'Find more on the web'}
        {!open && <span className="text-xs text-cream/60">Pro</span>}
      </button>
      {open && enabled === false && <p className="mt-3 text-sm text-muted">Add OPENAI_API_KEY to .env to turn this on.</p>}
      {note && <p className="mt-3 text-[15px] text-ink-soft">{note}</p>}
    </div>
  )
}

const pill = (on: boolean) =>
  `inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium transition ${on ? 'border-ink bg-ink text-cream' : 'border-line text-ink-soft hover:border-ink/40 hover:text-ink'}`

export default function Finder() {
  const wrote = useWrote()
  const [params, setParams] = useSearchParams()
  const [role, setRole] = useState(params.get('role') || '')
  const [level, setLevel] = useState<Level>('any')
  const [remoteOnly, setRemoteOnly] = useState(false)
  const [maxAge, setMaxAge] = useState(180)
  const [where, setWhere] = useState('')
  const [useResume, setUseResume] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [data, setData] = useState<SearchResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [openJob, setOpenJob] = useState<JobResult | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const started = useRef(false)
  const [hint, setHint] = useState(() => !hintSeen())
  const { pro } = usePlan()
  const [openCount, setOpenCount] = useState(0)
  const [asking, setAsking] = useState<SearchOpts | null>(null)
  const [narrow, setNarrow] = useState<{ role: string; level: Level; remote: boolean; final: number | null } | null>(null)
  const pending = useRef<SearchResponse | null>(null)

  useEffect(() => {
    api.pulse().then((p) => setOpenCount(p.open_jobs)).catch(() => {})
  }, [])

  const fresh = data ? data.results.filter((r) => r.hours_ago < FRESH_HOURS) : []
  const showFresh = pro || OPEN_ACCESS || TESTING
  const locked = showFresh ? [] : fresh
  const visible = onePosting(data ? (showFresh ? data.results : data.results.filter((r) => r.hours_ago >= FRESH_HOURS)) : [])

  useEffect(() => {
    if (data) setSearchContext({ role: data.search.role_query, jobs: data.results.length, fresh: data.results.filter((r) => r.hours_ago < FRESH_HOURS).length })
  }, [data])

  const open = (j: JobResult) => {
    setOpenJob(j)
    if (hint) {
      markHintSeen()
      setHint(false)
    }
  }

  const run = useCallback(
    async (o: SearchOpts, animate = false) => {
      if (o.role.trim().length < 2) return
      setLoading(true)
      setError('')
      if (animate) {
        pending.current = null
        setOpenJob(null)
        setNarrow({ role: o.role.trim(), level: o.level, remote: o.remoteOnly, final: null })
      }
      try {
        const res = await api.search({ role: searchRole(o.role, o.level), resumeId: o.resumeId, level: o.level, remoteOnly: o.remoteOnly, maxAgeDays: o.maxAge, location: o.location })
        lastSearch.set(res.search.search_id)
        setParams({ role: o.role }, { replace: true })
        if (animate) {
          pending.current = res
          setNarrow((n) => (n ? { ...n, final: res.results.length } : n))
        } else setData(res)
      } catch (e) {
        setNarrow(null)
        setError((e as Error).message)
      } finally {
        setLoading(false)
      }
    },
    [setParams],
  )

  const finishNarrowing = useCallback(() => {
    if (pending.current) setData(pending.current)
    pending.current = null
    setNarrow(null)
  }, [])

  /** A new role search: ask the one question if we haven't, then narrow. */
  const begin = useCallback(
    (o: SearchOpts) => {
      if (o.role.trim().length < 2) return
      if (!levelPref()) return setAsking(o)
      run(o, true)
    },
    [run],
  )

  function answer(p: LevelPref) {
    setLevelPref(p)
    setLevel(p.level)
    setRemoteOnly(p.remote)
    const o = asking
    setAsking(null)
    if (o) run({ ...o, level: p.level, remoteOnly: p.remote }, true)
  }

  useEffect(() => {
    if (started.current) return
    started.current = true
    api
      .profile()
      .then((p) => {
        setProfile(p)
        const initial = params.get('role')
        if (initial) {
          const pref = levelPref()
          const lv: Level = pref ? pref.level : p.grad_year && p.grad_year >= new Date().getFullYear() ? 'new_grad' : 'any'
          const remote = pref?.remote ?? false
          setLevel(lv)
          setRemoteOnly(remote)
          begin({ role: initial, resumeId: p.resume?.resume_id ?? null, level: lv, remoteOnly: remote, maxAge: 180, location: '' })
        } else {
          const prev = lastSearch.get()
          if (prev)
            api
              .getSearch(prev)
              .then((r) => {
                setData(r)
                setRole(r.search.role_query)
                setLevel(r.search.level_filter)
                setRemoteOnly(r.search.remote_only)
                setMaxAge(r.search.max_age_days)
              })
              .catch(() => {})
        }
      })
      .catch((e) => setError((e as Error).message))
  }, [params, begin])

  async function onFile(file: File | undefined) {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const up = await uploadResume(file)
      const p = await api.profile()
      setProfile(p)
      setUseResume(true)
      const r = role.trim() || up.role || 'software engineer'
      setRole(r)
      begin({ role: r, resumeId: up.resumeId, level, remoteOnly, maxAge, location: where })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setUploading(false)
    }
  }

  const search = (patch: Partial<{ level: Level; remoteOnly: boolean; maxAge: number; useResume: boolean; location: string }> = {}, newRole = false) => {
    const list = newRole ? catalogLink(role) : null
    if (list) {
      const lv = list.level === 'intern' ? 'intern' : 'new_grad'
      setRole(list.role)
      setLevel(lv)
      setLevelPref({ level: lv, remote: remoteOnly })
      begin({ role: list.role, resumeId: useResume ? (profile?.resume?.resume_id ?? null) : null, level: lv, remoteOnly, maxAge, location: where })
      return
    }
    const link = newRole ? jobLink(role) : null
    if (link) {
      setLoading(true)
      setError('')
      ai.importJob(link)
        .then((j) => {
          setOpenJob(asRow(j))
          setRole('')
        })
        .catch((e) => setError((e as Error).message))
        .finally(() => setLoading(false))
      return
    }
    const next = { level, remoteOnly, maxAge, useResume, location: where, ...patch }
    if (patch.level !== undefined || patch.remoteOnly !== undefined) {
      const lv = next.level === 'junior' || next.level === 'staff' ? 'any' : next.level
      setLevelPref({ level: lv, remote: next.remoteOnly })
    }
    const o = { role, resumeId: next.useResume ? (profile?.resume?.resume_id ?? null) : null, level: next.level, remoteOnly: next.remoteOnly, maxAge: next.maxAge, location: next.location }
    if (newRole) begin(o)
    else run(o)
  }

  const markSaved = (jobId: number, saved: boolean) =>
    setData((d) => (d ? { ...d, results: d.results.map((r) => (r.job_id === jobId ? { ...r, saved } : r)) } : d))

  return (
    <div className="mx-auto max-w-3xl px-6 pb-16 pt-14 sm:pt-16">
      <h1 className="rise font-serif text-5xl leading-[1.02] sm:text-6xl">
        {data ? (
          <>
            {visible.length || data.results.length} <em>{(visible.length || data.results.length) === 1 ? 'role' : 'roles'}.</em>
          </>
        ) : (
          <>
            Search <em>every role.</em>
          </>
        )}
      </h1>
      {data && <p className="rise rise-1 mt-4 text-[17px] text-ink-soft">For {data.search.role_query}. Open one. The note is written.</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          search({}, true)
        }}
        className="rise rise-1 mt-8 flex h-14 items-center gap-3 rounded-2xl border border-line bg-paper pl-5 pr-2 transition focus-within:border-ink/40"
      >
        <Search className="h-[18px] w-[18px] shrink-0 text-muted" />
        <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Search, or paste a job link" aria-label="Role or job link" enterKeyHint="search" className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-muted" />
        <button type="submit" disabled={loading || role.trim().length < 2} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-medium text-cream transition hover:bg-ink/85 disabled:opacity-30">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />} {jobLink(role) ? 'Open' : 'Search'}
        </button>
      </form>

      <div className="rise rise-2 mt-3 flex flex-wrap items-center gap-2">
        {LEVELS.map((l) => (
          <button
            key={l.id}
            aria-pressed={level === l.id}
            onClick={() => {
              setLevel(l.id)
              if (data) search({ level: l.id })
            }}
            className={pill(level === l.id)}
          >
            {l.label}
          </button>
        ))}
        <button
          aria-pressed={remoteOnly}
          onClick={() => {
            setRemoteOnly(!remoteOnly)
            if (data) search({ remoteOnly: !remoteOnly })
          }}
          className={pill(remoteOnly)}
        >
          Remote
        </button>
        {AGES.map((a) => (
          <button
            key={a.d}
            aria-pressed={maxAge === a.d}
            onClick={() => {
              setMaxAge(a.d)
              if (data) search({ maxAge: a.d })
            }}
            className={pill(maxAge === a.d)}
          >
            {a.label}
          </button>
        ))}
        <input
          value={where}
          onChange={(e) => setWhere(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              setWhere(e.currentTarget.value)
              if (data) search({ location: e.currentTarget.value })
            }
          }}
          placeholder="City"
          aria-label="City"
          className="h-9 w-28 rounded-full border border-line bg-transparent px-3.5 text-sm text-ink outline-none placeholder:text-muted focus:border-ink/40"
        />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="ml-auto inline-flex h-9 max-w-full items-center gap-2 text-sm text-ink-soft transition hover:text-ink">
          {uploading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Paperclip className="h-4 w-4 shrink-0" />}
          <span className="max-w-28 truncate">{uploading ? 'Reading' : profile?.resume ? profile.resume.file_name : 'Add my resume'}</span>
        </button>
        <input ref={fileRef} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

      <div className="mt-10">
        {asking ? (
          <LevelQuestion role={asking.role.trim()} open={openCount} onPick={answer} />
        ) : narrow ? (
          <Narrowing open={openCount} role={narrow.role} level={narrow.level} remote={narrow.remote} final={narrow.final} onDone={finishNarrowing} />
        ) : loading && !data ? (
          <ul className="divide-y divide-line border-y border-line">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="flex items-center gap-4 py-3.5">
                <span className="skeleton h-11 w-11 shrink-0 rounded-xl" />
                <span className="flex-1 space-y-2.5">
                  <span className="skeleton block h-3 w-2/3 rounded-full" />
                  <span className="skeleton block h-2.5 w-1/3 rounded-full" />
                </span>
              </li>
            ))}
          </ul>
        ) : !data ? (
          <p className="text-[17px] leading-relaxed text-ink-soft">Type a job. Nurse, analyst, python, anything.</p>
        ) : (
          <div className={loading ? 'pointer-events-none opacity-40 transition-opacity' : ''}>
            {locked.length > 0 && <FreshLock jobs={locked} role={data.search.role_query} />}

            {hint && visible.length > 0 && (
              <p className="mb-2 flex items-center gap-3 text-sm text-muted">
                <span className="flex-1">Open a job. The person and the note are already there.</span>
                <button
                  onClick={() => {
                    markHintSeen()
                    setHint(false)
                  }}
                  className="text-ink-soft underline decoration-1 underline-offset-4 hover:text-ink"
                >
                  Close
                </button>
              </p>
            )}

            {data.results.length === 0 ? (
              <p className="text-[17px] leading-relaxed text-ink-soft">Nothing that fresh. Try a wider title, or a longer window.</p>
            ) : (
              <ul className="jobs divide-y divide-line border-y border-line">
                {visible.map((j, i) => {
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
                        {prior && <span className="text-gold"> · You already wrote {prior.company}</span>}
                      </>
                    }
                    right={
                      <>
                        {data.search.used_resume && <span className="hidden sm:inline">{Math.round(j.score)}% fit · </span>}
                        <span className={j.hours_ago < FRESH_HOURS ? 'text-sage' : ''}>{ago(j.posted_at)}</span>
                      </>
                    }
                    onClick={() => open(j)}
                  />
                  )
                })}
              </ul>
            )}

            <NotesLine jobs={visible.length} role={data.search.role_query} />
            <WebSearchCard role={data.search.role_query} level={data.search.level_filter} onDone={() => search()} />
            {data.demand.length > 0 && (
              <p className="mt-8 text-sm leading-relaxed text-muted">
                These jobs ask for{' '}
                {data.demand.slice(0, 8).map((d, i) => (
                  <span key={d.name}>
                    {i > 0 && ', '}
                    <span className={d.have ? 'text-sage' : 'text-ink-soft'}>
                      {skillLabel(d.name)} {d.jobs}
                    </span>
                  </span>
                ))}
                .
              </p>
            )}
          </div>
        )}
      </div>

      {openJob && (
        <JobPanel
          jobId={openJob.job_id}
          score={openJob.score}
          matched={openJob.matched}
          profile={profile}
          onClose={() => setOpenJob(null)}
          onSavedChange={(saved) => markSaved(openJob.job_id, saved)}
        />
      )}
    </div>
  )
}
