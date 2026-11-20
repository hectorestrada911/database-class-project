import { useCallback, useEffect, useRef, useState } from 'react'
import { skillLabel } from '../lib/skills'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, Bookmark, BookmarkCheck, FileText, FileUp, Globe, Loader2, Lock, MapPin, Search, SlidersHorizontal, Sparkles, Wifi, X } from 'lucide-react'
import JobPanel from '../components/JobPanel'
import { LevelQuestion, Narrowing } from '../components/Narrowing'
import { Chip, Empty, ScoreRing, btn } from '../components/ui'
import { LEVELS, ago, ai, api, type JobResult, type Level, type Profile, type SearchResponse } from '../lib/api'
import { lastSearch, uploadResume } from '../lib/flow'
import {
  FREE_NOTES,
  FRESH_HOURS,
  PRO_PRICE,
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

type SearchOpts = { role: string; resumeId: number | null; level: Level; remoteOnly: boolean; maxAge: number }

/** Today's roles on the Free plan: who's hiring and when, with the title held back. */
function FreshLock({ jobs, role }: { jobs: JobResult[]; role: string }) {
  const shown = jobs.slice(0, 3)
  const more = jobs.length - shown.length
  return (
    <section className="rise mt-6 overflow-hidden rounded-2xl border border-gold/40 bg-paper">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gold/25 bg-gold/[0.07] px-5 py-4">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-gold">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" /> Posted in the last {FRESH_HOURS} hours · Pro
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            {jobs.length} {role} {jobs.length === 1 ? 'role' : 'roles'} went up today. The first people to reach out get read. On Free they open tomorrow, once everyone else has seen them.
          </p>
        </div>
        <button onClick={() => openPaywall('fresh')} className={`${btn.primary} shrink-0`}>
          Unlock today's {jobs.length}
        </button>
      </div>
      <ul className="divide-y divide-line">
        {shown.map((j) => (
          <li key={j.job_id}>
            <button onClick={() => openPaywall('fresh')} className="group flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-sand/60">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line text-muted group-hover:text-gold">
                <Lock className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-gold">Posted {ago(j.posted_at)}</span>
                <span className="mt-0.5 block select-none truncate text-lg font-semibold blur-[6px]" aria-hidden>
                  {j.title}
                </span>
                <span className="block truncate text-sm text-ink-soft">
                  <span className="font-medium">{j.company}</span>
                  <span className="text-muted"> · {j.is_remote ? 'Remote' : j.location || 'United States'}</span>
                </span>
              </span>
              <span className="hidden text-sm text-muted group-hover:text-ink sm:block">{Math.round(j.score)}% match</span>
            </button>
          </li>
        ))}
      </ul>
      {more > 0 && (
        <button onClick={() => openPaywall('fresh')} className="w-full border-t border-line px-5 py-3 text-left text-sm text-muted transition hover:text-ink">
          + {more} more from today, each with the person to reach and a note written
        </button>
      )}
    </section>
  )
}

/** Free-note tracker. Three dots while notes remain, a specific pitch once they're gone. */
function NotesCard({ jobs, role }: { jobs: number; role: string }) {
  const { pro, used, left } = usePlan()
  if (pro) return null
  const rest = Math.max(0, jobs - FREE_NOTES)
  return (
    <div className="rounded-xl border border-line bg-paper p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">{left > 0 ? 'Free notes' : 'Free notes used'}</p>
        <span className="flex gap-1.5" aria-label={`${used} of ${FREE_NOTES} free notes used`}>
          {Array.from({ length: FREE_NOTES }, (_, i) => (
            <span key={i} className={`h-2 w-2 rounded-full ${i < used ? 'bg-ink' : 'bg-line'}`} />
          ))}
        </span>
      </div>
      {left > 0 ? (
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Open a job and we write the note. {left} of {FREE_NOTES} left, then Pro writes one for every job.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {rest > 0 ? `${rest} more ${role} jobs here have notes written.` : 'Every job you open has a note written.'} Pro opens all of them.
          </p>
          <button onClick={() => openPaywall('notes')} className={`${btn.primary} mt-4 w-full`}>
            Start Pro, {PRO_PRICE}/month
          </button>
        </>
      )}
    </div>
  )
}

const AGES = [
  { d: 1, label: '24 hours' },
  { d: 3, label: '3 days' },
  { d: 7, label: '7 days' },
  { d: 14, label: '14 days' },
  { d: 30, label: '30 days' },
]

function WebSearchCard({ role, level, onDone }: { role: string; level: Level; onDone: () => void }) {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const { pro } = usePlan()

  useEffect(() => {
    ai.health().then((h) => setEnabled(h.openai))
  }, [])

  async function go() {
    if (!pro) return openPaywall('web')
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
    <div className="rounded-xl border border-line bg-paper p-5">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Sparkles className="h-4 w-4 text-ember" /> Search the whole web
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        AI looks beyond the company boards we track for “{role}” postings from the last 7 days. We open every link before saving it.
      </p>
      <button onClick={go} disabled={busy || (pro && !enabled)} className={`${btn.primary} mt-4 w-full`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
        {busy ? 'Searching, about a minute…' : 'Find more with AI'}
        {!pro && <span className="ml-1 rounded-md border border-cream/30 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Pro</span>}
      </button>
      {pro && enabled === false && <p className="mt-2 text-xs text-muted">Add OPENAI_API_KEY to .env to turn this on.</p>}
      {note && <p className="mt-3 text-xs text-ink-soft">{note}</p>}
    </div>
  )
}

const LEVEL_LABEL: Record<string, string> = { intern: 'Intern', new_grad: 'New grad', junior: 'Early career', mid: 'Mid', senior: 'Senior', staff: 'Staff+' }

export default function Finder() {
  const [params, setParams] = useSearchParams()
  const [role, setRole] = useState(params.get('role') || '')
  const [level, setLevel] = useState<Level>('any')
  const [remoteOnly, setRemoteOnly] = useState(false)
  const [maxAge, setMaxAge] = useState(14)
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
  const showFresh = pro || TESTING
  const locked = showFresh ? [] : fresh
  const visible = data ? (showFresh ? data.results : data.results.filter((r) => r.hours_ago >= FRESH_HOURS)) : []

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
        const res = await api.search({ role: o.role, resumeId: o.resumeId, level: o.level, remoteOnly: o.remoteOnly, maxAgeDays: o.maxAge })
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
          begin({ role: initial, resumeId: p.resume?.resume_id ?? null, level: lv, remoteOnly: remote, maxAge: 14 })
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
      begin({ role: r, resumeId: up.resumeId, level, remoteOnly, maxAge })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setUploading(false)
    }
  }

  const search = (patch: Partial<{ level: Level; remoteOnly: boolean; maxAge: number; useResume: boolean }> = {}, newRole = false) => {
    const next = { level, remoteOnly, maxAge, useResume, ...patch }
    if (patch.level !== undefined || patch.remoteOnly !== undefined) {
      const lv = next.level === 'junior' || next.level === 'staff' ? 'any' : next.level
      setLevelPref({ level: lv, remote: next.remoteOnly })
    }
    const o = { role, resumeId: next.useResume ? (profile?.resume?.resume_id ?? null) : null, level: next.level, remoteOnly: next.remoteOnly, maxAge: next.maxAge }
    if (newRole) begin(o)
    else run(o)
  }

  const markSaved = (jobId: number, saved: boolean) =>
    setData((d) => (d ? { ...d, results: d.results.map((r) => (r.job_id === jobId ? { ...r, saved } : r)) } : d))

  async function toggleSave(job: JobResult) {
    markSaved(job.job_id, !job.saved)
    try {
      if (job.saved) await api.unsave(job.job_id)
      else await api.setStage(job.job_id, 'saved')
    } catch {
      markSaved(job.job_id, job.saved)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-5 pb-10 pt-10">
      {/* search bar */}
      <div className="rise rounded-2xl border border-line bg-paper p-4 shadow-card sm:p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            search({}, true)
          }}
          className="flex flex-col gap-3 lg:flex-row"
        >
          <label className="flex flex-1 items-center gap-3 rounded-full border border-line bg-paper px-5 focus-within:border-ink/40 focus-within:ring-4 focus-within:ring-ink/5">
            <Search className="h-5 w-5 text-muted" />
            <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role you want, e.g. software engineer" className="min-w-0 flex-1 bg-transparent py-3.5 text-base outline-none" />
          </label>
          <button type="submit" disabled={loading || role.trim().length < 2} className={`${btn.ember} px-7 py-3.5`}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Find fresh jobs
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 px-1 text-sm">
          <span className="inline-flex items-center gap-1.5 text-muted">
            <SlidersHorizontal className="h-4 w-4" /> Level
          </span>
          <div className="flex flex-wrap gap-1.5">
            {LEVELS.map((l) => (
              <Chip
                key={l.id}
                active={level === l.id}
                onClick={() => {
                  setLevel(l.id)
                  if (data) search({ level: l.id })
                }}
              >
                {l.label}
              </Chip>
            ))}
          </div>
          <span className="hidden h-5 w-px bg-line sm:block" />
          <label className="inline-flex items-center gap-2 text-ink-soft">
            Posted within
            <select
              value={maxAge}
              onChange={(e) => {
                setMaxAge(Number(e.target.value))
                if (data) search({ maxAge: Number(e.target.value) })
              }}
              className="rounded-full border border-line bg-paper px-3 py-1 text-sm outline-none"
            >
              {AGES.map((a) => (
                <option key={a.d} value={a.d}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-ink-soft">
            <input
              type="checkbox"
              checked={remoteOnly}
              onChange={(e) => {
                setRemoteOnly(e.target.checked)
                if (data) search({ remoteOnly: e.target.checked })
              }}
              className="h-4 w-4 accent-[var(--color-ink)]"
            />
            Remote only
          </label>

          <div className="ml-auto flex items-center gap-2">
            {profile?.resume ? (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-sage/30 bg-sage-soft px-3 py-1.5 text-sage">
                <input
                  type="checkbox"
                  checked={useResume}
                  onChange={(e) => {
                    setUseResume(e.target.checked)
                    if (data) search({ useResume: e.target.checked })
                  }}
                  className="h-3.5 w-3.5 accent-[var(--color-sage)]"
                />
                <FileText className="h-4 w-4" />
                <span className="max-w-40 truncate font-medium">{profile.resume.file_name}</span>
              </label>
            ) : null}
            <button type="button" onClick={() => fileRef.current?.click()} className={btn.quiet} disabled={uploading}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
              {profile?.resume ? 'Replace resume' : 'Match to my resume'}
            </button>
            <input ref={fileRef} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
        </div>
      </div>

      {error && <p className="mt-4 rounded-2xl bg-ember-soft px-4 py-3 text-sm text-ember">{error}</p>}

      {/* results */}
      <div className="mt-10">
        {asking ? (
          <LevelQuestion role={asking.role.trim()} open={openCount} onPick={answer} />
        ) : narrow ? (
          <Narrowing open={openCount} role={narrow.role} level={narrow.level} remote={narrow.remote} final={narrow.final} onDone={finishNarrowing} />
        ) : loading && !data ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton h-28 rounded-xl" />
            ))}
          </div>
        ) : !data ? (
          <Empty title="Tell us the role you want.">Type a job title above, or upload your resume and we'll pick the role and rank every match against your skills.</Empty>
        ) : (
          <div className={`grid gap-10 lg:grid-cols-[1fr_18rem] ${loading ? 'opacity-60 transition' : ''}`}>
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="font-serif text-4xl">
                  {data.results.length} {data.results.length === 1 ? 'role' : 'roles'} <span className="text-muted">picked for</span> <em>{data.search.role_query}</em>
                </h1>
                <p className="text-sm text-muted">{data.search.used_resume ? 'Ranked by resume fit and freshness' : 'Ranked by title match and freshness'}</p>
              </div>
              {data.results.length > 0 && <p className="mt-2 text-[17px] text-ink-soft">Each one comes with the person to message there, and your note, already written.</p>}

              {locked.length > 0 && <FreshLock jobs={locked} role={data.search.role_query} />}
              {locked.length > 0 && visible.length > 0 && (
                <p className="mt-8 text-sm font-medium text-muted">Older than a day · {visible.length} open on Free</p>
              )}

              {hint && data.results.length > 0 && (
                <div className="rise mt-5 flex items-center gap-3 rounded-xl border border-sage/30 bg-sage-soft px-4 py-3 text-sm text-ink">
                  <span className="live-dot shrink-0" aria-hidden />
                  <span className="flex-1">Open any job. You'll get the person to message, and your note, ready to copy. Three steps, about a minute.</span>
                  <button
                    onClick={() => {
                      markHintSeen()
                      setHint(false)
                    }}
                    aria-label="Dismiss"
                    className="rounded-full p-1 text-muted hover:text-ink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {data.results.length === 0 ? (
                <div className="mt-6">
                  <Empty title="Nothing that fresh yet.">Try a broader title, a longer posting window, or "Any level". New jobs arrive every few hours.</Empty>
                </div>
              ) : visible.length === 0 ? null : (
                <ul className={`${locked.length > 0 ? 'mt-3' : 'mt-6'} space-y-3`}>
                  {visible.map((j, i) => (
                    <li key={j.job_id} className="rise" style={{ animationDelay: `${Math.min(i, 10) * 0.03}s` }}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => open(j)}
                        onKeyDown={(e) => e.key === 'Enter' && open(j)}
                        className={`group flex cursor-pointer gap-4 rounded-xl border bg-paper p-5 transition hover:-translate-y-0.5 hover:border-ink/25 hover:shadow-lift ${openJob?.job_id === j.job_id ? 'border-ink/40 shadow-lift' : 'border-line shadow-card'}`}
                      >
                        <ScoreRing score={j.score} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                            {j.hours_ago < FRESH_HOURS && (
                              <span className="rounded-md bg-gold/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gold">Today</span>
                            )}
                            <span className={`inline-flex items-center gap-1 font-semibold ${j.hours_ago <= 48 ? 'text-sage' : 'text-muted'}`}>
                              {j.hours_ago <= 48 && <span className="h-1.5 w-1.5 rounded-full bg-sage" />}
                              Posted {ago(j.posted_at)}
                            </span>
                            {LEVEL_LABEL[j.level] && <span className="text-muted">{LEVEL_LABEL[j.level]}</span>}
                          </div>
                          <p className="mt-1 truncate text-lg font-semibold group-hover:text-ember">{j.title}</p>
                          <p className="flex flex-wrap items-center gap-x-3 text-sm text-ink-soft">
                            <span className="font-medium">{j.company}</span>
                            <span className="inline-flex items-center gap-1 text-muted">
                              {j.is_remote ? <Wifi className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
                              <span className="max-w-72 truncate">{j.location || 'United States'}</span>
                            </span>
                          </p>
                          {(j.matched.length > 0 || j.missing.length > 0) && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {j.matched.slice(0, 5).map((s) => (
                                <Chip key={s} tone="good">
                                  {skillLabel(s)}
                                </Chip>
                              ))}
                              {data.search.used_resume &&
                                j.missing.slice(0, 3).map((s) => (
                                  <Chip key={s} tone="gap">
                                    + {skillLabel(s)}
                                  </Chip>
                                ))}
                              {!data.search.used_resume &&
                                j.missing.slice(0, 5).map((s) => (
                                  <Chip key={s} tone="plain">
                                    {skillLabel(s)}
                                  </Chip>
                                ))}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col items-end justify-between">
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              toggleSave(j)
                            }}
                            className="rounded-full p-2 text-muted transition hover:bg-sand hover:text-ink"
                            aria-label={j.saved ? 'Remove from pipeline' : 'Save to pipeline'}
                            title={j.saved ? 'Saved to pipeline' : 'Save to pipeline'}
                          >
                            {j.saved ? <BookmarkCheck className="h-5 w-5 text-ember" /> : <Bookmark className="h-5 w-5" />}
                          </button>
                          <span className="hidden items-center gap-1 whitespace-nowrap text-sm text-muted transition group-hover:text-ink sm:inline-flex">
                            Who to message <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
              <NotesCard jobs={visible.length} role={data.search.role_query} />
              <WebSearchCard role={data.search.role_query} level={data.search.level_filter} onDone={() => search()} />
              {data.demand.length > 0 && (
                <div className="rounded-xl border border-line bg-paper p-5">
                  <p className="text-sm font-semibold">What these jobs ask for</p>
                  <p className="mt-1 text-xs text-muted">{data.search.used_resume ? 'Green means it is already on your resume.' : 'Upload a resume to see which you have.'}</p>
                  <ul className="mt-4 space-y-2">
                    {data.demand.map((d) => (
                      <li key={d.name} className="flex items-center justify-between text-sm">
                        <span className={`${d.have ? 'font-medium text-sage' : ''}`}>
                          {d.have ? '✓ ' : ''}
                          {skillLabel(d.name)}
                        </span>
                        <span className="tabular-nums text-muted">{d.jobs}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!profile?.resume && (
                <div className="rounded-xl border border-line bg-paper p-5">
                  <p className="font-serif text-2xl leading-tight">Rank these against your resume.</p>
                  <p className="mt-2 text-sm text-ink-soft">Your resume is read in the browser and only its text is stored, linked to your private workspace.</p>
                  <button onClick={() => fileRef.current?.click()} className={`${btn.ember} mt-4 w-full`}>
                    <FileUp className="h-4 w-4" /> Upload resume
                  </button>
                </div>
              )}
            </aside>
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
