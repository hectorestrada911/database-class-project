import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUp, Check, Copy, Download, FileUp, Loader2, Plus, Sparkles, X } from 'lucide-react'
import { btn } from './ui'
import { ai, api, type JobDetail } from '../lib/api'
import { localResume, uploadResume, type LocalResume } from '../lib/flow'
import { OPEN_ACCESS, openPaywall, usePlan } from '../lib/plan'
import { applyRewrite, emphasize, parseResume, readable, rewriteInput, tailor, toText, type Resume, type Rewrite } from '../lib/tailor'
import { knownSkills } from '../lib/today'

// US Letter at 96 CSS pixels to the inch, which is also what the printer uses.
const PAGE_W = 816
const PAGE_H = 1056
const BASE_PT = 10.5
const MIN_PT = 8.5

/**
 * The resume as a page. The same component draws the preview and the copy
 * that prints, so what you see is what downloads. `marks` adds the green
 * notes in the margin that show what moved; they never print.
 */
function Paper({ resume, bold, moved, added, marks, pt, onFit }: { resume: Resume; bold: string[]; moved: Set<string>; added: string[]; marks: boolean; pt?: number; onFit?: (pt: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)

  // Shrink the type a quarter point at a time until it fits one page.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (pt !== undefined) {
      el.style.setProperty('--resume-pt', `${pt}pt`)
      return
    }
    let p = BASE_PT
    el.style.setProperty('--resume-pt', `${p}pt`)
    while (el.scrollHeight > PAGE_H + 1 && p > MIN_PT) {
      p -= 0.25
      el.style.setProperty('--resume-pt', `${p}pt`)
    }
    onFit?.(p)
  }, [resume, pt, onFit])

  const isAdded = (item: string) => added.some((a) => a.toLowerCase() === item.toLowerCase())

  return (
    <div ref={ref} className="resume-paper">
      <h1>{resume.name}</h1>
      {resume.contact.map((c, i) => (
        <p key={i} className="contact">
          {c}
        </p>
      ))}
      {resume.sections.map((s, si) => (
        <section key={`${s.title}${si}`}>
          {s.title && <h2>{s.title}</h2>}
          {s.text.map((t, i) => (
            <p key={i}>{t}</p>
          ))}
          {s.skills.map((k, ki) => (
            <p key={ki}>
              {k.label && <b>{k.label}: </b>}
              {k.items.map((it, i) => (
                <span key={i}>
                  {i > 0 && ', '}
                  <span className={marks && isAdded(it) ? 'added' : undefined}>{it}</span>
                </span>
              ))}
            </p>
          ))}
          {s.entries.map((e) => (
            <div key={e.id} className="entry">
              {e.head.map((h, i) => (
                <div key={i} className={`row ${i === 0 ? 'lead' : 'sub'}`}>
                  <span>{h.left}</span>
                  {h.right && <span>{h.right}</span>}
                </div>
              ))}
              {e.bullets.length > 0 && (
                <ul>
                  {e.bullets.map((b) => (
                    <li key={b.id}>
                      {marks && (moved.has(b.id) || b.was) && (
                        <span className="mark" title={b.was ? `Was: ${b.was}` : 'Moved up for this job'}>
                          {b.was ? '✎' : '↑'}
                        </span>
                      )}
                      {emphasize(b.text, bold).map((p, i) => (p.bold ? <b key={i}>{p.text}</b> : <span key={i}>{p.text}</span>))}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

/** Scales the page down to the column it sits in. */
function Preview({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => setScale(Math.min(1, el.clientWidth / PAGE_W))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className="w-full">
      <div className="relative mx-auto overflow-hidden rounded-lg shadow-lift ring-1 ring-white/10" style={{ width: PAGE_W * scale, height: PAGE_H * scale }}>
        <div style={{ width: PAGE_W, transform: `scale(${scale})`, transformOrigin: 'top left' }}>{children}</div>
      </div>
    </div>
  )
}

function Drop({ onFile, busy, error }: { onFile: (f: File | undefined) => void; busy: boolean; error: string }) {
  const ref = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div className="mx-auto max-w-lg px-6 py-24 text-center">
      <h2 className="font-serif text-4xl leading-tight">First, your resume.</h2>
      <p className="mt-3 text-[17px] leading-relaxed text-ink-soft">We fit it to this job. It's read in your browser, and we never add a line you didn't write.</p>
      <button
        onClick={() => ref.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          onFile(e.dataTransfer.files?.[0])
        }}
        disabled={busy}
        className={`mt-8 flex w-full flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-12 transition ${over ? 'border-sage bg-sage-soft' : 'border-line bg-paper hover:border-ink/30'}`}
      >
        {busy ? <Loader2 className="h-6 w-6 animate-spin text-muted" /> : <FileUp className="h-6 w-6 text-muted" />}
        <span className="text-[15px] font-medium text-ink">{busy ? 'Reading it…' : 'Drop your resume here'}</span>
        <span className="text-sm text-muted">PDF from Google Docs or Word, or a .txt file</span>
      </button>
      <input ref={ref} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
    </div>
  )
}

export default function TailorPanel({ jobId, onClose }: { jobId: number; onClose: () => void }) {
  const [d, setD] = useState<JobDetail | null>(null)
  const [error, setError] = useState('')
  const [local, setLocal] = useState<LocalResume | null>(() => localResume())
  const [known, setKnown] = useState<string[]>(() => knownSkills.get())
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [copied, setCopied] = useState(false)
  const [pt, setPt] = useState(BASE_PT)
  const [aiOn, setAiOn] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiNote, setAiNote] = useState('')
  const [rewrite, setRewrite] = useState<Rewrite | null>(null)
  const plan = usePlan()
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    api.job(jobId).then(setD).catch((e) => setError((e as Error).message))
    ai.health().then((h) => setAiOn(h.openai))
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [jobId])

  const base = useMemo(() => {
    if (!local) return null
    try {
      return parseResume(local.text)
    } catch {
      return null
    }
  }, [local])
  const fitted = useMemo(() => (base && d ? tailor(base, { title: d.job.title, description: d.job.description, skills: d.skills }, known) : null), [base, d, known])
  const reworded = useMemo(() => (fitted && rewrite ? applyRewrite(fitted, rewrite, known) : null), [fitted, rewrite, known])
  const resume = reworded?.resume ?? fitted?.resume ?? null

  async function onFile(file: File | undefined) {
    if (!file) return
    setUploading(true)
    setUploadError('')
    try {
      await uploadResume(file)
      setLocal(localResume())
      setRewrite(null)
    } catch (e) {
      setUploadError((e as Error).message)
    } finally {
      setUploading(false)
    }
  }

  async function copy() {
    if (!resume) return
    const text = toText(resume)
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2200)
  }

  function download() {
    if (!resume || !d) return
    const title = document.title
    // The browser names the PDF after the page title.
    document.title = `${resume.name} - ${d.job.company} - Resume`.replace(/[\\/:*?"<>|]/g, ' ')
    document.body.classList.add('printing-resume')
    const done = () => {
      document.body.classList.remove('printing-resume')
      document.title = title
      window.removeEventListener('afterprint', done)
    }
    window.addEventListener('afterprint', done)
    window.print()
  }

  async function reword() {
    if (!fitted || !d) return
    if (!plan.pro && !OPEN_ACCESS) return openPaywall('ai')
    setAiBusy(true)
    setAiNote('')
    try {
      const out = await ai.tailor({ jobTitle: d.job.title, company: d.job.company, description: d.job.description, ...rewriteInput(fitted) })
      setRewrite(out)
      const r = applyRewrite(fitted, out, known)
      setAiNote(r.kept ? `Reworded ${r.kept} ${r.kept === 1 ? 'line' : 'lines'}.${r.dropped ? ` Kept your wording on ${r.dropped} where the rewrite said more than you did.` : ''}` : 'Your lines already fit. Nothing reworded.')
    } catch (e) {
      const m = (e as Error).message
      setAiNote(/credit|quota|billing|OPENAI/i.test(m) ? 'Rewording is off right now. Your fitted resume is ready without it.' : m)
    } finally {
      setAiBusy(false)
    }
  }

  const have = fitted ? fitted.asks.filter((a) => a.have || a.added).length : 0
  const total = fitted?.asks.length ?? 0
  const missing = fitted ? fitted.asks.filter((a) => !a.have) : []
  const added = fitted ? fitted.asks.filter((a) => a.added).map((a) => a.label) : []

  return createPortal(
    <>
      <div className="fixed inset-0 z-[55] overflow-y-auto bg-cream">
        <header className="sticky top-0 z-10 border-b border-line bg-cream/85 backdrop-blur-lg">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-6">
            <button onClick={onClose} className={btn.quiet} aria-label="Close">
              <X className="h-4 w-4" /> Close
            </button>
            {d && (
              <p className="min-w-0 flex-1 truncate text-center text-sm text-muted">
                <span className="text-ink-soft">{d.job.company}</span> · {d.job.title}
              </p>
            )}
            {resume && (
              <button onClick={download} className={`${btn.primary} ml-auto`}>
                <Download className="h-4 w-4" /> <span className="hidden sm:inline">Download PDF</span>
              </button>
            )}
          </div>
        </header>

        {error ? (
          <p className="mx-auto max-w-lg px-6 py-24 text-center text-red-400">{error}</p>
        ) : !local || !base ? (
          <Drop
            onFile={onFile}
            busy={uploading}
            error={uploadError || (local ? "We couldn't read that file. Export a PDF from Google Docs or Word, or drop a .txt file." : '')}
          />
        ) : !d || !fitted || !resume ? (
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 lg:grid-cols-[21rem_1fr]">
            <div className="space-y-4">
              <div className="skeleton h-10 w-4/5 rounded-xl" />
              <div className="skeleton h-24 rounded-xl" />
              <div className="skeleton h-40 rounded-xl" />
            </div>
            <div className="skeleton h-[40rem] rounded-xl" />
          </div>
        ) : (
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-6 py-10 lg:grid-cols-[21rem_minmax(0,1fr)] lg:gap-14">
            <aside className="rise min-w-0 lg:sticky lg:top-24 lg:self-start">
              <h1 className="font-serif text-4xl leading-[1.05]">Your resume, fitted to this job.</h1>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">Same facts. What {d.job.company} asks for comes first.</p>

              {total > 0 ? (
                <div className="mt-8">
                  <p className="flex items-baseline gap-2">
                    <span key={have} className="rise font-serif text-5xl tabular-nums leading-none">{have}</span>
                    <span className="text-[15px] text-ink-soft">of {total} things they ask for are on your resume</span>
                  </p>
                  <div className="mt-4 flex gap-1" aria-hidden>
                    {fitted.asks.map((a) => (
                      <span key={a.term} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${a.have || a.added ? 'bg-sage' : 'bg-line'}`} />
                    ))}
                  </div>

                  <div className="mt-6 flex flex-wrap gap-1.5">
                    {fitted.asks
                      .filter((a) => a.have)
                      .map((a) => (
                        <span key={a.term} className="inline-flex h-7 items-center gap-1 rounded-md border border-sage/30 bg-sage-soft px-2 text-xs font-medium text-sage">
                          <Check className="h-3 w-3" /> {a.label}
                        </span>
                      ))}
                  </div>

                  {missing.length > 0 && (
                    <div className="mt-6 border-t border-line pt-5">
                      <p className="text-sm font-medium text-ink">Not on your resume</p>
                      <p className="mt-1 text-sm text-muted">Know one? Tap it and it goes in your skills. We never add one for you.</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {missing.map((a) => (
                          <button
                            key={a.term}
                            onClick={() => setKnown(knownSkills.toggle(a.term))}
                            aria-pressed={a.added}
                            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium transition ${
                              a.added ? 'border-sage/40 bg-sage-soft text-sage' : 'border-dashed border-line text-ink-soft hover:border-ink/40 hover:text-ink'
                            }`}
                          >
                            {a.added ? <Check className="pop h-3 w-3" /> : <Plus className="h-3 w-3" />} {a.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-8 rounded-xl border border-line bg-paper px-4 py-3 text-sm text-ink-soft">This posting doesn't name specific tools, so your resume stays in its own order.</p>
              )}

              <div className="mt-6 border-t border-line pt-5">
                <p className="text-sm font-medium text-ink">What changed</p>
                <ul className="mt-2 space-y-1.5">
                  {fitted.changes.map((c) => (
                    <li key={c} className="flex items-start gap-2 text-sm leading-relaxed text-ink-soft">
                      <ArrowUp className="mt-1 h-3 w-3 shrink-0 text-sage" /> {c}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7 flex flex-wrap gap-2">
                <button onClick={download} className={`${btn.primary} h-10 px-5`}>
                  <Download className="h-4 w-4" /> Download PDF
                </button>
                <button onClick={copy} className={`${btn.ghost} h-10`}>
                  {copied ? <Check className="h-4 w-4 text-sage" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy text'}
                </button>
              </div>

              <button onClick={reword} disabled={aiBusy || (plan.pro && !aiOn)} className="mt-3 inline-flex h-9 items-center gap-2 text-sm text-ink-soft transition hover:text-ink disabled:opacity-50">
                {aiBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {aiBusy ? 'Rewording, about half a minute…' : 'Reword my lines for this job'}
                {!plan.pro && !OPEN_ACCESS && <span className="rounded-md border border-line px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">Pro</span>}
              </button>
              {aiNote && <p className="mt-1 text-xs text-muted">{aiNote}</p>}

              <p className="mt-6 text-xs leading-relaxed text-muted">
                From {local.fileName}.{' '}
                <label className="cursor-pointer text-ink-soft underline decoration-1 underline-offset-4 hover:text-ink">
                  Use a different one
                  <input type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
                </label>
                {uploading && ' Reading…'}
                {uploadError && <span className="text-red-400"> {uploadError}</span>}
              </p>
              {base && !readable(base) && <p className="mt-2 text-xs text-gold">We couldn't find the sections in this file, so the layout may be off. A PDF exported from Word or Google Docs works best.</p>}
            </aside>

            <div className="rise rise-1 min-w-0">
              <Preview>
                <Paper resume={resume} bold={fitted.bold} moved={fitted.moved} added={added} marks onFit={setPt} />
              </Preview>
              <p className="mt-3 text-center text-xs text-muted">Green marks show what moved. They don't print.</p>
            </div>
          </div>
        )}
      </div>

      {resume && fitted && (
        <div className="print-root" aria-hidden>
          <Paper resume={resume} bold={fitted.bold} moved={fitted.moved} added={added} marks={false} pt={pt} />
        </div>
      )}
    </>,
    document.body,
  )
}
