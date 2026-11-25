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

/** Same curve as the type on the home page: cubic-bezier(0.19, 0.9, 0.22, 1). */
function unitBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i++) {
      const dx = sampleX(t) - x
      if (Math.abs(dx) < 1e-5) break
      const d = sampleDX(t)
      if (Math.abs(d) < 1e-6) break
      t = Math.min(1, Math.max(0, t - dx / d))
    }
    return sampleY(t)
  }
}

const ease = unitBezier(0.19, 0.9, 0.22, 1)
const COUNT_MS = 1100

/** Paints the number straight onto the element, so the rest of the screen does not re-render each frame. */
function Count({ n }: { n: number }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const from = useRef(n)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const a = from.current
    if (reduce || a === n) {
      from.current = n
      el.textContent = n.toLocaleString()
      return
    }
    const start = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / COUNT_MS)
      const x = Math.round(a + (n - a) * ease(p))
      from.current = x
      el.textContent = x.toLocaleString()
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [n])
  return (
    <p ref={ref} className="mt-3 font-serif text-[5.5rem] leading-none tabular-nums tracking-tight sm:text-[7rem]">
      {n.toLocaleString()}
    </p>
  )
}

const STEP_MS = 980
const HOLD_MS = 900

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
  const shownRole = /\sor\s/i.test(role) ? 'software' : role

  const stages = [
    { n: start, label: 'open roles in the US' },
    { n: titled, label: `match “${shownRole}”` },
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

  const width = 8 + 92 * (Math.log(stages[i].n + 1) / Math.log(start + 1))

  return (
    <div className="rise mx-auto max-w-2xl py-6" aria-live="polite">
      <p className="text-sm text-muted">Narrowing it down for you</p>
      <Count n={stages[i].n} />
      <p key={stages[i].label} className="row-in mt-3 text-lg text-ink-soft">
        {stages[i].label}
      </p>

      <div className="mt-8 h-1.5 overflow-hidden rounded-full bg-sand">
        <div
          className={`narrow-bar h-full w-full origin-left rounded-full ${i === 4 ? 'bg-sage' : 'bg-ink'}`}
          style={{ transform: `scaleX(${width / 100})` }}
        />
      </div>

      <ul className="mt-8 space-y-2.5">
        {stages.slice(1).map((s, k) => {
          const idx = k + 1
          const state = i > idx ? 'done' : i === idx ? 'now' : 'wait'
          return (
            <li key={idx} className={`flex items-center gap-3 text-sm transition-colors duration-500 ${state === 'wait' ? 'text-muted/40' : 'text-ink'}`}>
              <span className={`grid h-5 w-5 place-items-center rounded-full border transition-colors duration-500 ${state === 'done' ? 'border-sage bg-sage text-cream' : state === 'now' ? 'border-ink' : 'border-line'}`}>
                {state === 'done' ? <Check className="check-in h-3 w-3" /> : state === 'now' && idx === 3 && final === null ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
              </span>
              <span className="flex-1">{s.label}</span>
              <span className={`tabular-nums text-muted transition-opacity duration-500 ${state === 'wait' ? 'opacity-0' : 'opacity-100'}`}>{s.n.toLocaleString()}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
