import { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { btn } from './ui'
import { FREE_NOTES, PRO_PRICE, endPro, searchContext, startPro, usePlan, type PaywallReason } from '../lib/plan'

function notesBody() {
  const { role, jobs } = searchContext()
  const rest = jobs - FREE_NOTES
  if (rest > 0) return `The other ${rest} ${role || ''} jobs in this search have notes written too. Pro opens every one of them, here and in every search after.`
  return 'You found the job and the person. Pro writes the note for every job you open from here on.'
}

function freshTitle() {
  const { role, fresh } = searchContext()
  return fresh > 0 ? `${fresh} ${role || ''} ${fresh === 1 ? 'role' : 'roles'} posted in the last 24 hours.` : 'Roles the day they post are Pro.'
}

const COPY: Record<PaywallReason, { title: string; body: string }> = {
  notes: {
    title: `That was your ${FREE_NOTES === 3 ? 'third' : 'last'} free note.`,
    body: '',
  },
  ai: {
    title: 'Tailoring from the posting is Pro.',
    body: 'AI reads the job description and your profile, then rewrites the note so it sounds like you and lands with them.',
  },
  web: {
    title: 'Searching the whole web is Pro.',
    body: 'AI looks past the companies we track, opens every link to make sure the job is real, and saves what it finds.',
  },
  email: {
    title: 'Email drafts are Pro.',
    body: 'A subject line and a longer note, for when a LinkedIn connection request is too short.',
  },
  fresh: {
    title: '',
    body: "This is when a note still gets read, before the pile forms. On Free they open tomorrow, once everyone else has seen them too.",
  },
  pricing: {
    title: 'Leadline Pro',
    body: 'Everything you need to reach a real person for every job you want.',
  },
}

const INCLUDED = [
  "Roles the day they're posted, not a day later",
  'A note for every job you open',
  'AI tailoring from the job description',
  'Whole-web search for roles we do not track yet',
  'Email drafts, with subject lines',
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
            <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">Today's roles, a note for every job, AI tailoring, whole-web search and email drafts are on for this workspace.</p>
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
                <p className="mt-1.5 text-xs text-muted">One interview pays for a year of it.</p>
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
