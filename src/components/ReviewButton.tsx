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
        className="shine halo halo-light inline-flex h-8 items-center whitespace-nowrap rounded-lg bg-ink px-2.5 text-sm font-medium text-cream sm:px-3"
      >
        <span className="sm:hidden">Review</span>
        <span className="hidden sm:inline">Leave a review</span>
      </button>
      {open &&
        createPortal(
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/80 p-3 sm:items-center sm:p-10" onMouseDown={() => setOpen(false)}>
          <form
            onSubmit={send}
            onMouseDown={(e) => e.stopPropagation()}
            className="rise grid max-h-[92vh] w-full max-w-6xl grid-cols-1 items-center gap-5 overflow-y-auto rounded-3xl border border-line bg-paper p-5 shadow-lift sm:gap-8 sm:p-10 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-14"
          >
            <div className="order-2 min-w-0 lg:order-2">
              <p className="hidden font-serif text-4xl leading-tight text-ink lg:block lg:text-5xl">Scan to open Leadline</p>
              <p className="hidden text-lg text-ink-soft lg:mt-3 lg:block">Hold your phone up. This opens the live site.</p>
              <label htmlFor="review-note" className="block text-xl font-medium text-ink lg:mt-8 lg:text-lg">
                What should we improve?
              </label>
              <textarea
                id="review-note"
                value={note}
                onChange={(e) => {
                  setNote(e.target.value)
                  setDone(false)
                }}
                rows={5}
                maxLength={2000}
                placeholder="A critique, or one thing to fix"
                className="mt-3 w-full resize-none rounded-2xl border border-line bg-transparent px-4 py-3 text-base leading-relaxed text-ink outline-none placeholder:text-muted focus:border-ink/40 lg:text-lg"
              />
              {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
              {done && <p className="mt-3 text-sm text-sage">Saved. Thank you.</p>}
              <button
                type="submit"
                disabled={busy || note.trim().length < 2}
                className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 text-base font-medium text-cream transition hover:bg-ink/85 disabled:opacity-40 lg:w-auto"
              >
                {done ? <Check className="h-4 w-4" /> : null}
                {busy ? 'Saving' : done ? 'Saved' : 'Save'}
              </button>
            </div>
            <img
              src="/leadline-qr.svg"
              width={720}
              height={720}
              alt="QR code that opens Leadline"
              className="review-qr order-3 mx-auto rounded-xl bg-white p-1.5 lg:order-1 lg:rounded-3xl lg:p-4"
            />
          </form>
        </div>,
        document.body,
        )}
    </div>
  )
}
