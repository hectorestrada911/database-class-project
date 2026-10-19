import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, FileUp, Loader2, Search } from 'lucide-react'
import { uploadResume } from '../lib/flow'

const SUGGESTIONS = ['Software engineer', 'Data analyst', 'Product manager', 'Machine learning engineer', 'Frontend engineer']

export default function StartSearch({ dark = false }: { dark?: boolean }) {
  const nav = useNavigate()
  const [role, setRole] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const go = (r: string, extra = '') => nav(`/find?role=${encodeURIComponent(r.trim())}${extra}`)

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
        }}
        className={`flex items-center gap-2 rounded-full border p-1.5 pl-5 shadow-lift transition focus-within:ring-4 ${dark ? 'border-white/15 bg-white/10 focus-within:ring-white/10' : 'border-line bg-white focus-within:ring-ink/5'}`}
      >
        <Search className={`h-5 w-5 shrink-0 ${dark ? 'text-cream/60' : 'text-muted'}`} />
        <input
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="What role do you want? e.g. software engineer"
          className={`min-w-0 flex-1 bg-transparent py-2 text-base outline-none ${dark ? 'text-cream placeholder:text-cream/50' : 'placeholder:text-muted/70'}`}
          aria-label="Role you want"
        />
        <button type="submit" disabled={role.trim().length < 2 || busy} className="inline-flex items-center gap-2 rounded-full bg-ember px-5 py-3 text-sm font-semibold text-white transition hover:brightness-105 disabled:opacity-60">
          Find jobs <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-medium transition ${dark ? 'border-white/20 text-cream hover:bg-white/10' : 'border-ink/15 bg-paper hover:border-ink/40'}`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
          {busy ? 'Reading your resume…' : 'Or drop in your resume'}
        </button>
        <input ref={fileRef} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <span className={dark ? 'text-cream/50' : 'text-muted'}>Try</span>
        {SUGGESTIONS.slice(0, 3).map((s) => (
          <button key={s} type="button" onClick={() => go(s)} className={`rounded-full px-2.5 py-1 underline-offset-4 transition hover:underline ${dark ? 'text-cream/80' : 'text-ink-soft'}`}>
            {s}
          </button>
        ))}
      </div>
      {error && <p className="mt-3 text-sm text-ember">{error}</p>}
    </div>
  )
}
