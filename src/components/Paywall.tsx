import { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { btn } from './ui'
import { FREE_NOTES, PRO_PRICE, endPro, searchContext, startPro, usePlan, type PaywallReason } from '../lib/plan'

function notesBody() {
  const { jobs } = searchContext()
  const rest = jobs - FREE_NOTES
  if (rest > 0) return `The other ${rest} peptides in this catalog have briefs too. Pro opens every one of them.`
  return 'You opened the brief. Pro keeps every peptide page, buy request, and visit from here on.'
}

function freshTitle() {
  return 'Same-day catalog updates are Pro.'
}

const COPY: Record<PaywallReason, { title: string; body: string }> = {
  notes: {
    title: `That was your ${FREE_NOTES === 3 ? 'third' : 'last'} free brief.`,
    body: '',
  },
  ai: {
    title: 'A rewritten brief is Pro.',
    body: 'Pro turns the catalog facts into a shorter note for the chart or the visit.',
  },
  web: {
    title: 'Catalog search beyond the list is Pro.',
    body: 'Pro looks up peptides that are not on the home list yet and saves the brief.',
  },
  email: {
    title: 'Visit summaries are Pro.',
    body: 'A longer note for the appointment, with the peptide name and class at the top.',
  },
  fresh: {
    title: '',
    body: 'New catalog entries open on Pro first, then on Free the next day.',
  },
  pricing: {
    title: 'Pepline Pro',
    body: 'Full peptide briefs, buy requests, and appointment booking for every lookup.',
  },
}

const INCLUDED = [
  'Full detail pages for every peptide',
  'Catalog images and class notes',
  'Buy requests with a sourced quote',
  'Appointment requests for a clinician visit',
  'Saved briefs for the peptides you open',
]

export default function Paywall() {
  const [reason, setReason] = useState<PaywallReason | null>(null)
  const { pro } = usePlan()

  useEffect(() => {
    const open = (e: Event) => setReason((e as CustomEvent<PaywallReason>).detail)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setReason(null)
    window.addEventListener('leadline:paywall', open)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('leadline:paywall', open)
      window.removeEventListener('keydown', key)
    }
  }, [])

  if (!reason) return null
  const c = reason === 'notes' ? { ...COPY.notes, body: notesBody() } : reason === 'fresh' ? { ...COPY.fresh, title: freshTitle() } : COPY[reason]
  const close = () => setReason(null)

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4">
      <button aria-label="Close" onClick={close} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="rise relative w-full max-w-md rounded-2xl border border-line bg-paper p-7 shadow-lift">
        <button onClick={close} aria-label="Close" className="absolute right-4 top-4 rounded-full p-1.5 text-muted transition hover:bg-sand hover:text-ink">
          <X className="h-4 w-4" />
        </button>

        {pro ? (
          <>
            <p className="text-sm text-sage">You're on Pro</p>
            <h2 className="mt-2 font-serif text-3xl leading-tight">Everything is unlocked.</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">Full peptide briefs, buy requests, and appointment booking are on for this workspace.</p>
            <div className="mt-7 flex items-center justify-between">
              <button onClick={close} className={btn.primary}>
                Back to it
              </button>
              <button onClick={endPro} className="text-sm text-muted hover:text-ink">
                Switch back to Free
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">Pro</p>
            <h2 className="mt-2 font-serif text-3xl leading-tight">{c.title}</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{c.body}</p>

            <ul className="mt-6 space-y-2.5">
              {INCLUDED.map((t) => (
                <li key={t} className="flex items-start gap-2.5 text-sm text-ink">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-sage" /> {t}
                </li>
              ))}
            </ul>

            <div className="mt-7 flex items-end justify-between gap-4">
              <div>
                <p className="font-serif text-3xl tabular-nums leading-none">
                  {PRO_PRICE}
                  <span className="ml-1 text-sm text-muted">/ month</span>
                </p>
                <p className="mt-1.5 text-xs text-muted">One clinic seat covers the catalog for a month.</p>
              </div>
              <button onClick={startPro} className={`${btn.primary} h-10 px-5`}>
                Start Pro
              </button>
            </div>
            <p className="mt-4 text-xs text-muted">No card needed during beta. Cancel any time.</p>
          </>
        )}
      </div>
    </div>
  )
}
