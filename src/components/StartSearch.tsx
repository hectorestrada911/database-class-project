import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Loader2, Paperclip, Search } from 'lucide-react'
import { uploadResume } from '../lib/flow'

const SUGGESTIONS = ['Software engineer', 'Data analyst', 'Product manager']

export default function StartSearch({ dark: _dark = false }: { dark?: boolean }) {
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
        className={`flex h-12 items-center gap-2 rounded-xl border pl-3.5 pr-1.5 transition focus-within:ring-4 $1`}
      >
        <Search className={`h-4 w-4 shrink-0 $1`} />
        <input
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="Role you want, e.g. software engineer"
          className={`min-w-0 flex-1 bg-transparent text-[15px] outline-none ${'text-ink placeholder:text-muted'}`}
          aria-label="Role you want"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          title="Match against your resume"
          className={`hidden h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm transition sm:inline-flex $1`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
          {busy ? 'Reading…' : 'Resume'}
        </button>
        <button type="submit" disabled={role.trim().length < 2 || busy} className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition disabled:opacity-40 $1`}>
          Search <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <input ref={fileRef} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </form>

      <p className={`mt-3 flex flex-wrap items-center gap-x-1 text-sm $1`}>
        Try{" "}
        {SUGGESTIONS.map((s, i) => (
          <span key={s}>
            <button type="button" onClick={() => go(s)} className={`underline decoration-1 underline-offset-4 transition $1`}>
              {s.toLowerCase()}
            </button>
            {i < SUGGESTIONS.length - 1 ? ", " : ""}
          </span>
        ))}
        <span className="sm:hidden">
          , or{' '}
          <button type="button" onClick={() => fileRef.current?.click()} className="underline underline-offset-4">
            upload a resume
          </button>
        </span>
      </p>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  )
}
