import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'
import { ai } from '../lib/api'

export default function ReviewButton({ email }: { email?: string | null }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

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
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="shine halo halo-light inline-flex h-8 items-center whitespace-nowrap rounded-lg bg-ink px-3 text-sm font-medium text-cream"
      >
        Leave a review
      </button>
      {open &&
        createPortal(
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-6 sm:p-10" onMouseDown={() => setOpen(false)}>
          <form
            onSubmit={send}
            onMouseDown={(e) => e.stopPropagation()}
            className="rise grid max-h-[94vh] w-full max-w-6xl grid-cols-1 items-center gap-8 overflow-y-auto rounded-3xl border border-line bg-paper p-6 shadow-lift sm:p-10 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-14"
          >
            <img
              src="/leadline-qr.svg"
              width={720}
              height={720}
              alt="QR code that opens Leadline"
              className="mx-auto rounded-3xl bg-white p-4"
              style={{ width: 'min(62vh, 34rem)', height: 'min(62vh, 34rem)' }}
            />
            <div className="min-w-0">
              <p className="font-serif text-4xl leading-tight text-ink sm:text-5xl">Scan to open Leadline</p>
              <p className="mt-3 text-lg text-ink-soft">Hold your phone up. This opens the live site.</p>
              <label htmlFor="review-note" className="mt-8 block text-lg font-medium text-ink">
                What should we improve?
              </label>
              <textarea
                id="review-note"
                value={note}
                onChange={(e) => {
                  setNote(e.target.value)
                  setDone(false)
                }}
                rows={4}
                maxLength={2000}
                placeholder="A critique, or one thing to fix"
                className="mt-3 w-full resize-none rounded-2xl border border-line bg-transparent px-4 py-3 text-lg leading-relaxed text-ink outline-none placeholder:text-muted focus:border-ink/40"
              />
              {error && <p className="mt-3 text-base text-red-400">{error}</p>}
              {done && <p className="mt-3 text-base text-sage">Saved. Thank you.</p>}
              <button
                type="submit"
                disabled={busy || note.trim().length < 2}
                className="mt-4 inline-flex h-12 items-center gap-2 rounded-xl bg-ink px-5 text-base font-medium text-cream transition hover:bg-ink/85 disabled:opacity-40"
              >
                {done ? <Check className="h-4 w-4 text-sage" /> : null}
                {busy ? 'Saving' : done ? 'Saved' : 'Save'}
              </button>
            </div>
          </form>
        </div>,
        document.body,
        )}
    </div>
  )
}
