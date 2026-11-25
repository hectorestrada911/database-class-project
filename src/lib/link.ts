import type { JobResult, Level } from './api'

/** A pasted job posting, or nothing when the text is a title. */
export function jobLink(text: string): string | null {
  const t = text.trim()
  if (!t || /\s/.test(t)) return null
  if (!/^https?:\/\//i.test(t) && !/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(t)) return null
  try {
    const url = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`)
    if (!url.hostname.includes('.')) return null
    return url.toString()
  } catch {
    return null
  }
}

/** A Simplify list, which is a catalog, not one posting. */
export function catalogLink(text: string): { role: string; level: Level } | null {
  const url = jobLink(text)
  if (!url) return null
  const u = new URL(url)
  if (u.hostname.replace(/^www\./, '') !== 'github.com') return null
  if (/new-grad/i.test(u.pathname)) return { role: 'software engineer', level: 'new_grad' }
  if (/intern/i.test(u.pathname)) return { role: 'software engineer', level: 'intern' }
  return null
}

/** Enough of a saved posting to open the same panel as a search result. */
export function asRow(j: { job_id: number; title: string; company: string; url: string; location?: string | null; is_remote?: boolean }): JobResult {
  return {
    rank: 0,
    score: 0,
    job_id: j.job_id,
    title: j.title,
    location: j.location || '',
    is_remote: !!j.is_remote,
    level: 'any' as Level,
    url: j.url,
    posted_at: new Date().toISOString(),
    company_id: 0,
    company: j.company,
    hours_ago: 0,
    matched: [],
    missing: [],
    saved: false,
  }
}
