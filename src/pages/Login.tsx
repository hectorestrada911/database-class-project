import { useState, type FormEvent, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { btn, input } from '../components/ui'
import { signIn, signUp, useSession } from '../lib/auth'

/** Email and password. Supabase hashes the password. We never store it. */
export function LoginForm({ onDone, bare = false }: { onDone?: () => void; bare?: boolean }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [create, setCreate] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Use at least 8 characters.')
      return
    }
    setBusy(true)
    try {
      if (create) await signUp(email, password)
      else await signIn(email, password)
      onDone?.()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className={`${bare ? '' : 'mx-auto'} w-full max-w-sm`}>
      {!bare && (
        <>
          <h1 className="font-serif text-4xl leading-tight">{create ? 'Create an account.' : 'Sign in.'}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">Your saved briefs, buy requests, and visits stay with this login.</p>
        </>
      )}
      <label className={`${bare ? 'mt-0' : 'mt-8'} block text-sm text-ink-soft`}>
        Email
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} mt-1.5`} />
      </label>
      <label className="mt-4 block text-sm text-ink-soft">
        Password
        <input
          type="password"
          required
          autoComplete={create ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={`${input} mt-1.5`}
        />
      </label>
      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      <button disabled={busy} className={`${btn.primary} mt-6 h-11 w-full`}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        {create ? 'Create account' : 'Sign in'}
      </button>
      <button
        type="button"
        onClick={() => {
          setCreate(!create)
          setError('')
        }}
        className="mt-4 text-sm text-ink-soft underline decoration-line underline-offset-4 hover:text-ink"
      >
        {create ? 'I already have an account' : 'Create an account'}
      </button>
    </form>
  )
}

export default function LoginPage() {
  const { session, ready } = useSession()
  if (ready && session) return <Navigate to="/" replace />
  return (
    <div className="mx-auto max-w-3xl px-6 py-20">
      <LoginForm />
    </div>
  )
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, ready } = useSession()
  if (!ready) return null
  if (!session) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20">
        <LoginForm />
      </div>
    )
  }
  return children
}
