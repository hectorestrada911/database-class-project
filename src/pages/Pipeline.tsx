import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MessageCircle } from 'lucide-react'
import JobPanel from '../components/JobPanel'
import { Empty, PageHeader, btn } from '../components/ui'
import { STAGES, ago, api, type MessageStats, type Pipeline, type Profile, type Stage } from '../lib/api'

const STAGE_DOT: Record<Stage, string> = {
  saved: 'bg-muted',
  messaged: 'bg-gold',
  applied: 'bg-ink',
  interviewing: 'bg-ember',
  offer: 'bg-sage',
  closed: 'bg-line',
}

export default function PipelinePage() {
  const [p, setP] = useState<Pipeline | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const [ratios, setRatios] = useState<MessageStats | null>(null)
  const load = () => api.pipeline().then(setP)

  useEffect(() => {
    load()
    api.profile().then(setProfile)
    api.messageStats().then(setRatios).catch(() => {})
  }, [])

  async function move(jobId: number, stage: Stage) {
    setP((x) => (x ? { ...x, jobs: x.jobs.map((j) => (j.job_id === jobId ? { ...j, stage } : j)) } : x))
    await api.setStage(jobId, stage)
    load()
  }

  const funnel = p?.funnel
  const stats = [
    { label: 'In pipeline', value: p?.jobs.length ?? 0 },
    { label: 'Messages sent', value: funnel?.sent ?? 0 },
    { label: 'Replies', value: funnel?.replied ?? 0 },
    { label: 'Applied', value: p?.stages.find((s) => s.stage === 'applied')?.jobs ?? 0 },
    { label: 'Reply rate', value: funnel?.reply_rate != null ? `${funnel.reply_rate}%` : '–' },
  ]

  return (
    <div className="mx-auto max-w-7xl px-5">
      <PageHeader eyebrow="Pipeline" title="Every job you're chasing, in one place.">
        Sending a message moves a job to Messaged. Mark I applied when you submit it. Interview and Offer are the next stages.
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-line bg-paper p-5">
            <p className="font-serif text-4xl tabular-nums">{s.value}</p>
            <p className="mt-1 text-xs uppercase tracking-widest text-muted">{s.label}</p>
          </div>
        ))}
      </div>

      {(ratios?.kinds ?? []).some((k) => k.sent > 0) && (
        <div className="mt-8 max-w-xl">
          <p className="text-sm text-muted">Which note gets replies</p>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {ratios!.kinds
              .filter((k) => k.sent > 0)
              .map((k) => (
                <li key={k.kind} className="flex items-baseline justify-between gap-4 py-3 text-[15px]">
                  <span>{k.kind}</span>
                  <span className="tabular-nums text-ink-soft">
                    {k.replied} of {k.sent} replied · {Math.round((100 * k.replied) / k.sent)}%
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}

      {p && p.jobs.length === 0 ? (
        <div className="mt-10">
          <Empty title="Nothing saved yet.">
            Bookmark a job or send a message from the finder and it lands here.
            <div className="mt-5">
              <Link to="/find" className={btn.primary}>
                Find jobs <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Empty>
        </div>
      ) : (
        <div className="mt-10 grid gap-4 overflow-x-auto pb-4 md:grid-cols-3 xl:grid-cols-6">
          {STAGES.map((s) => {
            const jobs = p?.jobs.filter((j) => j.stage === s.id) ?? []
            return (
              <div key={s.id} className="min-w-56 rounded-xl bg-sand/50 p-3">
                <p className="flex items-center gap-2 px-2 py-1 text-sm font-semibold">
                  <span className={`h-2 w-2 rounded-full ${STAGE_DOT[s.id]}`} /> {s.label}
                  <span className="ml-auto tabular-nums text-muted">{jobs.length}</span>
                </p>
                <ul className="mt-2 space-y-2">
                  {jobs.map((j) => (
                    <li key={j.job_id} className="rounded-2xl border border-line bg-paper p-3 shadow-card">
                      <button onClick={() => setOpen(j.job_id)} className="block w-full text-left">
                        <p className="text-xs font-semibold text-ember">{j.company}</p>
                        <p className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug hover:underline">{j.title}</p>
                      </button>
                      <div className="mt-2 flex items-center justify-between text-xs text-muted">
                        <span>{ago(j.updated_at)}</span>
                        {j.messages > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <MessageCircle className="h-3.5 w-3.5" /> {j.messages}
                            {j.replies > 0 && <span className="text-sage">· {j.replies} replied</span>}
                          </span>
                        )}
                      </div>
                      <select value={j.stage} onChange={(e) => move(j.job_id, e.target.value as Stage)} className="mt-2 w-full rounded-lg border border-line bg-white px-2 py-1 text-xs outline-none">
                        {STAGES.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.label}
                          </option>
                        ))}
                      </select>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}

      {p && p.history.length > 0 && (
        <section className="mt-14 max-w-2xl">
          <h2 className="font-serif text-3xl">Recent activity</h2>
          <p className="text-sm text-muted">Logged by a database trigger every time a stage changes.</p>
          <ul className="mt-5 space-y-3 border-l border-line pl-5">
            {p.history.map((h, i) => (
              <li key={i} className="relative text-sm">
                <span className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ${STAGE_DOT[h.to_stage]}`} />
                <span className="font-medium">{h.company}</span> <span className="text-ink-soft">{h.title}</span>
                <span className="block text-muted">
                  {h.from_stage ? `${h.from_stage} → ${h.to_stage}` : `added as ${h.to_stage}`} · {ago(h.changed_at)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {open !== null && (
        <JobPanel
          jobId={open}
          matched={[]}
          profile={profile}
          onClose={() => {
            setOpen(null)
            load()
            api.messageStats().then(setRatios).catch(() => {})
          }}
        />
      )}
    </div>
  )
}
