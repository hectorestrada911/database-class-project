import { useEffect, useRef, useState } from 'react'
import { skillLabel } from '../lib/skills'
import { Check, FileText, FileUp, KeyRound, Loader2 } from 'lucide-react'
import { Chip, PageHeader, btn, input } from '../components/ui'
import { api, ago, supabase, workspace, type Profile } from '../lib/api'
import { changePassword } from '../lib/auth'
import { uploadResume } from '../lib/flow'

export default function ProfilePage() {
  const [p, setP] = useState<Profile | null>(null)
  const [form, setForm] = useState({ name: '', school: '', gradYear: '', proof: '' })
  const [saved, setSaved] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [ws, setWs] = useState('')
  const [email, setEmail] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [passwordSaved, setPasswordSaved] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = () =>
    api.profile().then((x) => {
      setP(x)
      setForm({ name: x.display_name ?? '', school: x.school ?? '', gradYear: x.grad_year ? String(x.grad_year) : '', proof: x.proof_point ?? '' })
    })

  useEffect(() => {
    load()
    workspace().then(setWs)
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ''))
  }, [])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await api.updateProfile({ name: form.name, school: form.school, gradYear: form.gradYear ? Number(form.gradYear) : null, proof: form.proof })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      await uploadResume(file)
      await load()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-5">
      <PageHeader eyebrow="Profile" title="Make every message sound like you.">
        Four fields and a resume. That's all Leadline needs to write a first message worth answering.
      </PageHeader>

      <div className="grid gap-8 md:grid-cols-[1.2fr_1fr]">
        <form onSubmit={save} className="space-y-4 rounded-xl border border-line bg-paper p-7">
          <label className="block text-sm font-medium">
            Your name
            <input className={`${input} mt-1.5`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Maya Patel" />
          </label>
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <label className="block text-sm font-medium">
              School
              <input className={`${input} mt-1.5`} value={form.school} onChange={(e) => setForm({ ...form, school: e.target.value })} placeholder="SDSU" />
            </label>
            <label className="block text-sm font-medium">
              Grad year
              <input className={`${input} mt-1.5`} inputMode="numeric" value={form.gradYear} onChange={(e) => setForm({ ...form, gradYear: e.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="2026" />
            </label>
          </div>
          <label className="block text-sm font-medium">
            One line of proof
            <textarea
              className={`${input} mt-1.5`}
              rows={3}
              maxLength={240}
              value={form.proof}
              onChange={(e) => setForm({ ...form, proof: e.target.value })}
              placeholder="I built a scheduling app that 2,000 students use every week"
            />
            <span className="mt-1 block text-xs font-normal text-muted">The one thing you'd want a stranger to know. Specific numbers beat adjectives.</span>
          </label>
          {error && <p className="text-sm text-ember">{error}</p>}
          <button className={btn.primary}>{saved ? <Check className="h-4 w-4" /> : null} {saved ? 'Saved' : 'Save profile'}</button>
        </form>

        <form
          className="mt-10 space-y-4 border-t border-line pt-8"
          onSubmit={async (e) => {
            e.preventDefault()
            setError('')
            if (nextPassword.length < 8) {
              setError('Use at least 8 characters.')
              return
            }
            try {
              await changePassword(nextPassword)
              setNextPassword('')
              setPasswordSaved(true)
              setTimeout(() => setPasswordSaved(false), 2000)
            } catch (err) {
              setError((err as Error).message)
            }
          }}
        >
          <p className="text-sm font-medium">Password</p>
          <p className="text-sm text-muted">{email}</p>
          <input
            type="password"
            autoComplete="new-password"
            value={nextPassword}
            onChange={(e) => setNextPassword(e.target.value)}
            placeholder="New password"
            className={input}
          />
          <button className={btn.ghost}>{passwordSaved ? 'Password saved' : 'Change password'}</button>
        </form>

        <div className="space-y-6">
          <div className="rounded-xl border border-line bg-paper p-7">
            <p className="font-semibold">Resume</p>
            {p?.resume ? (
              <>
                <p className="mt-3 flex items-center gap-2 text-sm">
                  <FileText className="h-4 w-4 text-sage" /> {p.resume.file_name}
                  <span className="text-muted">· {ago(p.resume.uploaded_at)}</span>
                </p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {p.resume.skills.map((s) => (
                    <Chip key={s} tone="good">
                      {skillLabel(s)}
                    </Chip>
                  ))}
                  {p.resume.skills.length === 0 && <span className="text-sm text-muted">No skills recognized yet.</span>}
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">No resume yet. Upload a PDF and Leadline pulls your skills out of it.</p>
            )}
            <button onClick={() => fileRef.current?.click()} disabled={uploading} className={`${btn.ghost} mt-5`}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
              {p?.resume ? 'Replace resume' : 'Upload resume'}
            </button>
            <input ref={fileRef} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </div>

          <div className="rounded-xl bg-ink p-7 text-cream">
            <p className="flex items-center gap-2 font-semibold">
              <KeyRound className="h-4 w-4 text-ember" /> Your private workspace
            </p>
            <p className="mt-2 text-sm text-cream/70">No account, no password. This key lives in your browser and is the only way to read your data.</p>
            <code className="mt-4 block break-all rounded-xl bg-white/10 px-3 py-2 text-xs">{ws}</code>
          </div>
        </div>
      </div>
    </div>
  )
}
