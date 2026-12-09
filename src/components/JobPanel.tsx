import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { ArrowLeft, ArrowRight, Briefcase, Check, ChevronDown, Copy, ExternalLink, FileText, Loader2, Lock, Mail, RefreshCw, Send, Sparkles, Trash2, X } from 'lucide-react'
import { Chip, CopyLink, Linkedin, copyText, input } from './ui'
import { CompanyIcon } from './JobRow'
import { brand } from '../lib/companies'
import { STAGES, ago, ai, api, place, type Channel, type Contact, type ContactRole, type JobDetail, type MessageStats, type MessageStatus, type Profile, type Stage } from '../lib/api'
import { captureTemplate, draftMessage, fillKeywords, googleXrayUrl, linkedinSearchUrl, roleAndTeam } from '../lib/messages'
import { deleteVoice, saveVoice, setDefaultVoice, updateVoice, useVoices, VOICES, type Voice } from '../lib/voices'
import { skillLabel } from '../lib/skills'
import { GENERIC } from '../lib/tailor'
import { OPEN_ACCESS, TESTING, noteUnlocked, openPaywall, useFreeNote, usePlan } from '../lib/plan'
import { RESUME_URL } from '../lib/resume-link'
import { lookupCounts, noteLookup, noteSent, useLookups } from '../lib/lookups'
import TailorPanel from './TailorPanel'
import { LoginForm } from '../pages/Login'

interface Props {
  jobId: number
  /** Which person to open on. Defaults to the first one for this job. */
  roleId?: number | null
  score?: number
  matched: string[]
  profile: Profile | null
  onClose: () => void
  /** Where "Next job" goes once this one is sent. Without it the sheet closes. */
  onNext?: () => void
  onSavedChange?: (saved: boolean) => void
}

const STATUS_NAME: Record<MessageStatus, string> = { draft: 'Draft', sent: 'Sent', replied: 'Replied' }

const big = 'inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40'
const solid = `${big} bg-ink text-cream hover:bg-ink/85`
const outline = `${big} border border-line text-ink hover:border-ink/40`
const quiet = 'inline-flex items-center gap-1.5 text-sm text-ink-soft transition hover:text-ink'
const pill = (on: boolean) =>
  `inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium transition ${on ? 'border-ink bg-ink text-cream' : 'border-line text-ink-soft hover:border-ink/40 hover:text-ink'}`
const seg = (on: boolean) => `inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium capitalize transition ${on ? 'bg-ink text-cream' : 'text-ink-soft hover:text-ink'}`
const bubble =
  'block w-full resize-none overflow-hidden rounded-2xl border border-line bg-paper px-5 py-4 text-[17px] leading-[1.6] text-ink outline-none transition focus:border-ink/40'
const nameInput =
  'h-10 w-44 rounded-xl border border-line bg-transparent px-3.5 text-[15px] text-ink outline-none transition placeholder:text-muted focus:border-ink/40'

/**
 * A job, opened. Three things to do, one at a time: copy the message, find
 * the person, send it. Each gives way to the next as it is done. Everything
 * else is one click away and out of sight.
 */
export default function JobPanel({ jobId, roleId: startRole = null, score, matched, profile, onClose, onNext, onSavedChange }: Props) {
  const [d, setD] = useState<JobDetail | null>(null)
  const [error, setError] = useState('')
  const [roleId, setRoleId] = useState<number | null>(null)
  const [contactId, setContactId] = useState<number | null>(null)
  const [toName, setToName] = useState('')
  const [profileLink, setProfileLink] = useState('')
  const [saving, setSaving] = useState(false)
  const [channel, setChannel] = useState<Channel>('linkedin')
  const [tone, setTone] = useState<'warm' | 'direct'>('warm')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [edited, setEdited] = useState(false)
  const [copied, setCopied] = useState(false)
  const [copiedWhich, setCopiedWhich] = useState<'note' | 'message' | ''>('')
  const [followUp, setFollowUp] = useState('')
  const [followEdited, setFollowEdited] = useState(false)
  const follow = useRef<HTMLTextAreaElement>(null)
  const [found, setFound] = useState(false)
  const [justSent, setJustSent] = useState(false)
  const [again, setAgain] = useState(false)
  const [kept, setKept] = useState(false)
  const [sendNote, setSendNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [adjust, setAdjust] = useState(false)
  const [about, setAbout] = useState(false)
  const [me, setMe] = useState({ name: profile?.display_name || '', school: profile?.school || '', proof: profile?.proof_point || '', gradYear: profile?.grad_year ?? null })
  const [aiOn, setAiOn] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiNote, setAiNote] = useState('')
  const [fit, setFit] = useState(false)
  const [sendAs, setSendAs] = useState<'note' | 'message'>('message')
  const [withLink, setWithLink] = useState(true)
  const [withResume, setWithResume] = useState(true)
  const [stats, setStats] = useState<MessageStats | null>(null)
  const [view, setView] = useState(0)
  const dir = useRef(1)
  const scroller = useRef<HTMLDivElement>(null)
  const advance = useRef(0)
  const voices = useVoices()
  const lookups = useLookups()
  const reach = lookupCounts(lookups)
  const voiceList = useMemo(() => [...VOICES, ...voices.custom], [voices])
  const voice: Voice = voiceList.find((v) => v.id === voices.defaultId) ?? VOICES[0]
  const note = useRef<HTMLTextAreaElement>(null)
  const fitOpen = useRef(false)
  fitOpen.current = fit
  const plan = usePlan()

  useEffect(() => {
    ai.health().then((h) => setAiOn(h.openai))
  }, [])

  useEffect(() => {
    api.messageStats().then(setStats).catch(() => {})
  }, [jobId, justSent])

  const load = () =>
    api
      .job(jobId)
      .then((j) => {
        setD(j)
        const known = j.contacts[0]
        setRoleId((r) => r ?? known?.contact_role_id ?? j.roles?.find((x) => x.contact_role_id === startRole)?.contact_role_id ?? j.roles?.[0]?.contact_role_id ?? null)
        setContactId((id) => id ?? known?.contact_id ?? null)
        if (known) setFound(true)
      })
      .catch((e) => setError((e as Error).message))

  useEffect(() => {
    setD(null)
    setRoleId(null)
    setContactId(null)
    setToName('')
    setProfileLink('')
    setSaving(false)
    setEdited(false)
    setFollowEdited(false)
    setCopied(false)
    setCopiedWhich('')
    setFound(false)
    setJustSent(false)
    setAgain(false)
    setAdjust(false)
    setAbout(false)
    setFit(false)
    setView(0)
    dir.current = 1
    clearTimeout(advance.current)
    scroller.current?.scrollTo({ top: 0 })
    load()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !fitOpen.current && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId])

  const role: ContactRole | undefined = d?.roles?.find((r) => r.contact_role_id === roleId)
  const contact: Contact | undefined = d?.contacts.find((c) => c.contact_id === contactId)
  const resumeSkills = useMemo(() => profile?.resume?.skills ?? [], [profile])
  // What the note can name: skills on both the job and the resume, minus ones too vague to say ("I work in Git").
  const shared = useMemo(
    () => (matched.length ? matched : (d?.skills ?? []).filter((s) => resumeSkills.includes(s))).filter((s) => !GENERIC.test(s)),
    [matched, d?.skills, resumeSkills],
  )
  const rt = useMemo(() => roleAndTeam(d?.job.title ?? ''), [d?.job.title])
  const theirName = contact?.full_name ?? toName.trim()

  const draft = useMemo(() => {
    if (!d || !role) return null
    return draftMessage({
      channel,
      roleLabel: role.label,
      contactName: theirName,
      company: d.job.company,
      jobTitle: d.job.title,
      level: d.job.level,
      matched: shared,
      sender: me,
      tone,
      link: withLink ? d.job.url : '',
      resume: withResume ? RESUME_URL : '',
      ask: voice.template ? undefined : voice.ask,
      template: voice.template,
    })
  }, [d, role, theirName, channel, tone, me, shared, withLink, withResume, voice])

  useEffect(() => {
    if (draft && !edited) {
      setBody(draft.body)
      setSubject(draft.subject ?? '')
    }
    if (draft && !followEdited) setFollowUp(draft.followUp ?? '')
  }, [draft, edited, followEdited])

  // The first free notes are counted the moment a job's note is shown.
  useEffect(() => {
    if (draft) useFreeNote(jobId)
  }, [draft, jobId])
  const gated = !!draft && !noteUnlocked(jobId)

  const sentMsgs = d?.messages.filter((m) => m.status !== 'draft') ?? []
  const sent = justSent || sentMsgs.length > 0
  const working = !sent

  // The note is as tall as what it says, so there is never a box to scroll inside.
  useLayoutEffect(() => {
    for (const el of [note.current, follow.current]) {
      if (!el) continue
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight + 2}px`
    }
  }, [body, followUp, channel, gated, working, again, d, view, sendAs])

  if (error)
    return (
      <Shell onClose={onClose}>
        {/sign in/i.test(error) ? (
          <div className="px-6 py-16">
            <LoginForm onDone={() => { setError(''); load() }} />
          </div>
        ) : (
          <p className="p-8 text-red-400">{error}</p>
        )}
      </Shell>
    )
  if (!d)
    return (
      <Shell onClose={onClose}>
        <div className="space-y-4 px-6 pt-9 sm:px-10">
          <div className="skeleton h-12 w-12 rounded-2xl" />
          <div className="skeleton h-7 w-2/3 rounded-full" />
          <div className="skeleton h-4 w-1/3 rounded-full" />
          <div className="skeleton !mt-12 h-44 rounded-2xl" />
          <div className="skeleton h-11 w-36 rounded-xl" />
        </div>
      </Shell>
    )

  const job = d.job
  const roles = d.roles ?? []
  const keywords = role ? fillKeywords(role.search_keywords, { company: job.company, role: rt.role, team: rt.team, school: me.school }) : ''
  const overLimit = channel === 'linkedin' && sendAs === 'note' && body.length > 300
  const people = d.contacts.filter((c) => c.contact_role_id === roleId)
  const whoLower = theirName || (role?.label || 'them').toLowerCase()
  const linkedinHref = contact?.linkedin_url || linkedinSearchUrl(keywords)
  const done = [copied, found || people.length > 0 || toName.trim().length >= 2]

  function pickRole(id: number, keepNote = false) {
    const known = d?.contacts.find((c) => c.contact_role_id === id)
    setRoleId(id)
    setContactId(keepNote ? null : (known?.contact_id ?? null))
    setToName('')
    setSaving(false)
    setCopied(false)
    if (keepNote) {
      setAgain(true)
      setEdited(true)
      setFound(false)
      setBody((b) => b.replace(/^Hey(?: [^!\n]{0,40})?!/, 'Hey!'))
    } else {
      setEdited(false)
      setFound(!!known)
    }
  }

  /** Typing their name puts it in the greeting, without undoing anything already rewritten by hand. */
  function nameThem(v: string) {
    setToName(v)
    setCopied(false)
    const one = v.trim().split(/\s+/)[0]
    if (edited) setBody((b) => b.replace(/^Hey(?: [^!\n]{0,40})?!/, one ? `Hey ${one}!` : 'Hey!'))
  }

  async function rewriteWithAI() {
    if (!role) return
    setAiBusy(true)
    setAiNote('')
    try {
      const out = await ai.write({
        channel,
        roleLabel: role.label,
        contactName: theirName,
        company: job.company,
        jobTitle: job.title,
        level: job.level,
        description: job.description,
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

  /** Moves to a step. The new one slides in from the side it lives on. */
  function go(i: number) {
    clearTimeout(advance.current)
    setView((v) => {
      if (i !== v) dir.current = i > v ? 1 : -1
      return i
    })
    scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  /** Copies, and a beat later moves on, so the check is seen before it goes. */
  async function copy(which: 'note' | 'message' = 'note', moveOn = true) {
    const text = which === 'message' ? followUp : channel === 'email' && subject ? `Subject: ${subject}\n\n${body}` : body
    await copyText(text)
    setCopied(true)
    setCopiedWhich(which)
    if (!moveOn) return
    const from = view
    clearTimeout(advance.current)
    advance.current = window.setTimeout(() => go(Math.min(2, from + 1)), 700)
  }

  function keep() {
    if (!role) return
    const template = captureTemplate(body, {
      channel,
      roleLabel: role.label,
      contactName: theirName,
      company: job.company,
      jobTitle: job.title,
      level: job.level,
      matched: shared,
      sender: me,
      tone,
      link: withLink ? job.url : '',
      resume: withResume ? RESUME_URL : '',
    })
    if (voice.custom) updateVoice(voice.id, template)
    else saveVoice('Mine', template)
    setKept(true)
    setCopied(false)
  }

  async function save(status: MessageStatus) {
    if (!role) return
    setBusy(true)
    setSendNote('')
    try {
      await api.saveMessage({ jobId, roleId: role.contact_role_id, contactId: contact?.contact_id ?? null, channel, subject: channel === 'email' ? subject : null, body, status, kind: voice.name })
      if (status !== 'draft') {
        onSavedChange?.(true)
        setJustSent(true)
        setAgain(false)
        if (channel === 'linkedin') noteSent({ jobId, company: job.company, role: role.label, name: theirName })
      }
      await load()
      api.messageStats().then(setStats).catch(() => {})
    } catch (e) {
      const message = (e as Error).message
      if (/20 messages/i.test(message)) setSendNote('You can send 20 messages a day. Try again tomorrow.')
      else setError(message)
    } finally {
      setBusy(false)
    }
  }

  async function savePerson() {
    if (!roleId) return
    setBusy(true)
    try {
      const id = await api.saveContact({ jobId, roleId, name: toName.trim(), linkedin: profileLink.trim(), email: '' })
      setProfileLink('')
      setSaving(false)
      setContactId(id)
      setFound(true)
      await load()
    } catch (e) {
      alert((e as Error).message.includes('check') ? 'Paste their LinkedIn link. It starts with https://linkedin.com/in/' : (e as Error).message)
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
    setEdited(false)
  }

  const kind: 'note' | 'message' = channel === 'linkedin' && sendAs === 'message' ? 'message' : 'note'
  const copyLabel = channel === 'linkedin' && sendAs === 'note' ? 'Copy note' : 'Copy message'
  const firstName = theirName.split(/\s+/)[0]
  const sendSteps =
    channel !== 'linkedin'
      ? ['Open an email to them', 'Paste the message', 'Send it']
      : sendAs === 'message'
        ? [`Open ${firstName ? `${firstName}’s` : 'their'} profile`, 'Press Message', 'Paste and send']
        : [`Open ${firstName ? `${firstName}’s` : 'their'} profile`, 'Press Connect, then Add a note', 'Paste and send']

  return (
    <>
      <Shell onClose={onClose} scroller={scroller}>
        <div key={jobId} className="step-in relative">
          <div className="relative px-5 pb-8 pt-8 sm:px-9 sm:pt-10">
            {/* the job */}
            <header className="flex items-start gap-4 pr-10 sm:gap-5">
              <CompanyIcon name={job.company} className="h-14 w-14 rounded-2xl" />
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-[15px] font-medium text-ink-soft">{brand(job.company)}</p>
                <h2 className="mt-0.5 font-serif text-[1.65rem] leading-[1.12] sm:text-[1.9rem]">{job.title}</h2>
              </div>
            </header>
            <p className="mt-4 flex flex-wrap gap-1.5">
              {[
                place(job),
                ago(job.posted_at),
                job.level === 'new_grad' ? 'New grad' : job.level === 'intern' ? 'Internship' : '',
                shared[0] ? `Asks for ${skillLabel(shared[0])}` : '',
              ]
                .filter(Boolean)
                .map((t) => (
                  <span key={t} className="inline-flex h-7 items-center rounded-full bg-sand px-3 text-[13px] font-medium text-ink-soft">
                    {t}
                  </span>
                ))}
              {score !== undefined && <span className="inline-flex h-7 items-center rounded-full bg-sage-soft px-3 text-[13px] font-medium text-sage">{Math.round(score)}% fit</span>}
            </p>
            <p className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1">
              <a href={job.url} target="_blank" rel="noreferrer" className={quiet}>
                <ExternalLink className="h-4 w-4" /> See the posting
              </a>
              <CopyLink url={job.url} className={quiet} label="Copy its link" />
              {d.stage === 'applied' ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-sage">
                  <Check className="h-4 w-4" /> Applied
                </span>
              ) : sent ? (
                <button onClick={() => setStage('applied')} className={quiet}>
                  I applied
                </button>
              ) : null}
            </p>
            {sendNote && <p className="mt-3 text-sm text-red-400">{sendNote}</p>}

            {/* sent */}
            {!working && (
              <section className="rise mt-7 rounded-2xl border border-line bg-paper p-6 sm:p-8">
                <div className="flex items-center gap-4">
                  <span className="relative grid h-14 w-14 shrink-0 place-items-center">
                    <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90" aria-hidden>
                      <circle cx="28" cy="28" r="26" fill="none" stroke="var(--color-sage)" strokeWidth="2.5" strokeLinecap="round" className="ring-draw" style={{ '--len': 164 } as CSSProperties} />
                    </svg>
                    <span className="pop grid h-10 w-10 place-items-center rounded-full bg-sage text-cream">
                      <Check className="h-5 w-5" strokeWidth={3} />
                    </span>
                  </span>
                  <div>
                    <h3 className="font-serif text-[1.7rem] leading-tight">Sent.</h3>
                    <p className="text-[15px] text-ink-soft">It is in your Sent list. We will ask if they replied.</p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button onClick={onNext ?? onClose} className={solid}>
                    Next job <ArrowRight className="h-4 w-4" />
                  </button>
                  {sentMsgs[0]?.status === 'sent' && (
                    <button
                      onClick={() =>
                        api.setMessageStatus(sentMsgs[0].message_id, 'replied').then(() => {
                          load()
                          api.messageStats().then(setStats).catch(() => {})
                        })
                      }
                      className={`${outline} text-sage`}
                    >
                      They replied
                    </button>
                  )}
                </div>

                <div className="mt-7 border-t border-line pt-6">
                  <p className="text-[15px] font-medium text-ink">Same note for someone else at {brand(job.company)}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {roles.map((r) => {
                      const wrote = sentMsgs.some((m) => m.contact_role_id === r.contact_role_id)
                      const on = again && r.contact_role_id === roleId
                      return (
                        <button key={r.contact_role_id} aria-pressed={on} onClick={() => pickRole(r.contact_role_id, true)} className={`${pill(on)} gap-1.5`}>
                          {wrote && <Check className="h-3.5 w-3.5 text-sage" />}
                          {r.label}
                        </button>
                      )
                    })}
                  </div>
                  {again && role && <p className="row-in mt-3 max-w-md text-[15px] leading-relaxed text-ink-soft">{role.why}</p>}
                </div>

                {again && (
                  <div className="rise mt-6">
                    <label className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px] text-ink-soft">
                      Their name
                      <input value={toName} onChange={(e) => nameThem(e.target.value)} placeholder="First name" autoComplete="off" className={nameInput} />
                    </label>
                    <textarea
                      ref={note}
                      value={body}
                      onChange={(e) => {
                        setBody(e.target.value)
                        setEdited(true)
                        setKept(false)
                        setCopied(false)
                      }}
                      rows={3}
                      spellCheck
                      aria-label="Your message"
                      className={`${bubble} mt-4`}
                    />
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <button onClick={() => copy('note', false)} className={copiedWhich === 'note' ? outline : solid}>
                        {copiedWhich === 'note' ? <Check className="check-in h-4 w-4 text-sage" /> : <Copy className="h-4 w-4" />} {copiedWhich === 'note' ? 'Copied' : 'Copy note'}
                      </button>
                      {channel === 'linkedin' && followUp && (
                        <button onClick={() => copy('message', false)} className={outline}>
                          {copiedWhich === 'message' ? <Check className="check-in h-4 w-4 text-sage" /> : <Copy className="h-4 w-4" />} {copiedWhich === 'message' ? 'Copied' : 'Copy message'}
                        </button>
                      )}
                      <a href={linkedinHref} target="_blank" rel="noreferrer" onClick={() => noteLookup({ jobId, company: job.company, role: role?.label || '', name: theirName })} className={outline}>
                        <Linkedin className="h-4 w-4" /> Open LinkedIn
                      </a>
                      <button disabled={busy || overLimit || body.length < 20} onClick={() => save('sent')} className={outline}>
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} I sent this one too
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {working && (
              <section className="mt-7">
                <Stepper view={view} done={done} onGo={go} />

                <div key={view} className="step-in mt-4 rounded-2xl border border-line bg-paper p-5 sm:p-7" style={{ '--dir': dir.current } as CSSProperties}>
                  {/* 1 */}
                  {view === 0 && (
                    <>
                      <h3 className="font-serif text-[1.5rem] leading-tight">Your message is written.</h3>
                      <p className="mt-1.5 text-[15px] text-ink-soft">Read it, change anything, then copy it.</p>

                      {gated ? (
                        <div className="relative mt-5 overflow-hidden rounded-2xl border border-line">
                          <p aria-hidden className="select-none px-5 py-4 text-[17px] leading-[1.6] text-ink blur-[7px]">
                            {body}
                          </p>
                          <div className="absolute inset-0 grid place-items-center bg-cream/70 p-5 text-center">
                            <div>
                              <Lock className="mx-auto h-5 w-5 text-muted" />
                              <p className="mt-3 font-serif text-xl leading-snug">Your message to {whoLower} is ready.</p>
                              <button onClick={() => openPaywall('notes')} className={`${solid} mt-4`}>
                                Unlock with Pro
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="mt-5 flex flex-wrap items-center gap-2">
                            {channel === 'linkedin' && (
                              <div className="inline-flex rounded-full border border-line p-1">
                                {(['message', 'note'] as const).map((k) => (
                                  <button key={k} onClick={() => setSendAs(k)} aria-pressed={sendAs === k} className={seg(sendAs === k)}>
                                    {k === 'message' ? 'Message' : 'Connection note'}
                                  </button>
                                ))}
                              </div>
                            )}
                            {voiceList.length > 1 && (
                              <div className="inline-flex flex-wrap rounded-full border border-line p-1">
                                {voiceList.map((v) => {
                                  const on = v.id === voice.id
                                  return (
                                    <span key={v.id} className={`${seg(on)} !px-0`}>
                                      <button
                                        onClick={() => {
                                          if (on) return
                                          setDefaultVoice(v.id)
                                          setEdited(false)
                                          setFollowEdited(false)
                                          setCopied(false)
                                          setCopiedWhich('')
                                        }}
                                        title={`Every note starts with ${v.name}`}
                                        className={`h-full ${v.custom ? 'pl-3.5 pr-1' : 'px-3.5'}`}
                                      >
                                        {v.name}
                                      </button>
                                      {v.custom && (
                                        <button
                                          aria-label={`Remove ${v.name}`}
                                          onClick={() => {
                                            deleteVoice(v.id)
                                            setEdited(false)
                                            setFollowEdited(false)
                                            setCopied(false)
                                          }}
                                          className="h-full pr-2.5 opacity-60 transition hover:opacity-100"
                                        >
                                          <X className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                    </span>
                                  )
                                })}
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
                              className={`${input} mt-4 font-medium`}
                              placeholder="Subject"
                            />
                          )}
                          <textarea
                            ref={kind === 'note' ? note : follow}
                            value={kind === 'note' ? body : followUp}
                            onChange={(e) => {
                              if (kind === 'note') {
                                setBody(e.target.value)
                                setEdited(true)
                              } else {
                                setFollowUp(e.target.value)
                                setFollowEdited(true)
                              }
                              setKept(false)
                              setCopied(false)
                              setCopiedWhich('')
                            }}
                            rows={kind === 'message' ? 5 : 3}
                            spellCheck
                            aria-label={kind === 'message' ? 'Message that stays in the chat' : 'Connection note'}
                            className={`${bubble} mt-4`}
                          />
                          <p className="mt-2.5 flex flex-wrap items-baseline gap-x-3 text-sm text-muted">
                            <span className="min-w-0 flex-1">
                              {channel !== 'linkedin'
                                ? 'Goes in the email.'
                                : sendAs === 'message'
                                  ? 'Stays in the chat, so they can open the role and your resume later.'
                                  : 'Shows on the invite when you press Connect. It does not stay after they accept.'}
                            </span>
                            {channel === 'linkedin' && sendAs === 'note' && (
                              <span className={`shrink-0 tabular-nums ${overLimit ? 'font-medium text-red-400' : ''}`}>
                                {body.length} / 300{overLimit && '. Too long'}
                              </span>
                            )}
                          </p>
                          <RatioLine stats={stats} />

                          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
                            <button onClick={() => copy(kind)} className={`${copied ? outline : solid} min-w-44`}>
                              {copied ? <Check className="check-in h-4 w-4 text-sage" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : copyLabel}
                            </button>
                            {(edited || kept) && (
                              <button onClick={keep} className={outline}>
                                {kept ? 'Template saved' : 'Save as my template'}
                              </button>
                            )}
                            <button onClick={() => setAdjust(!adjust)} aria-expanded={adjust} className={`${quiet} ml-auto`}>
                              Customize <ChevronDown className={`h-4 w-4 transition duration-300 ${adjust ? 'rotate-180' : ''}`} />
                            </button>
                          </div>

                          {kept && <p className="mt-3 text-sm text-sage">Saved. The next job keeps this note and swaps the company, the role, and the links.</p>}

                          {!me.school && !adjust && (
                            <p className="mt-3 text-sm text-muted">
                              <button onClick={() => setAdjust(true)} className="text-ink-soft underline decoration-1 underline-offset-4 hover:text-ink">
                                Add your school
                              </button>{' '}
                              and the message says who you are.
                            </p>
                          )}
                          {!plan.pro && !OPEN_ACCESS && !TESTING && (
                            <button onClick={() => openPaywall('pricing')} className="mt-3 block text-sm text-muted hover:text-ink">
                              {plan.left === 0 ? 'Last free note.' : `${plan.left} free ${plan.left === 1 ? 'note' : 'notes'} left.`}
                            </button>
                          )}

                          {adjust && (
                            <div className="rise mt-5 space-y-5 border-t border-line pt-5">
                              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                                <div className="inline-flex rounded-full border border-line p-1">
                                  {(['linkedin', 'email'] as const).map((c) => (
                                    <button
                                      key={c}
                                      onClick={() => {
                                        if (c === 'email' && !plan.pro && !OPEN_ACCESS && !TESTING) return openPaywall('email')
                                        setChannel(c)
                                        setEdited(false)
                                        setCopied(false)
                                      }}
                                      className={seg(channel === c)}
                                    >
                                      {c === 'linkedin' ? <Linkedin className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />}
                                      {c === 'linkedin' ? 'LinkedIn' : 'Email'}
                                      {c === 'email' && !plan.pro && !OPEN_ACCESS && !TESTING && <Lock className="h-3 w-3" />}
                                    </button>
                                  ))}
                                </div>
                                {channel === 'email' && (
                                  <div className="inline-flex rounded-full border border-line p-1">
                                    {(['warm', 'direct'] as const).map((t) => (
                                      <button
                                        key={t}
                                        onClick={() => {
                                          setTone(t)
                                          setEdited(false)
                                          setCopied(false)
                                        }}
                                        className={seg(tone === t)}
                                      >
                                        {t}
                                      </button>
                                    ))}
                                  </div>
                                )}
                                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink-soft">
                                  <input
                                    type="checkbox"
                                    checked={withResume}
                                    onChange={(e) => {
                                      setWithResume(e.target.checked)
                                      setEdited(false)
                                      setCopied(false)
                                    }}
                                    className="h-4 w-4 accent-[#4ade80]"
                                  />
                                  Resume link
                                </label>
                                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink-soft">
                                  <input
                                    type="checkbox"
                                    checked={withLink}
                                    onChange={(e) => {
                                      setWithLink(e.target.checked)
                                      setEdited(false)
                                      setCopied(false)
                                    }}
                                    className="h-4 w-4 accent-[#4ade80]"
                                  />
                                  Job link
                                </label>
                              </div>

                              <div>
                                <p className="text-sm text-ink-soft">About you</p>
                                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                                  <input value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} placeholder="Your name" className={input} />
                                  <input value={me.school} onChange={(e) => setMe({ ...me, school: e.target.value })} placeholder="School, like SDSU" className={input} />
                                  <input value={me.gradYear ?? ''} onChange={(e) => setMe({ ...me, gradYear: e.target.value ? Number(e.target.value) : null })} placeholder="Grad year" inputMode="numeric" className={input} />
                                  <input value={me.proof} onChange={(e) => setMe({ ...me, proof: e.target.value })} placeholder="One thing you built or did" className={`${input} sm:col-span-3`} maxLength={240} />
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                                <button onClick={saveMe} className={`${outline} !h-10 !px-4 text-sm`}>
                                  Save and rewrite
                                </button>
                                {edited && (
                                  <button onClick={() => setEdited(false)} className={quiet}>
                                    <RefreshCw className="h-3.5 w-3.5" /> Start over
                                  </button>
                                )}
                                <button
                                  onClick={() => (plan.pro || OPEN_ACCESS ? rewriteWithAI() : openPaywall('ai'))}
                                  disabled={(plan.pro || OPEN_ACCESS) && (!aiOn || aiBusy)}
                                  title={(plan.pro || OPEN_ACCESS) && !aiOn ? 'Add OPENAI_API_KEY to .env to turn this on' : 'Rewrites using the job description and your profile'}
                                  className={`${quiet} disabled:opacity-40`}
                                >
                                  {aiBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                                  {aiBusy ? 'Writing' : 'Reword with AI'}
                                  {!plan.pro && !OPEN_ACCESS && <span className="text-xs text-muted">Pro</span>}
                                </button>
                                <button disabled={busy || overLimit || body.length < 20} onClick={() => save('draft')} className={`${quiet} disabled:opacity-40`}>
                                  Save for later
                                </button>
                              </div>
                              {aiNote && <p className="text-sm text-red-400">{aiNote}</p>}
                            </div>
                          )}
                        </>
                      )}
                    </>
                  )}

                  {/* 2 */}
                  {view === 1 && (
                    <>
                      <h3 className="font-serif text-[1.5rem] leading-tight">Find the person.</h3>
                      <p className="mt-1.5 text-[15px] text-ink-soft">We open the search at {brand(job.company)}. You pick the real person.</p>

                      {roles.length > 1 && (
                        <div className="mt-5 flex flex-wrap gap-2">
                          {roles.map((r) => (
                            <button key={r.contact_role_id} aria-pressed={r.contact_role_id === roleId} onClick={() => pickRole(r.contact_role_id)} className={pill(r.contact_role_id === roleId)}>
                              {r.label}
                            </button>
                          ))}
                        </div>
                      )}
                      {role && (
                        <p key={role.contact_role_id} className="row-in mt-3 max-w-md text-[15px] leading-relaxed text-ink-soft">
                          {roles.length > 1 ? role.why : `${role.label}. ${role.why}`}
                        </p>
                      )}

                      {people.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {people.map((p) => {
                            const on = p.contact_id === contactId
                            return (
                              <span key={p.contact_id} className={`${pill(on)} gap-2 !pr-2`}>
                                <button
                                  onClick={() => {
                                    setContactId(on ? null : p.contact_id)
                                    setEdited(false)
                                    setCopied(false)
                                  }}
                                >
                                  {p.full_name}
                                </button>
                                <button
                                  aria-label={`Remove ${p.full_name}`}
                                  onClick={async () => {
                                    await api.deleteContact(p.contact_id)
                                    if (on) setContactId(null)
                                    load()
                                  }}
                                  className="opacity-60 transition hover:opacity-100"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </span>
                            )
                          })}
                        </div>
                      )}
                      {contact && <p className="mt-3 text-sm text-muted">{contact.full_name} is saved for {brand(job.company)}. The next role here starts with them.</p>}

                      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                        <a
                          href={linkedinHref}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => {
                            setFound(true)
                            noteLookup({ jobId, company: job.company, role: role?.label || '', name: theirName })
                            if (copied) go(2)
                          }}
                          className={`${solid} min-w-44`}
                        >
                          <Linkedin className="h-4 w-4" /> {contact?.linkedin_url ? `Open ${contact.full_name.split(' ')[0]}’s profile` : 'Open LinkedIn'}
                        </a>
                        <a
                          href={googleXrayUrl(job.company, role?.label === 'Alumni' ? me.school || 'alumni' : keywords.replace(job.company, '').trim())}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => setFound(true)}
                          className={quiet}
                        >
                          or search Google
                        </a>
                      </div>

                      {!contact && (
                        <div className="mt-6 border-t border-line pt-5">
                          <label className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px] text-ink-soft">
                            Found someone?
                            <input value={toName} onChange={(e) => nameThem(e.target.value)} placeholder="Their first name" autoComplete="off" className={nameInput} />
                          </label>
                          {toName.trim().length >= 2 && (
                            <div className="row-in mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                              {copied ? (
                                <span className="inline-flex items-center gap-1.5 text-sm text-sage">
                                  <Check className="h-3.5 w-3.5" /> Copied with their name
                                </span>
                              ) : (
                                <button onClick={() => copy(kind)} className={`${outline} !h-10 !px-4 text-sm`}>
                                  <Copy className="h-4 w-4" /> Copy it with {toName.trim().split(/\s+/)[0]}’s name
                                </button>
                              )}
                              {saving ? (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault()
                                    savePerson()
                                  }}
                                  className="rise flex w-full flex-wrap gap-2"
                                >
                                  <input required value={profileLink} onChange={(e) => setProfileLink(e.target.value)} placeholder="Paste their LinkedIn link" autoFocus className={`${input} h-10 min-w-0 flex-1 basis-56 !py-0`} />
                                  <button disabled={busy} className={`${outline} !h-10 !px-4 text-sm`}>
                                    Save
                                  </button>
                                </form>
                              ) : (
                                <button onClick={() => setSaving(true)} className={quiet}>
                                  Keep their profile with this job
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      <StepFoot onBack={() => go(0)} onNext={() => go(2)} next="Next" />
                    </>
                  )}

                  {/* 3 */}
                  {view === 2 && (
                    <>
                      <h3 className="font-serif text-[1.5rem] leading-tight">Send it{firstName ? ` to ${firstName}` : ''}.</h3>
                      <p className="mt-1.5 text-[15px] text-ink-soft">{copied ? 'The message is on your clipboard.' : 'Copy the message first, then paste it to them.'}</p>

                      <ol className="mt-5 grid gap-2 sm:grid-cols-3">
                        {sendSteps.map((t, i) => (
                          <li key={t} className="row-in flex items-center gap-3 rounded-2xl bg-sand/60 px-4 py-3.5 text-[15px] leading-snug text-ink sm:flex-col sm:items-start sm:gap-2.5" style={{ '--i': i } as CSSProperties}>
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sand text-xs font-semibold tabular-nums text-ink-soft">{i + 1}</span>
                            {t}
                          </li>
                        ))}
                      </ol>

                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        <button disabled={busy || gated || overLimit || body.length < 20} onClick={() => save('sent')} className={`${big} min-w-44 bg-sage text-cream hover:bg-sage/90`}>
                          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} I sent it
                        </button>
                        {!copied && !gated && (
                          <button onClick={() => copy(kind, false)} className={outline}>
                            <Copy className="h-4 w-4" /> {copyLabel}
                          </button>
                        )}
                        {channel === 'email' && (
                          <a href={`mailto:${contact?.email ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`} className={outline}>
                            <Mail className="h-4 w-4" /> Open my mail
                          </a>
                        )}
                      </div>
                      {overLimit && <p className="mt-3 text-sm text-red-400">The note is over 300 characters. Shorten it in step 1.</p>}
                      {stats?.allowance && !stats.allowance.unlimited && (
                        <p className="mt-3 text-sm text-muted">
                          {stats.allowance.sent_today} of {stats.allowance.limit} messages sent today.
                        </p>
                      )}

                      <StepFoot onBack={() => go(1)} />
                    </>
                  )}
                </div>
              </section>
            )}

            {/* everything else about this job */}
            <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-paper">
              <button onClick={() => setFit(true)} className="group flex w-full transition items-center gap-4 px-5 py-4 text-left hover:bg-sand sm:px-6">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sand text-ink-soft">
                  <FileText className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-medium text-ink">Fit my resume to this job</span>
                  <span className="block text-sm text-ink-soft">Same facts. What {brand(job.company)} asks for comes first.</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted transition duration-300 group-hover:translate-x-1 group-hover:text-ink" />
              </button>

              {d.messages.length > 0 && (
                <ul className="border-t border-line">
                  {d.messages.map((m) => {
                    const r = roles.find((x) => x.contact_role_id === m.contact_role_id)
                    const name = d.contacts.find((c) => c.contact_id === m.contact_id)?.full_name
                    return (
                      <li key={m.message_id} className="border-b border-line px-5 py-4 text-sm last:border-b-0 sm:px-6">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className={`font-medium ${m.status === 'replied' ? 'text-sage' : m.status === 'sent' ? 'text-ink' : 'text-ink-soft'}`}>{STATUS_NAME[m.status]}</span>
                          <span className="text-ink-soft">{name || r?.label}</span>
                          <span className="text-muted">{[m.kind, m.channel === 'linkedin' ? 'LinkedIn' : 'Email', ago(m.sent_at || m.created_at)].filter(Boolean).join(' · ')}</span>
                          <span className="ml-auto flex items-center gap-4">
                            {m.status === 'draft' && (
                              <button onClick={() => api.setMessageStatus(m.message_id, 'sent').then(load)} className={quiet}>
                                Mark sent
                              </button>
                            )}
                            {m.status === 'sent' && (
                              <button
                                onClick={() =>
                                  api.setMessageStatus(m.message_id, 'replied').then(() => {
                                    load()
                                    api.messageStats().then(setStats).catch(() => {})
                                  })
                                }
                                className="text-sm font-medium text-sage transition hover:text-sage/80"
                              >
                                They replied
                              </button>
                            )}
                            <button aria-label="Delete message" onClick={() => api.deleteMessage(m.message_id).then(load)} className="text-muted transition hover:text-red-400">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-ink-soft">{m.body}</p>
                      </li>
                    )
                  })}
                </ul>
              )}

              <section className="border-t border-line">
                <button onClick={() => setAbout(!about)} aria-expanded={about} className="flex w-full transition items-center gap-4 px-5 py-4 text-left hover:bg-sand sm:px-6">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sand text-ink-soft">
                    <Briefcase className="h-5 w-5" />
                  </span>
                  <span className="flex-1 text-[16px] font-medium text-ink">About this job</span>
                  <ChevronDown className={`h-4 w-4 text-muted transition duration-300 ${about ? 'rotate-180' : ''}`} />
                </button>
                {about && (
                  <div className="rise space-y-4 px-5 pb-6 sm:px-6">
                    <select value={d.stage ?? ''} onChange={(e) => setStage(e.target.value as Stage | '')} aria-label="Pipeline stage" className="h-9 rounded-lg border border-line bg-paper px-3 text-sm font-medium outline-none">
                      <option value="">Not in pipeline</option>
                      {STAGES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    {d.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {d.skills.slice(0, 12).map((s) => (
                          <Chip key={s} tone={resumeSkills.includes(s) ? 'good' : 'plain'}>
                            {skillLabel(s)}
                          </Chip>
                        ))}
                      </div>
                    )}
                    <p className="whitespace-pre-line text-sm leading-relaxed text-ink-soft">{job.description || 'No description was published with this posting.'}</p>
                  </div>
                )}
              </section>
            </div>

            {reach.looked > 0 && (
              <p className="mt-4 px-1 text-center text-[13px] text-muted">
                {reach.looked} searched on LinkedIn · {reach.sent} marked sent · we never make up names
              </p>
            )}
          </div>
        </div>
      </Shell>
      {fit && <TailorPanel jobId={jobId} onClose={() => setFit(false)} />}
    </>
  )
}

function RatioLine({ stats }: { stats: MessageStats | null }) {
  const rows = (stats?.kinds ?? []).filter((k) => k.sent > 0 && k.kind !== 'Earlier notes')
  if (!rows.length) return null
  const ready = rows.filter((k) => k.sent >= 3).sort((a, b) => b.replied / b.sent - a.replied / a.sent || b.sent - a.sent)
  const ahead = ready[0] && ready[0].replied > 0 ? ready[0] : null
  return (
    <p className="mt-1 text-sm text-muted">
      {ahead ? <span className="text-sage">{ahead.kind} is ahead. </span> : null}
      {rows.map((k) => `${k.kind}, ${k.replied} of ${k.sent}`).join(' · ')}
    </p>
  )
}

const STEP_NAMES = ['Message', 'Person', 'Send']

/** Where you are in the three things to do. Each one can be gone back to. */
function Stepper({ view, done, onGo }: { view: number; done: boolean[]; onGo: (i: number) => void }) {
  return (
    <ol className="grid grid-cols-3 gap-2">
      {STEP_NAMES.map((name, i) => {
        const finished = !!done[i]
        const on = i === view
        return (
          <li key={name}>
            <button onClick={() => onGo(i)} aria-current={on ? 'step' : undefined} className="group block w-full text-left">
              <span className="block h-1 overflow-hidden rounded-full bg-sand">
                <span className={`block h-full origin-left rounded-full transition-transform duration-700 ease-out ${finished ? 'scale-x-100 bg-sage' : on ? 'scale-x-100 bg-ink' : 'scale-x-0 bg-ink'}`} />
              </span>
              <span className={`mt-2.5 flex items-center gap-2 text-sm font-medium transition-colors duration-300 ${on ? 'text-ink' : 'text-muted group-hover:text-ink-soft'}`}>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums transition-colors duration-300 ${finished ? 'bg-sage text-cream' : on ? 'bg-ink text-cream' : 'bg-sand text-ink-soft'}`}>
                  {finished ? <Check className="check-in h-3 w-3" strokeWidth={3} /> : i + 1}
                </span>
                {name}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function StepFoot({ onBack, onNext, next }: { onBack: () => void; onNext?: () => void; next?: string }) {
  return (
    <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
      <button onClick={onBack} className={quiet}>
        <ArrowLeft className="h-4 w-4" /> Back
      </button>
      {onNext && (
        <button onClick={onNext} className={quiet}>
          {next} <ArrowRight className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

/** A card over the list. On a phone it comes up from the bottom edge. */
function Shell({ children, onClose, scroller }: { children: ReactNode; onClose: () => void; scroller?: RefObject<HTMLDivElement | null> }) {
  useEffect(() => {
    const was = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = was
    }
  }, [])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default bg-black/70" />
      <div className="sheet-in relative flex max-h-[94dvh] w-full max-w-[44rem] flex-col overflow-hidden rounded-t-3xl border border-line bg-cream shadow-lift sm:max-h-[92dvh] sm:rounded-3xl">
        <button onClick={onClose} aria-label="Close panel" className="absolute right-4 top-4 z-20 grid h-9 w-9 place-items-center rounded-full text-muted transition hover:bg-sand hover:text-ink">
          <X className="h-[18px] w-[18px]" />
        </button>
        <div ref={scroller} className="no-scrollbar min-h-[60dvh] overflow-y-auto overscroll-contain">
          {children}
        </div>
      </div>
    </div>
  )
}
