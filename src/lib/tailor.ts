// Fits a resume to one job without changing what is true in it.
//
// What it does: reads the posting for what it asks for, moves the lines that
// show those things to the top, leads the skills with them, and bolds them.
// What it never does: add a skill, a number or a job the person did not write.
// A missing skill only goes in when the person taps it and says they know it.
import { ALIASES, extractKeywords, surfacesFor, termsInText } from '../../scripts/jd-keywords.mjs'
import { skillLabel } from './skills.ts'

export interface Line { left: string; right: string }
export interface Bullet { id: string; text: string; was?: string }
export interface Entry { id: string; head: Line[]; bullets: Bullet[] }
export interface SkillLine { label: string; items: string[] }
export type SectionKind = 'skills' | 'work' | 'projects' | 'education' | 'summary' | 'other'
export interface Section { title: string; kind: SectionKind; entries: Entry[]; skills: SkillLine[]; text: string[] }
export interface Resume { name: string; contact: string[]; sections: Section[] }

const BULLET = /^\s*[•●▪■◦‣⁃∙*\-–]\s+/
const KNOWN_HEADING =
  /^(education|experience|work experience|professional experience|relevant experience|employment(?: history)?|internships?|projects?|personal projects|selected projects|technical skills|skills|skills (?:and|&) tools|technologies|summary|professional summary|profile|objective|about(?: me)?|certifications?|awards?|honors(?: (?:and|&) awards)?|leadership|activities|extracurriculars?|publications|coursework|relevant coursework|research(?: experience)?|volunteer(?:ing| experience)?|languages|interests)$/i
const MONTH = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?'
const TRAILING_DATE = new RegExp(
  `^(.*\\S)\\s+((?:Expected\\s+)?(?:${MONTH}\\s+)?(?:19|20)\\d{2}(?:\\s*[–—-]\\s*(?:(?:${MONTH}\\s+)?(?:19|20)\\d{2}|Present|Current|Now))?)$`,
  'i',
)

// Asked for by almost every posting and proven by none of them. Not worth a line.
export const GENERIC = /^(performance|debugging|code review|security|system design|unit testing|agile|data structures|object oriented|api design|accessibility|git)$/i

function isHeading(line: string, index: number): boolean {
  if (index === 0 || line.includes('\t') || BULLET.test(line)) return false
  const t = line.replace(/:$/, '').trim()
  if (KNOWN_HEADING.test(t)) return true
  return /^[A-Z][A-Z &/-]{3,34}$/.test(t) && t.split(/\s+/).length <= 4
}

function kindOf(title: string): SectionKind {
  if (/skill|technolog|tools|stack/i.test(title)) return 'skills'
  if (/project/i.test(title)) return 'projects'
  if (/experience|employment|intern|work|research|leadership|volunteer|activit/i.test(title)) return 'work'
  if (/education|coursework/i.test(title)) return 'education'
  if (/summary|profile|objective|about/i.test(title)) return 'summary'
  return 'other'
}

function splitLine(line: string): Line {
  if (line.includes('\t')) {
    const [left, ...rest] = line.split('\t')
    return { left: left.trim(), right: rest.join('  ').trim() }
  }
  const m = line.match(TRAILING_DATE)
  return m ? { left: m[1].trim(), right: m[2].trim() } : { left: line.trim(), right: '' }
}

/** Commas split a skills list, except inside "Python (NumPy, pandas)". */
function splitItems(s: string): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of s.replace(/\s+[|•·]\s+/g, ', ')) {
    if (ch === '(') depth++
    if (ch === ')') depth = Math.max(0, depth - 1)
    if ((ch === ',' || ch === ';') && depth === 0) {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out.map((x) => x.trim().replace(/\.$/, '')).filter(Boolean)
}

export function parseResume(text: string): Resume {
  const lines = text.split('\n').map((l) => l.replace(/\s+$/, '')).filter((l) => l.trim())
  const maxLen = Math.max(1, ...lines.map((l) => l.length))
  const firstHeading = lines.findIndex((l, i) => isHeading(l, i))
  const top = firstHeading < 0 ? lines.slice(0, 1) : lines.slice(0, firstHeading)
  const resume: Resume = { name: (top[0] || '').trim(), contact: top.slice(1).map((l) => l.replace(/\t/g, '  ').trim()), sections: [] }

  let section: Section | null = null
  let entry: Entry | null = null
  let lastLen = 0
  let n = 0
  const open = (title: string) => {
    section = { title, kind: kindOf(title), entries: [], skills: [], text: [] }
    resume.sections.push(section)
    entry = null
  }

  const rest = firstHeading < 0 ? lines.slice(1) : lines.slice(firstHeading)
  if (firstHeading < 0 && rest.length) open('')
  rest.forEach((raw, i) => {
    if (isHeading(raw, firstHeading < 0 ? i + 1 : i + firstHeading)) return open(raw.replace(/:$/, '').trim())
    const s = section as Section | null
    if (!s) return
    const bulleted = BULLET.test(raw)
    const body = raw.replace(BULLET, '').trim()

    if (s.kind === 'skills') {
      const m = body.match(/^([^:]{2,40}):\s*(.+)$/)
      if (m) s.skills.push({ label: m[1].trim(), items: splitItems(m[2]) })
      else if (s.skills.length && !bulleted) s.skills[s.skills.length - 1].items.push(...splitItems(body))
      else s.skills.push({ label: '', items: splitItems(body) })
      return
    }
    if (s.kind === 'summary' && !bulleted) {
      s.text = [[...s.text, body.replace(/\t/g, ' ')].join(' ')]
      return
    }

    if (bulleted) {
      if (!entry) {
        entry = { id: `e${n++}`, head: [], bullets: [] }
        s.entries.push(entry)
      }
      entry.bullets.push({ id: `b${n++}`, text: body })
      lastLen = raw.length
      return
    }
    const e = entry as Entry | null
    const last = e?.bullets[e.bullets.length - 1]
    // A wrapped bullet: it starts lowercase, or the line before ran to the margin without ending.
    const wraps = last && !raw.includes('\t') && (/^[a-z(]/.test(body) || (!/[.!?]["')\]]?$/.test(last.text) && lastLen >= 0.72 * maxLen))
    if (last && wraps) {
      last.text = `${last.text} ${body}`
      lastLen = raw.length
      return
    }
    if (!e || e.bullets.length) {
      entry = { id: `e${n++}`, head: [], bullets: [] }
      s.entries.push(entry)
    }
    ;(entry as Entry).head.push(splitLine(raw))
  })
  return resume
}

/** True when we found real sections and bullets, so the fitted copy will look like a resume. */
export function readable(r: Resume): boolean {
  const bullets = r.sections.reduce((a, s) => a + s.entries.reduce((b, e) => b + e.bullets.length, 0), 0)
  return r.name.length > 1 && r.sections.length >= 2 && bullets >= 3
}

const flat = (r: Resume): string =>
  [
    r.name,
    ...r.contact,
    ...r.sections.flatMap((s) => [
      s.title,
      ...s.text,
      ...s.skills.map((k) => `${k.label}: ${k.items.join(', ')}`),
      ...s.entries.flatMap((e) => [...e.head.map((h) => `${h.left} ${h.right}`), ...e.bullets.map((b) => b.text)]),
    ]),
  ].join('\n')

// ------------------------------------------------------------------ fitting

export interface Ask { term: string; label: string; weight: number; have: boolean; added: boolean }

export interface Tailored {
  resume: Resume
  asks: Ask[]
  /** Terms to bold: asked for by the job and on the resume. */
  bold: string[]
  moved: Set<string>
  changes: string[]
}

const LANG = new Set(['javascript', 'typescript', 'python', 'java', 'c++', 'c#', 'c', 'go', 'rust', 'ruby', 'php', 'swift', 'kotlin', 'scala', 'sql', 'bash', 'r', 'matlab', 'html', 'css'])
const DATA = new Set(['postgresql', 'mysql', 'sqlite', 'mongodb', 'redis', 'elasticsearch', 'dynamodb', 'cassandra', 'snowflake', 'bigquery', 'kafka', 'rabbitmq', 's3', 'pandas', 'data pipelines'])
const INFRA = new Set(['aws', 'gcp', 'azure', 'docker', 'kubernetes', 'terraform', 'ansible', 'jenkins', 'github actions', 'ci/cd', 'linux', 'git', 'nginx', 'datadog', 'serverless', 'microservices'])
const groupOf = (term: string) => (LANG.has(term) ? 'lang' : DATA.has(term) ? 'data' : INFRA.has(term) ? 'infra' : 'other')

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

/** Stable sort by score, highest first. Returns the ids that ended up higher than they started. */
function lift<T>(items: T[], score: (x: T) => number): { sorted: T[]; raised: T[] } {
  const scored = items.map((x, i) => ({ x, i, s: score(x) }))
  const sorted = [...scored].sort((a, b) => b.s - a.s || a.i - b.i)
  return { sorted: sorted.map((o) => o.x), raised: sorted.filter((o, to) => to < o.i && o.s > 0).map((o) => o.x) }
}

export function tailor(base: Resume, job: { title: string; description: string; skills?: string[] }, known: string[] = []): Tailored {
  const kw = extractKeywords(`${job.title}\n${job.description || ''}`)
  let wanted = kw.hard.filter((k) => !GENERIC.test(k.term)).map((k) => ({ term: k.term, weight: k.weight }))
  if (!wanted.length) wanted = (job.skills ?? []).filter((s) => !GENERIC.test(s)).map((term) => ({ term, weight: 1 }))
  wanted = wanted.slice(0, 14)
  const weight = new Map(wanted.map((w) => [w.term, w.weight]))
  const soft = new Set(kw.soft.map((k) => k.term))

  const onResume = new Set(termsInText(flat(base)))
  const asks: Ask[] = wanted.map((w) => ({
    term: w.term,
    label: skillLabel(w.term),
    weight: w.weight,
    have: onResume.has(w.term),
    added: !onResume.has(w.term) && known.includes(w.term),
  }))
  const adding = asks.filter((a) => a.added)

  const resume: Resume = structuredClone(base)
  const changes: string[] = []
  const moved = new Set<string>()
  const scoreText = (t: string) => termsInText(t).reduce((a, term) => a + (weight.get(term) ?? (soft.has(term) ? 0.5 : 0)), 0)

  // Skills the person confirmed go on the line that already holds that kind of thing.
  if (adding.length) {
    let skills = resume.sections.find((s) => s.kind === 'skills')
    if (!skills) {
      skills = { title: 'SKILLS', kind: 'skills', entries: [], skills: [{ label: '', items: [] }], text: [] }
      resume.sections.push(skills)
    }
    for (const a of adding) {
      const g = groupOf(a.term)
      const fit = skills.skills.map((l) => l.items.filter((it) => termsInText(it).some((t) => groupOf(t) === g && t !== 'api design')).length)
      const best = Math.max(...fit)
      const at = best > 0 ? fit.indexOf(best) : skills.skills.length - 1
      skills.skills[at].items.push(a.label)
    }
    changes.push(`Added ${list(adding.map((a) => a.label))}, because you said you know ${adding.length === 1 ? 'it' : 'them'}.`)
  }

  const led: string[] = []
  for (const s of resume.sections) {
    for (const line of s.skills) {
      const { sorted, raised } = lift(line.items, (it) => Math.max(0, ...termsInText(it).map((t) => weight.get(t) ?? 0)))
      line.items = sorted
      led.push(...raised)
    }
    for (const e of s.entries) {
      const { sorted, raised } = lift(e.bullets, (b) => scoreText(b.text))
      e.bullets = sorted
      raised.forEach((b) => moved.add(b.id))
    }
    if (s.kind === 'projects' && s.entries.length > 1) {
      const { sorted, raised } = lift(s.entries, (e) => e.bullets.reduce((a, b) => a + scoreText(b.text), 0) + scoreText(e.head.map((h) => h.left).join(' ')))
      s.entries = sorted
      if (raised.length) changes.push(`Put ${raised[0].head[0]?.left.split(/\s+[|·]\s+/)[0] || 'your closest project'} first in your projects.`)
    }
  }
  if (moved.size) changes.unshift(`Moved ${moved.size} ${moved.size === 1 ? 'line' : 'lines'} up, so what this job asks for is read first.`)
  if (led.length) changes.push(`Put ${list(led.slice(0, 3))} at the front of your skills.`)

  const bold = asks.filter((a) => a.have || a.added).map((a) => a.term)
  const bolded = resume.sections.reduce((a, s) => a + s.entries.reduce((b, e) => b + e.bullets.reduce((c, x) => c + emphasize(x.text, bold).filter((p) => p.bold).length, 0), 0), 0)
  if (bolded) changes.push(`Bolded ${bolded} ${bolded === 1 ? 'word' : 'words'} this job asks for.`)
  if (!changes.length) changes.push('Your resume already leads with what this job asks for.')

  return { resume, asks, bold, moved, changes }
}

// ---------------------------------------------------------------- emphasis

const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const rxCache = new Map<string, RegExp>()

function termRx(term: string): RegExp {
  let rx = rxCache.get(term)
  if (!rx) {
    const forms = surfacesFor(term).map((f) => `${/^[a-z0-9]/.test(f) ? '(?<![a-zA-Z0-9+#.])' : '(?<![a-zA-Z0-9])'}${escapeRx(f)}${/[a-z0-9]$/.test(f) ? '(?![a-zA-Z0-9+#])' : '(?![a-zA-Z0-9])'}`)
    rx = new RegExp(forms.join('|'), 'gi')
    rxCache.set(term, rx)
  }
  rx.lastIndex = 0
  return rx
}

/**
 * Splits a line into plain and bold runs. Only words written like a name of a
 * tool get bolded ("REST", "Next.js"), never the plain English word ("rest").
 */
export function emphasize(text: string, terms: string[]): { text: string; bold: boolean }[] {
  const spans: [number, number][] = []
  for (const term of terms) {
    for (const m of text.matchAll(termRx(term))) {
      if (!/[A-Z0-9.+#/]/.test(m[0])) continue
      spans.push([m.index, m.index + m[0].length])
    }
  }
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1])
  const out: { text: string; bold: boolean }[] = []
  let at = 0
  for (const [from, to] of spans) {
    if (from < at) continue
    if (from > at) out.push({ text: text.slice(at, from), bold: false })
    out.push({ text: text.slice(from, to), bold: true })
    at = to
  }
  if (at < text.length) out.push({ text: text.slice(at), bold: false })
  return out
}

// ------------------------------------------------------------- AI rewrite

export interface Rewrite { summary?: string | null; bullets?: { id: string; text: string }[] }

const numbers = (s: string) => s.match(/\d[\d,.]*/g) ?? []
const tidy = (s: string) => String(s || '').replace(/\s*[—–]\s*/g, ', ').replace(/\s{2,}/g, ' ').trim()
/** The tools and technologies a piece of text says the person used. */
const claims = (s: string) => termsInText(s).filter((t) => t in ALIASES && !GENERIC.test(t))

/**
 * Takes a model's rewrite and keeps only the lines that say nothing new: no
 * tool the original line did not name, no number it did not have. Anything
 * else falls back to the person's own words.
 */
export function applyRewrite(t: Tailored, out: Rewrite, known: string[] = []): { resume: Resume; kept: number; dropped: number } {
  const resume: Resume = structuredClone(t.resume)
  const everywhere = new Set([...claims(flat(resume)), ...known])
  const allNumbers = new Set(numbers(flat(resume)))
  const byId = new Map((out.bullets ?? []).map((b) => [b.id, tidy(b.text)]))
  let kept = 0
  let dropped = 0
  for (const s of resume.sections)
    for (const e of s.entries)
      for (const b of e.bullets) {
        const next = byId.get(b.id)
        if (!next || next === b.text) continue
        const had = new Set(claims(b.text))
        const hadNumbers = new Set(numbers(b.text))
        const honest = claims(next).every((c) => had.has(c)) && numbers(next).every((x) => hadNumbers.has(x)) && next.length <= b.text.length * 1.35 + 20 && next.length >= 25
        if (honest) {
          b.was = b.text
          b.text = next
          kept++
        } else dropped++
      }

  const summary = tidy(out.summary ?? '')
  if (summary && summary.length <= 340 && claims(summary).every((c) => everywhere.has(c)) && numbers(summary).every((x) => allNumbers.has(x))) {
    const existing = resume.sections.find((s) => s.kind === 'summary')
    if (existing) existing.text = [summary]
    else resume.sections.unshift({ title: 'SUMMARY', kind: 'summary', entries: [], skills: [], text: [summary] })
  }
  return { resume, kept, dropped }
}

/** What the model is given: each line with the job or project it belongs to. */
export function rewriteInput(t: Tailored) {
  return {
    asks: t.asks.map((a) => a.label),
    skills: t.resume.sections.flatMap((s) => s.skills.flatMap((k) => k.items)),
    bullets: t.resume.sections.flatMap((s) => s.entries.flatMap((e) => e.bullets.map((b) => ({ id: b.id, where: e.head.map((h) => h.left).join(', ').slice(0, 120), text: b.text })))),
  }
}

// ------------------------------------------------------------------ output

export function toText(r: Resume): string {
  const out: string[] = [r.name, ...r.contact, '']
  for (const s of r.sections) {
    if (s.title) out.push(s.title.toUpperCase())
    out.push(...s.text)
    for (const k of s.skills) out.push(k.label ? `${k.label}: ${k.items.join(', ')}` : k.items.join(', '))
    for (const e of s.entries) {
      for (const h of e.head) out.push(h.right ? `${h.left}, ${h.right}` : h.left)
      for (const b of e.bullets) out.push(`• ${b.text}`)
    }
    out.push('')
  }
  return out.join('\n').trim()
}
