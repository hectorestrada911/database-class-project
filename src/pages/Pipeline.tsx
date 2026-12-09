import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import JobPanel from '../components/JobPanel'
import { CompanyIcon } from '../components/JobRow'
import { Empty, PageHeader, btn } from '../components/ui'
import { STAGES, ago, api, type MessageStats, type Pipeline, type Profile, type Stage } from '../lib/api'
import { brand } from '../lib/companies'

type FlowJob = Pipeline['jobs'][number]

/** One flow from the stages already on each role. No inbox, no extra approval. */
function ReachFlow({ jobs }: { jobs: FlowJob[] }) {
  const count = (s: Stage) => jobs.filter((j) => j.stage === s).length
  const waiting = count('applied')
  const interview = count('interviewing')
  const offer = count('offer')
  const closed = count('closed')
  const applied = waiting + interview + offer + closed
  const notYet = count('saved') + count('messaged')
  const tracked = jobs.length
  if (!tracked) return null

  const H = 168
  const gap = 8
  const top = 16
  const place = (parts: { label: string; value: number; color: string }[], height: number, start: number) => {
    const live = parts.filter((p) => p.value > 0).length
    const room = Math.max(height - gap * Math.max(0, live - 1), 1)
    const total = parts.reduce((s, p) => s + p.value, 0) || 1
    let y = start
    return parts.map((p) => {
      if (!p.value) return { ...p, y: start, h: 0 }
      const h = (p.value / total) * room
      const row = { ...p, y, h }
      y += h + gap
      return row
    })
  }
  const ribbon = (x0: number, y0: number, h0: number, x1: number, y1: number, h1: number) => {
    if (h0 <= 0 || h1 <= 0) return ''
    const c = (x0 + x1) / 2
    return `M ${x0} ${y0} C ${c} ${y0}, ${c} ${y1}, ${x1} ${y1} L ${x1} ${y1 + h1} C ${c} ${y1 + h1}, ${c} ${y0 + h0}, ${x0} ${y0 + h0} Z`
  }

  const mid = place(
    [
      { label: 'Applied', value: applied, color: '#8b9cf7' },
      { label: 'Not yet', value: notYet, color: '#3f3f46' },
    ],
    H,
    top,
  )
  const appliedBand = mid[0]
  const right = place(
    [
      { label: 'Waiting', value: waiting, color: '#818cf8' },
      { label: 'Interview', value: interview, color: '#2dd4bf' },
      { label: 'Offer', value: offer, color: '#86efac' },
      { label: 'Closed', value: closed, color: '#a1a1aa' },
    ],
    Math.max(appliedBand.h, 1),
    appliedBand.y,
  )
  const appliedLeft = (applied / tracked) * H

  const x0 = 16
  const x1 = 150
  const x2 = 340

  return (
    <div className="mt-8 overflow-x-auto rounded-2xl border border-line bg-paper px-4 py-5 sm:px-6">
      <svg viewBox={`0 0 560 ${H + top + 8}`} className="h-auto min-w-[34rem] w-full" role="img" aria-label={`${tracked} reached, ${applied} applied, ${notYet} not yet`}>
        <text x={x0} y={12} fill="#e4e4e7" fontSize="13">
          Reached {tracked}
        </text>
        <path d={ribbon(x0 + 22, top, appliedLeft, x1, appliedBand.y, appliedBand.h)} fill="#8b9cf7" opacity="0.45" />
        <path d={ribbon(x0 + 22, top + appliedLeft, H - appliedLeft, x1, mid[1].y, mid[1].h)} fill="#52525b" opacity="0.55" />
        {right.map((b) => (b.h ? <path key={b.label} d={ribbon(x1 + 118, b.y, b.h, x2, b.y, b.h)} fill={b.color} opacity="0.7" /> : null))}
        <rect x={x0} y={top} width={22} height={H} rx={6} fill="#6366f1" />
        {mid.map((b) => (b.h ? <rect key={b.label} x={x1} y={b.y} width={22} height={b.h} rx={6} fill={b.color} /> : null))}
        {mid.map((b) =>
          b.h ? (
            <text key={`${b.label}-t`} x={x1 + 30} y={b.y + Math.max(14, b.h / 2)} fill="#e4e4e7" fontSize="13">
              {b.label} {b.value}
            </text>
          ) : null,
        )}
        {right.map((b) => (b.h ? <rect key={b.label} x={x2} y={b.y} width={14} height={b.h} rx={4} fill={b.color} /> : null))}
        {right.map((b) =>
          b.h ? (
            <text key={`${b.label}-t`} x={x2 + 22} y={b.y + Math.max(14, b.h / 2)} fill="#e4e4e7" fontSize="13">
              {b.label} {b.value}
            </text>
          ) : null,
        )}
      </svg>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
        {(
          [
            ['Reached', tracked],
            ['Applied', applied],
            ['Not yet', notYet],
            ['Waiting', waiting],
            ['Interview', interview],
            ['Offer', offer],
            ['Closed', closed],
          ] as const
        ).map(([label, value]) => (
          <span key={label}>
            <span className={value ? 'text-ink' : 'text-muted'}>{label}</span> <span className="tabular-nums">{value}</span>
          </span>
        ))}
      </p>
    </div>
  )
}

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

  const stageWord = (s: Stage) => STAGES.find((x) => x.id === s)?.label ?? s
  const cards = [...(p?.jobs ?? [])].sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at))

  return (
    <div className="mx-auto max-w-3xl px-5">
      <PageHeader eyebrow="Sent" title="Where every reach went.">
        Reached, applied, waiting, interview, offer, closed. The same roles, after you send.
      </PageHeader>

      {p && p.jobs.length > 0 && <ReachFlow jobs={p.jobs} />}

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
          <Empty title="Nothing sent yet.">
            Message someone and they show up here, with where they went.
            <div className="mt-5">
              <Link to="/today" className={btn.primary}>
                Message my daily 10 <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Empty>
        </div>
      ) : p && cards.length > 0 ? (
        <ul className="jobs mt-10 divide-y divide-line border-y border-line">
          {cards.map((j, i) => (
            <li key={j.job_id} className="row-in flex items-center gap-3" style={{ '--i': i } as CSSProperties}>
              <button onClick={() => setOpen(j.job_id)} className="job group flex min-w-0 flex-1 items-center gap-4 py-3.5 text-left outline-none">
                <CompanyIcon name={j.company} className="h-11 w-11 rounded-xl transition-transform duration-300 ease-out group-hover:scale-[1.07]" />
                <span className="job-fade min-w-0 flex-1 transition-transform duration-300 ease-out group-hover:translate-x-1">
                  <span className="block truncate text-[17px] font-medium leading-snug text-ink">{j.title.trim()}</span>
                  <span className="block truncate text-sm text-ink-soft">
                    {brand(j.company)} · {ago(j.updated_at)}
                    {j.replies > 0 ? ` · ${j.replies} replied` : j.messages > 0 ? ` · ${j.messages} sent` : ''}
                  </span>
                </span>
              </button>
              <select
                value={j.stage}
                aria-label={`Status for ${j.title}`}
                onChange={(e) => move(j.job_id, e.target.value as Stage)}
                className="h-9 max-w-36 shrink-0 rounded-lg border border-line bg-paper px-2.5 text-sm font-medium text-ink outline-none"
              >
                {STAGES.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      ) : null}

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
                  {h.from_stage ? `${stageWord(h.from_stage)} → ${stageWord(h.to_stage)}` : `added as ${stageWord(h.to_stage)}`} · {ago(h.changed_at)}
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
