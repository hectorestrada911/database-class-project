import { useEffect, useMemo, useState } from 'react'
import { skillLabel } from '../lib/skills'
import { Check, ChevronDown, Copy, ExternalLink, Loader2, Lock, Mail, Plus, RefreshCw, Search, Send, Sparkles, Trash2, UserRound, X } from 'lucide-react'
import { Chip, Linkedin, ScoreRing, btn, input } from './ui'
import { STAGES, ago, ai, api, type Channel, type Contact, type ContactRole, type JobDetail, type MessageStatus, type Profile, type Stage } from '../lib/api'
import { draftMessage, fillKeywords, googleXrayUrl, linkedinSearchUrl, roleAndTeam } from '../lib/messages'
import { noteUnlocked, openPaywall, useFreeNote, usePlan } from '../lib/plan'

interface Props {
  jobId: number
  score?: number
  matched: string[]
  profile: Profile | null
  onClose: () => void
  onSavedChange?: (saved: boolean) => void
}

const STATUS_STYLE: Record<MessageStatus, string> = {
  draft: 'bg-sand text-ink-soft',
  sent: 'bg-ink text-cream',
  replied: 'bg-sage text-cream',
}

export default function JobPanel({ jobId, score, matched, profile, onClose, onSavedChange }: Props) {
  const [d, setD] = useState<JobDetail | null>(null)
  const [error, setError] = useState('')
  const [roleId, setRoleId] = useState<number | null>(null)
  const [contactId, setContactId] = useState<number | null>(null)
  const [channel, setChannel] = useState<Channel>('linkedin')
  const [tone, setTone] = useState<'warm' | 'direct'>('warm')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [edited, setEdited] = useState(false)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState<number | null>(null)
  const [newContact, setNewContact] = useState({ name: '', linkedin: '', email: '' })
  const [showDesc, setShowDesc] = useState(false)
  const [me, setMe] = useState({ name: profile?.display_name || '', school: profile?.school || '', proof: profile?.proof_point || '', gradYear: profile?.grad_year ?? null })
  const [showMe, setShowMe] = useState(false)
  const [aiOn, setAiOn] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiNote, setAiNote] = useState('')
  const plan = usePlan()

  useEffect(() => {
    ai.health().then((h) => setAiOn(h.openai))
  }, [])

  const load = () =>
    api
      .job(jobId)
      .then((j) => {
        setD(j)
        setRoleId((r) => r ?? j.roles?.[0]?.contact_role_id ?? null)
      })
      .catch((e) => setError((e as Error).message))

  useEffect(() => {
    setD(null)
    setRoleId(null)
    setContactId(null)
    setEdited(false)
    load()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId])

  const role: ContactRole | undefined = d?.roles?.find((r) => r.contact_role_id === roleId)
  const contact: Contact | undefined = d?.contacts.find((c) => c.contact_id === contactId)
  const resumeSkills = useMemo(() => profile?.resume?.skills ?? [], [profile])
  const shared = useMemo(() => (matched.length ? matched : (d?.skills ?? []).filter((s) => resumeSkills.includes(s))), [matched, d?.skills, resumeSkills])
  const rt = useMemo(() => roleAndTeam(d?.job.title ?? ''), [d?.job.title])

  const draft = useMemo(() => {
    if (!d || !role) return null
    return draftMessage({
      channel,
      roleLabel: role.label,
      contactName: contact?.full_name ?? '',
      company: d.job.company,
      jobTitle: d.job.title,
      level: d.job.level,
      matched: shared,
      sender: me,
      tone,
    })
  }, [d, role, contact, channel, tone, me, shared])

  useEffect(() => {
    if (draft && !edited) {
      setBody(draft.body)
      setSubject(draft.subject ?? '')
    }
  }, [draft, edited])

  // The first free notes are counted the moment a job's note is shown.
  useEffect(() => {
    if (draft) useFreeNote(jobId)
  }, [draft, jobId])
  const gated = !!draft && !noteUnlocked(jobId)

  if (error)
    return (
      <Shell onClose={onClose}>
        <p className="p-8 text-ember">{error}</p>
      </Shell>
    )
  if (!d)
    return (
      <Shell onClose={onClose}>
        <div className="space-y-4 p-8">
          <div className="skeleton h-8 w-2/3 rounded-xl" />
          <div className="skeleton h-5 w-1/3 rounded-xl" />
          <div className="skeleton mt-8 h-40 rounded-xl" />
          <div className="skeleton h-56 rounded-xl" />
        </div>
      </Shell>
    )

  const job = d.job
  const keywords = role ? fillKeywords(role.search_keywords, { company: job.company, role: rt.role, team: rt.team, school: me.school }) : ''
  const overLimit = channel === 'linkedin' && body.length > 300

  async function rewriteWithAI() {
    if (!role || !d) return
    setAiBusy(true)
    setAiNote('')
    try {
      const out = await ai.write({
        channel,
        roleLabel: role.label,
        contactName: contact?.full_name ?? '',
        company: d.job.company,
        jobTitle: d.job.title,
        level: d.job.level,
        description: d.job.description,
        matched: shared,
        sender: me,
        tone,
        draft: { subject, body },
      })
      setBody(out.body)
      if (out.subject) setSubject(out.subject)
      setEdited(true)
    } catch (e) {
      setAiNote((e as Error).message)
    } finally {
      setAiBusy(false)
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(channel === 'email' && subject ? `Subject: ${subject}\n\n${body}` : body)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  async function save(status: MessageStatus) {
    if (!role) return
    setBusy(true)
    try {
      await api.saveMessage({ jobId, roleId: role.contact_role_id, contactId: contact?.contact_id ?? null, channel, subject: channel === 'email' ? subject : null, body, status })
      if (status !== 'draft') onSavedChange?.(true)
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function addContact(rid: number) {
    setBusy(true)
    try {
      const id = await api.saveContact({ jobId, roleId: rid, ...newContact })
      setNewContact({ name: '', linkedin: '', email: '' })
      setAdding(null)
      setContactId(id)
      setRoleId(rid)
      setEdited(false)
      await load()
    } catch (e) {
      alert((e as Error).message.includes('check') ? 'Add a LinkedIn URL (https://linkedin.com/in/...) or a valid email.' : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function setStage(stage: Stage | '') {
    if (stage === '') {
      await api.unsave(jobId)
      onSavedChange?.(false)
    } else {
      await api.setStage(jobId, stage)
      onSavedChange?.(true)
    }
    load()
  }

  async function saveMe() {
    await api.updateProfile({ name: me.name, school: me.school, gradYear: me.gradYear, proof: me.proof })
    setShowMe(false)
    setEdited(false)
  }

  return (
    <Shell onClose={onClose}>
      {/* header */}
      <div className="border-b border-line px-7 pb-6 pt-7">
        <div className="flex items-start gap-4">
          {score !== undefined && <ScoreRing score={score} size={52} />}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ember">{job.company}</p>
            <h2 className="mt-0.5 font-serif text-3xl leading-tight">{job.title}</h2>
            <p className="mt-1 text-sm text-muted">
              {job.location || 'United States'} · Posted {ago(job.posted_at)}
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <a href={job.url} target="_blank" rel="noreferrer" className={btn.ghost}>
            View posting <ExternalLink className="h-4 w-4" />
          </a>
          <select value={d.stage ?? ''} onChange={(e) => setStage(e.target.value as Stage | '')} className="h-9 rounded-lg border border-line bg-paper px-3 text-sm font-medium outline-none">
            <option value="">Not in pipeline</option>
            {STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        {d.skills.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {d.skills.slice(0, 12).map((s) => (
              <Chip key={s} tone={resumeSkills.includes(s) ? 'good' : 'plain'}>
                {skillLabel(s)}
              </Chip>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-8 px-7 py-7">
        {/* people */}
        <section>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Step 1 of 2</p>
          <div className="mt-1 flex items-baseline justify-between">
            <h3 className="font-serif text-2xl">Who to reach</h3>
            <span className="text-xs text-muted">Pick one, then find them</span>
          </div>
          <ul className="mt-4 space-y-2.5">
            {(d.roles ?? []).map((r) => {
              const active = r.contact_role_id === roleId
              const people = d.contacts.filter((c) => c.contact_role_id === r.contact_role_id)
              const kw = fillKeywords(r.search_keywords, { company: job.company, role: rt.role, team: rt.team, school: me.school })
              return (
                <li key={r.contact_role_id} className={`rounded-2xl border transition ${active ? 'border-ink/40 bg-paper shadow-card' : 'border-line bg-paper hover:border-ink/20'}`}>
                  <button
                    className="flex w-full items-start gap-3 p-4 text-left"
                    onClick={() => {
                      setRoleId(r.contact_role_id)
                      setContactId(people[0]?.contact_id ?? null)
                      setEdited(false)
                    }}
                  >
                    <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${active ? 'border-ember bg-ember text-cream' : 'border-line'}`}>
                      {active && <Check className="h-3 w-3" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{r.label}</span>
                      {people.length > 0 && <span className="ml-2 text-xs text-sage">{people.length} saved</span>}
                      <span className="mt-0.5 block text-sm text-ink-soft">{r.why}</span>
                    </span>
                  </button>
                  {active && (
                    <div className="space-y-3 px-4 pb-4 pl-12">
                      <div className="flex flex-wrap gap-2">
                        <a href={linkedinSearchUrl(kw)} target="_blank" rel="noreferrer" className={btn.ghost}>
                          <Linkedin className="h-4 w-4" /> Find on LinkedIn
                        </a>
                        <a href={googleXrayUrl(job.company, r.label === 'Alumni' ? me.school || 'alumni' : kw.replace(job.company, '').trim())} target="_blank" rel="noreferrer" className={btn.ghost}>
                          <Search className="h-4 w-4" /> Search Google
                        </a>
                        <button onClick={() => setAdding(adding === r.contact_role_id ? null : r.contact_role_id)} className={btn.quiet}>
                          <Plus className="h-4 w-4" /> Add who you found
                        </button>
                      </div>
                      {people.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {people.map((p) => (
                            <span key={p.contact_id} className={`inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-2 text-sm ${p.contact_id === contactId ? 'border-ink bg-ink text-cream' : 'border-line bg-paper'}`}>
                              <button
                                onClick={() => {
                                  setContactId(p.contact_id === contactId ? null : p.contact_id)
                                  setEdited(false)
                                }}
                                className="inline-flex items-center gap-1.5"
                              >
                                <UserRound className="h-5 w-5 rounded-full bg-sand p-0.5 text-ink" /> {p.full_name}
                              </button>
                              <button
                                aria-label={`Remove ${p.full_name}`}
                                onClick={async () => {
                                  await api.deleteContact(p.contact_id)
                                  if (contactId === p.contact_id) setContactId(null)
                                  load()
                                }}
                                className="opacity-60 hover:opacity-100"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                      {adding === r.contact_role_id && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault()
                            addContact(r.contact_role_id)
                          }}
                          className="grid gap-2 rounded-2xl bg-sand/60 p-3 sm:grid-cols-2"
                        >
                          <input required minLength={2} value={newContact.name} onChange={(e) => setNewContact({ ...newContact, name: e.target.value })} placeholder="Full name" className={`${input} sm:col-span-2`} />
                          <input value={newContact.linkedin} onChange={(e) => setNewContact({ ...newContact, linkedin: e.target.value })} placeholder="https://linkedin.com/in/…" className={input} />
                          <input type="email" value={newContact.email} onChange={(e) => setNewContact({ ...newContact, email: e.target.value })} placeholder="Email (optional)" className={input} />
                          <button disabled={busy} className={`${btn.primary} sm:col-span-2`}>
                            Save contact
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-muted">Leadline never invents names. Searches open LinkedIn or Google so you choose the real person.</p>
        </section>

        {/* composer */}
        <section>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Step 2 of 2</p>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-serif text-2xl">Your note to {contact?.full_name || (role ? `the ${role.label.toLowerCase()}` : 'them')}</h3>
            <div className="flex items-center gap-2">
              <div className="flex rounded-full bg-sand p-1 text-sm">
                {(['linkedin', 'email'] as const).map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      if (c === 'email' && !plan.pro) return openPaywall('email')
                      setChannel(c)
                      setEdited(false)
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition ${channel === c ? 'bg-paper text-ink shadow-card' : 'text-ink-soft'}`}
                  >
                    {c === 'linkedin' ? <Linkedin className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
                    {c === 'linkedin' ? 'LinkedIn' : 'Email'}
                    {c === 'email' && !plan.pro && <Lock className="h-3 w-3 text-muted" />}
                  </button>
                ))}
              </div>
              <div className="flex rounded-full bg-sand p-1 text-sm">
                {(['warm', 'direct'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      setTone(t)
                      setEdited(false)
                    }}
                    className={`rounded-full px-3 py-1.5 font-medium capitalize transition ${tone === t ? 'bg-paper text-ink shadow-card' : 'text-ink-soft'}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-line bg-paper">
            <button onClick={() => setShowMe(!showMe)} className="flex w-full items-center justify-between px-4 py-3 text-sm">
              <span className="text-ink-soft">
                {me.name ? (
                  <>
                    From <span className="font-medium text-ink">{me.name}</span>
                    {me.school ? `, ${me.school}` : ''}
                  </>
                ) : (
                  <>
                    <span className="font-medium text-ink">Make it yours.</span> Add your name, school and one line of proof.
                  </>
                )}
              </span>
              <ChevronDown className={`h-4 w-4 text-muted transition ${showMe ? 'rotate-180' : ''}`} />
            </button>
            {showMe && (
              <div className="grid gap-2 border-t border-line p-4 sm:grid-cols-3">
                <input value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} placeholder="Your name" className={input} />
                <input value={me.school} onChange={(e) => setMe({ ...me, school: e.target.value })} placeholder="School, e.g. SDSU" className={input} />
                <input
                  value={me.gradYear ?? ''}
                  onChange={(e) => setMe({ ...me, gradYear: e.target.value ? Number(e.target.value) : null })}
                  placeholder="Grad year"
                  inputMode="numeric"
                  className={input}
                />
                <input
                  value={me.proof}
                  onChange={(e) => setMe({ ...me, proof: e.target.value })}
                  placeholder="One line of proof, e.g. I built an app 2,000 students use"
                  className={`${input} sm:col-span-3`}
                  maxLength={240}
                />
                <button onClick={saveMe} className={`${btn.primary} sm:col-span-3`}>
                  Save and rewrite
                </button>
              </div>
            )}
          </div>

          {channel === 'email' && (
            <input
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value)
                setEdited(true)
              }}
              className={`${input} mt-3 font-medium`}
              placeholder="Subject"
            />
          )}
          {gated ? (
            <div className="relative mt-3 overflow-hidden rounded-xl border border-line bg-paper">
              <p aria-hidden className="select-none px-4 py-3 text-[15px] leading-relaxed text-ink blur-[7px]">
                {body}
              </p>
              <div className="absolute inset-0 grid place-items-center bg-gradient-to-t from-paper via-paper/80 to-paper/30 p-5">
                <div className="max-w-sm text-center">
                  <Lock className="mx-auto h-5 w-5 text-muted" />
                  <p className="mt-3 font-serif text-xl leading-snug">
                    Your note to {contact?.full_name || (role?.label || 'them').toLowerCase()} at {job.company} is ready.
                  </p>
                  <p className="mt-2 text-sm text-ink-soft">You've used your {plan.used} free notes. Pro writes one for every job you open.</p>
                  <button onClick={() => openPaywall('notes')} className={`${btn.primary} mt-5 h-10 px-5`}>
                    Unlock with Pro
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <textarea
                value={body}
                onChange={(e) => {
                  setBody(e.target.value)
                  setEdited(true)
                }}
                rows={channel === 'email' ? 12 : 6}
                className={`${input} mt-3 resize-y text-[15px] leading-relaxed`}
              />
              <div className="mt-2 flex items-center justify-between text-xs">
                <button
                  onClick={() => setEdited(false)}
                  className={`inline-flex items-center gap-1 text-muted hover:text-ink ${edited ? '' : 'invisible'}`}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Rewrite from scratch
                </button>
                <span className="flex items-center gap-3 text-muted">
                  {!plan.pro && (
                    <button onClick={() => openPaywall('pricing')} className="hover:text-ink">
                      {plan.left === 0 ? 'Last free note' : `${plan.left} free ${plan.left === 1 ? 'note' : 'notes'} left`}
                    </button>
                  )}
                  {channel === 'linkedin' && <span className={`tabular-nums ${overLimit ? 'font-semibold text-ember' : ''}`}>{body.length} / 300</span>}
                </span>
              </div>
            </>
          )}
          {!gated && (
            <button
              onClick={() => (plan.pro ? rewriteWithAI() : openPaywall('ai'))}
              disabled={plan.pro && (!aiOn || aiBusy)}
              title={plan.pro && !aiOn ? 'Add OPENAI_API_KEY to .env to turn this on' : 'Rewrites using the job description and your profile'}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-ember/40 bg-ember-soft/40 px-4 py-2.5 text-sm font-medium text-ember transition hover:bg-ember-soft disabled:opacity-50"
            >
              {aiBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {aiBusy ? 'Writing…' : plan.pro && !aiOn ? 'AI tailoring is off until an OpenAI key is added' : 'Tailor it with AI using the job description'}
              {!plan.pro && <span className="ml-1 rounded-md border border-ember/30 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Pro</span>}
            </button>
          )}
          {aiNote && <p className="mt-2 text-xs text-ember">{aiNote}</p>}

          <div className={`mt-4 flex flex-wrap gap-2 ${gated ? 'hidden' : ''}`}>
            <button onClick={copy} className={btn.ghost}>
              {copied ? <Check className="h-4 w-4 text-sage" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy'}
            </button>
            {channel === 'linkedin' ? (
              <a href={contact?.linkedin_url || linkedinSearchUrl(keywords)} target="_blank" rel="noreferrer" onClick={copy} className={btn.ghost}>
                <Linkedin className="h-4 w-4" /> Copy & open LinkedIn
              </a>
            ) : (
              <a href={`mailto:${contact?.email ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`} className={btn.ghost}>
                <Mail className="h-4 w-4" /> Open in mail
              </a>
            )}
            <button disabled={busy || overLimit || body.length < 20} onClick={() => save('draft')} className={btn.quiet}>
              Save draft
            </button>
            <button disabled={busy || overLimit || body.length < 20} onClick={() => save('sent')} className={`${btn.ember} ml-auto`}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} I sent it
            </button>
          </div>

          {d.messages.length > 0 && (
            <ul className="mt-6 space-y-2">
              {d.messages.map((m) => {
                const r = d.roles?.find((x) => x.contact_role_id === m.contact_role_id)
                const who = d.contacts.find((c) => c.contact_id === m.contact_id)?.full_name
                return (
                  <li key={m.message_id} className="rounded-2xl border border-line bg-paper p-4 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLE[m.status]}`}>{m.status}</span>
                      <span className="font-medium">{who || r?.label}</span>
                      <span className="text-muted">
                        {m.channel === 'linkedin' ? 'LinkedIn' : 'Email'} · {ago(m.sent_at || m.created_at)}
                      </span>
                      <span className="ml-auto flex gap-1">
                        {m.status === 'draft' && (
                          <button onClick={() => api.setMessageStatus(m.message_id, 'sent').then(load)} className={btn.quiet}>
                            Mark sent
                          </button>
                        )}
                        {m.status === 'sent' && (
                          <button onClick={() => api.setMessageStatus(m.message_id, 'replied').then(load)} className={btn.quiet}>
                            They replied
                          </button>
                        )}
                        <button aria-label="Delete message" onClick={() => api.deleteMessage(m.message_id).then(load)} className="rounded-full p-1.5 text-muted hover:bg-sand hover:text-ember">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 text-ink-soft">{m.body}</p>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {/* description */}
        <section className="border-t border-line pt-6">
          <button onClick={() => setShowDesc(!showDesc)} className="flex w-full items-center justify-between font-serif text-2xl">
            About the role <ChevronDown className={`h-5 w-5 text-muted transition ${showDesc ? 'rotate-180' : ''}`} />
          </button>
          {showDesc && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{job.description || 'No description was published with this posting.'}</p>}
        </section>
      </div>
    </Shell>
  )
}

function Shell({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div className="slide-in relative h-full w-full max-w-2xl overflow-y-auto bg-cream shadow-lift">
        <button onClick={onClose} aria-label="Close panel" className="absolute right-4 top-4 z-10 rounded-full bg-paper p-2 text-muted shadow-card transition hover:text-ink">
          <X className="h-5 w-5" />
        </button>
        {children}
      </div>
    </div>
  )
}
