import { useEffect, useRef, useState } from 'react'
import { Check, Share } from 'lucide-react'
import { ai } from '../lib/api'

const SITE = 'https://database-class-project-lig4.vercel.app'

export default function ReviewButton({ email }: { email?: string | null }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [shared, setShared] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  async function share() {
    const payload = { title: 'Leadline', text: 'Reach the right person for a job.', url: SITE }
    try {
      if (navigator.share) {
        await navigator.share(payload)
      } else {
        await navigator.clipboard.writeText(SITE)
      }
      setShared(true)
      window.setTimeout(() => setShared(false), 1800)
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      try {
        await navigator.clipboard.writeText(SITE)
        setShared(true)
        window.setTimeout(() => setShared(false), 1800)
      } catch {
        setError('Copy the link from the address bar.')
      }
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await ai.review(note, email)
      setNote('')
      setDone(true)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`inline-flex h-8 items-center rounded-md px-2.5 text-sm transition ${open ? 'text-ink' : 'text-muted hover:text-ink'}`}
      >
        Review
      </button>
      {open && (
        <div className="rise absolute right-0 top-11 z-40 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-line bg-paper p-4 shadow-lift">
          <div className="flex items-center gap-4">
            <img src="/leadline-qr.svg" width={112} height={112} alt="QR code that opens Leadline" className="h-28 w-28 shrink-0 rounded-xl bg-white p-2" />
            <div className="min-w-0">
              <p className="text-[15px] font-medium text-ink">Scan to open Leadline</p>
              <p className="mt-1 text-xs leading-snug text-muted">The live site. Share sends the full link.</p>
              <button type="button" onClick={share} className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium text-ink transition hover:border-ink/40">
                {shared ? <Check className="h-3.5 w-3.5 text-sage" /> : <Share className="h-3.5 w-3.5" />}
                {shared ? 'Shared' : 'Share'}
              </button>
            </div>
          </div>
          <form onSubmit={send} className="mt-4 border-t border-line pt-4">
            <label htmlFor="review-note" className="text-sm font-medium text-ink">
              What should we improve?
            </label>
            <textarea
              id="review-note"
              value={note}
              onChange={(e) => {
                setNote(e.target.value)
                setDone(false)
              }}
              rows={3}
              maxLength={2000}
              placeholder="A critique, or one thing to fix"
              className="mt-2 w-full resize-none rounded-xl border border-line bg-transparent px-3 py-2.5 text-sm leading-relaxed text-ink outline-none placeholder:text-muted focus:border-ink/40"
            />
            {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
            {done && <p className="mt-2 text-sm text-sage">Saved. Thank you.</p>}
            <button
              type="submit"
              disabled={busy || note.trim().length < 2}
              className="mt-3 inline-flex h-9 items-center rounded-lg bg-ink px-3.5 text-sm font-medium text-cream transition hover:bg-ink/85 disabled:opacity-40"
            >
              {busy ? 'Sending' : 'Send review'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
