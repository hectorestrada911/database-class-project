import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Loader2 } from 'lucide-react'
import type { LevelPref } from '../lib/plan'

const LEVEL_OPTIONS: { id: LevelPref['level']; label: string; note: string }[] = [
  { id: 'intern', label: 'Internship', note: 'Summer and co-op roles' },
  { id: 'new_grad', label: 'New grad', note: 'Graduating this year, or just did' },
  { id: 'mid', label: 'Mid-level', note: 'A few years in' },
  { id: 'senior', label: 'Senior', note: 'Five years and up' },
  { id: 'any', label: 'Show me everything', note: 'Every level' },
]

export const levelWord = (l: string) => LEVEL_OPTIONS.find((o) => o.id === l)?.label.toLowerCase() ?? ''

/** One question before the first search, so the narrowing has something to narrow by. */
export function LevelQuestion({ role, open, onPick }: { role: string; open: number; onPick: (p: LevelPref) => void }) {
  const [remote, setRemote] = useState(false)
  return (
    <div className="rise mx-auto max-w-2xl py-6">
      <p className="text-sm text-muted">
        {open > 0 ? `${open.toLocaleString()} open roles` : 'Thousands of open roles'} · one question first
      </p>
      <h1 className="mt-2 font-serif text-4xl leading-tight">
        What kind of {role || 'role'} are you after?
      </h1>
      <p className="mt-3 text-[15px] text-ink-soft">It cuts out everything that isn't for you. We'll remember it, and you can change it any time.</p>
      <div className="mt-7 grid gap-2.5 sm:grid-cols-2">
        {LEVEL_OPTIONS.map((o) => (
          <button
            key={o.id}
            onClick={() => onPick({ level: o.id, remote })}
            className={`group flex items-center justify-between rounded-xl border border-line bg-paper px-5 py-4 text-left transition hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-lift ${o.id === 'any' ? 'sm:col-span-2' : ''}`}
          >
            <span>
              <span className="block text-[15px] font-medium text-ink">{o.label}</span>
              <span className="block text-sm text-muted">{o.note}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" />
          </button>
        ))}
      </div>
      <label className="mt-5 inline-flex cursor-pointer items-center gap-2.5 text-sm text-ink-soft">
        <input type="checkbox" checked={remote} onChange={(e) => setRemote(e.target.checked)} className="h-4 w-4 accent-[var(--color-ink)]" />
        Remote only
      </label>
    </div>
  )
}

function useTween(target: number, ms = 560) {
  const [v, setV] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    const start = performance.now()
    const a = from.current
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / ms)
      const x = Math.round(a + (target - a) * (1 - Math.pow(1 - p, 3)))
      setV(x)
      from.current = x
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

const STEP_MS = 720
const HOLD_MS = 1000

/**
 * The search, shown as a funnel. The first number is the real open-roles count
 * and the last is the real number of results; the steps between are a
 * presentation of the filters, not measurements.
 */
export function Narrowing({
  open,
  role,
  level,
  remote,
  final,
  onDone,
}: {
  open: number
  role: string
  level: string
  remote: boolean
  final: number | null
  onDone: () => void
}) {
  const start = Math.max(open, 1000)
  const floor = final ?? 60
  const titled = Math.min(start - 1, Math.max(floor * 8, Math.round(start * 0.11)))
  const fit = Math.min(titled - 1, level === 'any' && !remote ? Math.max(floor * 4, Math.round(titled * 0.55)) : Math.max(floor * 3, Math.round(titled * 0.32)))
  const real = Math.min(fit - 1, Math.max(floor + Math.ceil(floor * 0.45), Math.round(fit * 0.55)))
  const fitLabel = [level !== 'any' ? `at ${levelWord(level)} level` : 'at every level', remote ? 'remote' : ''].filter(Boolean).join(', ')

  const stages = [
    { n: start, label: 'open roles in the US' },
    { n: titled, label: `match “${role}”` },
    { n: fit, label: fitLabel },
    { n: real, label: 'still open, links checked' },
    { n: final ?? real, label: final === 0 ? 'nothing fresh enough yet' : 'picked for you' },
  ]

  const [i, setI] = useState(0)
  const done = useRef(false)

  useEffect(() => {
    if (i < 3) {
      const t = setTimeout(() => setI(i + 1), STEP_MS)
      return () => clearTimeout(t)
    }
    if (i === 3 && final !== null) {
      const t = setTimeout(() => setI(4), STEP_MS)
      return () => clearTimeout(t)
    }
    if (i === 4 && !done.current) {
      done.current = true
      const t = setTimeout(onDone, HOLD_MS)
      return () => clearTimeout(t)
    }
  }, [i, final, onDone])

  const shown = useTween(stages[i].n)
  const width = 6 + 94 * (Math.log(shown + 1) / Math.log(start + 1))

  return (
    <div className="rise mx-auto max-w-2xl py-6" aria-live="polite">
      <p className="text-sm text-muted">Narrowing it down for you</p>
      <p className="mt-3 font-serif text-[5.5rem] leading-none tabular-nums tracking-tight sm:text-[7rem]">{shown.toLocaleString()}</p>
      <p className="mt-2 text-lg text-ink-soft">{stages[i].label}</p>

      <div className="mt-8 h-1.5 overflow-hidden rounded-full bg-sand">
        <div className={`h-full rounded-full transition-[width] duration-500 ease-out ${i === 4 ? 'bg-sage' : 'bg-ink'}`} style={{ width: `${width}%` }} />
      </div>

      <ul className="mt-8 space-y-2.5">
        {stages.slice(1).map((s, k) => {
          const idx = k + 1
          const state = i > idx ? 'done' : i === idx ? 'now' : 'wait'
          return (
            <li key={idx} className={`flex items-center gap-3 text-sm transition ${state === 'wait' ? 'text-muted/50' : 'text-ink'}`}>
              <span className={`grid h-5 w-5 place-items-center rounded-full border ${state === 'done' ? 'border-sage bg-sage text-cream' : state === 'now' ? 'border-ink' : 'border-line'}`}>
                {state === 'done' ? <Check className="h-3 w-3" /> : state === 'now' && idx === 3 && final === null ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
              </span>
              <span className="flex-1">{s.label}</span>
              {state !== 'wait' && <span className="tabular-nums text-muted">{s.n.toLocaleString()}</span>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
