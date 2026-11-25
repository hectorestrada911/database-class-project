// Ten jobs a day. The ten are picked once per day and kept in this browser,
// so the list holds still while you work through it and changes tomorrow.
import { reposts } from './companies'
import { api, type JobResult, type Level } from './api'
import { lastSearch } from './flow'
import { FRESH_HOURS, OPEN_ACCESS, TESTING } from './plan'

export const DAILY = 10

const KEY = 'leadline.today'
const SEEN = 'leadline.today.seen'
const KNOWN = 'leadline.known'

export interface TodayState {
  date: string
  role: string
  level: Level
  remote: boolean
  resumeId: number | null
  pro: boolean
  usedResume: boolean
  picks: JobResult[]
  /** Matching roles posted in the last day that Free holds until tomorrow. */
  held: number
  /** Everything that matched, so "ten" can be read against it. */
  matched: number
  /** How far back this list looked, in days. */
  maxAge: number
  /** City or state typed into the location filter. Empty means the whole US. */
  location: string
  /** Which picker built this list. Older lists get rebuilt once. */
  pickVersion?: number
}

/** Bump when the testing picker changes, so a saved list from the old rules rebuilds once. */
export const PICK_VERSION = 10

/** The big list: software roles a new grad would actually apply to, not one narrow title. */
export const IMPORTANT_QUERY = 'software or backend or frontend or "full stack" or "forward deployed"'

const LEVEL_WORDS: Record<string, RegExp> = {
  new_grad: /\b(new\s*grads?|new\s*graduates?|early\s*career|entry[-\s]?level)\b/gi,
  intern: /\b(intern(ship)?s?|co-?ops?)\b/gi,
  junior: /\b(juniors?)\b/gi,
  senior: /\b(seniors?|sr\.?)\b/gi,
  mid: /\b(mid[-\s]?levels?)\b/gi,
  staff: /\b(staff)\b/gi,
}

/** The level pill already filters. Drop those words so "engineer new grad" still finds titles that do not say "new grad". */
export function searchRole(role: string, level: string): string {
  const rx = LEVEL_WORDS[level]
  const trimmed = role.trim()
  if (!rx) return trimmed
  const next = trimmed.replace(rx, ' ').replace(/\s+/g, ' ').trim()
  return next.length >= 2 ? next : trimmed
}

/** First row for each company and title. A repeat of the same posting drops. A different role at that company stays. */
export function onePosting<T extends { company_id: number; title: string }>(rows: T[]): T[] {
  const seen = new Set<string>()
  return rows.filter((r) => {
    const key = `${r.company_id}\n${r.title.trim().toLowerCase()}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const NUDGE = 'leadline.nudge'

export function nudgeHidden(id: number): boolean {
  try {
    const until = JSON.parse(localStorage.getItem(NUDGE) || '{}')[id]
    return typeof until === 'number' && until > Date.now()
  } catch {
    return false
  }
}

export function snoozeNudge(id: number) {
  const map = JSON.parse(localStorage.getItem(NUDGE) || '{}')
  map[id] = Date.now() + 7 * 864e5
  localStorage.setItem(NUDGE, JSON.stringify(map))
}

/** Local calendar day, so the ten turn over at the user's midnight. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function read<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    return v ?? fallback
  } catch {
    return fallback
  }
}

/** The last ten picked, whatever day that was. */
export const storedToday = (): TodayState | null => {
  const v = read<TodayState | null>(KEY, null)
  return v && Array.isArray(v.picks) ? v : null
}

export const loadToday = (): TodayState | null => {
  const v = storedToday()
  if (!v || v.date !== dayKey()) return null
  // A list picked before recent postings were included gets rebuilt once.
  if (TESTING && v.pickVersion !== PICK_VERSION) return null
  return v
}

export async function pickToday(o: { role: string; level: Level; remote: boolean; resumeId: number | null; pro: boolean; maxAge?: number; location?: string }): Promise<TodayState> {
  const maxAge = o.maxAge && o.maxAge > 0 ? o.maxAge : 180
  const location = (o.location ?? '').trim()
  const res = await api.search({ role: searchRole(o.role, o.level), resumeId: o.resumeId, level: o.level, remoteOnly: o.remote, maxAgeDays: maxAge, location })
  const open = res.results
    .filter((r) => !reposts(r.company) && (o.pro || OPEN_ACCESS || TESTING || r.hours_ago >= FRESH_HOURS))
    .sort((a, b) => a.hours_ago - b.hours_ago)
  // A level that leaves nothing is a dead end. A city filter that leaves nothing stays empty.
  if (open.length === 0 && o.level !== 'any' && !location) return pickToday({ ...o, level: 'any' })
  lastSearch.set(res.search.search_id)

  const today = dayKey()
  const seen = read<Record<string, string>>(SEEN, {})
  const picks = onePosting(open)

  const cutoff = dayKey(new Date(Date.now() - 21 * 864e5))
  const kept = Object.fromEntries(Object.entries(seen).filter(([, d]) => d >= cutoff))
  for (const p of picks) kept[p.job_id] ??= today
  localStorage.setItem(SEEN, JSON.stringify(kept))

  const state: TodayState = {
    date: today,
    role: o.role.trim(),
    level: o.level,
    remote: o.remote,
    resumeId: o.resumeId,
    pro: o.pro,
    usedResume: res.search.used_resume,
    picks,
    held: o.pro || OPEN_ACCESS || TESTING ? 0 : res.results.length - open.length,
    matched: res.results.length,
    maxAge,
    location,
    pickVersion: TESTING ? PICK_VERSION : undefined,
  }
  localStorage.setItem(KEY, JSON.stringify(state))
  return state
}

/** Skills the person told us they have that their resume does not list. */
export const knownSkills = {
  get: (): string[] => {
    const v = read<string[]>(KNOWN, [])
    return Array.isArray(v) ? v : []
  },
  toggle: (term: string): string[] => {
    const cur = knownSkills.get()
    const next = cur.includes(term) ? cur.filter((t) => t !== term) : [...cur, term]
    localStorage.setItem(KNOWN, JSON.stringify(next))
    return next
  },
}
