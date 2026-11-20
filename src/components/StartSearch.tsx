import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Loader2, Paperclip, Search } from 'lucide-react'
import { uploadResume } from '../lib/flow'

/**
 * The search box. `hint` is a role being typed into the empty field by the
 * page, so the box demos itself; it disappears the moment the user types.
 */
export default function StartSearch({ hint = '', to = '/find', cta = 'Search', focus = true, big = false }: { hint?: string; to?: '/find' | '/today'; cta?: string; focus?: boolean; big?: boolean }) {
  const nav = useNavigate()
  const [role, setRole] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const go = (r: string, extra = '') => nav(`${to}?role=${encodeURIComponent(r.trim())}${extra}`)

  async function onFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const up = await uploadResume(file)
      go(role || up.role || 'software engineer', `&resume=${up.resumeId}`)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (role.trim().length > 1) go(role)
          else if (hint) go(hint)
        }}
        className={`flex items-center gap-2 border bg-paper shadow-card transition focus-within:border-ink/40 focus-within:ring-4 focus-within:ring-ink/5 ${
          big ? 'h-16 rounded-2xl border-white/15 pl-5 pr-2.5 text-lg sm:h-[4.5rem] sm:pl-6 sm:pr-3' : 'h-14 rounded-xl border-line pl-4 pr-2 text-base'
        }`}
      >
        <Search className={`shrink-0 text-muted ${big ? 'h-5 w-5' : 'h-4 w-4'}`} />
        <div className="relative min-w-0 flex-1">
          <input
            autoFocus={focus}
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder={hint ? '' : 'Role you want'}
            className="w-full bg-transparent text-ink outline-none placeholder:text-muted"
            aria-label="Role you want"
          />
          {!role && hint && (
            <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-nowrap text-muted">
              {hint}
              <span className="caret ml-px inline-block h-[1.2em] w-px bg-ink-soft" />
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          title="Match against your resume"
          aria-label="Upload resume"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-ink-soft transition hover:bg-sand hover:text-ink"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
          <span className="hidden sm:inline">{busy ? 'Reading…' : 'Resume'}</span>
        </button>
        <button type="submit" disabled={busy} aria-label={cta || 'Go'} className={`inline-flex shrink-0 items-center justify-center gap-1.5 bg-ink font-medium text-cream transition hover:bg-ink/85 disabled:opacity-40 ${big ? 'h-11 rounded-xl text-[15px] sm:h-12' : 'h-10 rounded-lg text-sm'} ${cta ? (big ? 'px-4 sm:px-5' : 'px-4') : 'w-10'}`}>
          {cta} <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <input ref={fileRef} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </form>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  )
}
