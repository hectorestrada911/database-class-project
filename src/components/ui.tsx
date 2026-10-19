import type { ReactNode } from 'react'

export const btn = {
  primary:
    'inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-cream shadow-card transition hover:-translate-y-px hover:bg-ink-soft active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50',
  ember:
    'inline-flex items-center justify-center gap-2 rounded-full bg-ember px-5 py-2.5 text-sm font-semibold text-white shadow-card transition hover:-translate-y-px hover:brightness-105 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50',
  ghost:
    'inline-flex items-center justify-center gap-2 rounded-full border border-line bg-paper px-4 py-2 text-sm font-medium text-ink transition hover:border-ink/30 hover:bg-white disabled:opacity-50',
  quiet: 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-ink-soft transition hover:bg-sand hover:text-ink',
}

export const input =
  'w-full rounded-xl border border-line bg-white px-4 py-2.5 text-sm text-ink placeholder:text-muted/70 outline-none transition focus:border-ink/40 focus:ring-4 focus:ring-ink/5'

export function Chip({ children, tone = 'plain', onClick, active }: { children: ReactNode; tone?: 'plain' | 'good' | 'gap' | 'ember'; onClick?: () => void; active?: boolean }) {
  const tones = {
    plain: 'border-line bg-paper text-ink-soft',
    good: 'border-sage/30 bg-sage-soft text-sage',
    gap: 'border-dashed border-line bg-transparent text-muted',
    ember: 'border-ember/30 bg-ember-soft text-ember',
  }
  const cls = `inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${active ? 'border-ink bg-ink text-cream' : tones[tone]}`
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition hover:border-ink/40`}>
      {children}
    </button>
  ) : (
    <span className={cls}>{children}</span>
  )
}

export function ScoreRing({ score, size = 44 }: { score: number; size?: number }) {
  const r = size / 2 - 4
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, score)) / 100
  const color = score >= 70 ? 'var(--color-sage)' : score >= 45 ? 'var(--color-gold)' : 'var(--color-muted)'
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={`Match score ${score} out of 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--color-sand)" strokeWidth="4" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset .8s ease' }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xs font-semibold tabular-nums">{Math.round(score)}</span>
    </div>
  )
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ember">{children}</p>
}

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="rise mx-auto max-w-3xl pb-10 pt-14 text-center">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="mt-3 font-serif text-5xl leading-[1.05] sm:text-6xl">{title}</h1>
      {children && <div className="mx-auto mt-5 max-w-2xl text-lg text-ink-soft">{children}</div>}
    </header>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-line bg-paper shadow-card ${className}`}>{children}</div>
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-line px-6 py-14 text-center">
      <p className="font-serif text-2xl">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
    </div>
  )
}

export function Linkedin({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
    </svg>
  )
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 ${light ? 'text-cream' : 'text-ink'}`}>
      <svg viewBox="0 0 64 64" className="h-7 w-7">
        <rect width="64" height="64" rx="16" fill={light ? '#f6f1e8' : '#14213d'} />
        <path d="M18 16v32h28" stroke={light ? '#14213d' : '#f6f1e8'} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="44" cy="22" r="6" fill="#e8603c" />
      </svg>
      <span className="font-serif text-2xl leading-none">Leadline</span>
    </span>
  )
}
