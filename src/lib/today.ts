// Ten jobs a day. The ten are picked once per day and kept in this browser,
// so the list holds still while you work through it and changes tomorrow.
import { reposts } from './companies'
import { api, type JobResult, type Level } from './api'
import { lastSearch } from './flow'
import { FRESH_HOURS, TESTING } from './plan'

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
  /** Which picker built this list. Older lists get rebuilt once. */
  pickVersion?: number
}

/** Bump when the testing picker changes, so a saved list from the old rules rebuilds once. */
const PICK_VERSION = 2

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

/** While testing, fill the ten from the newest postings that still match. */
function focusRecent(rows: JobResult[]): JobResult[] {
  if (!TESTING) return rows
  const within = (hours: number) => rows.filter((r) => r.hours_ago <= hours)
  const window = within(72).length >= DAILY ? within(72) : within(24 * 7).length >= DAILY ? within(24 * 7) : rows
  return [...window].sort((a, b) => a.hours_ago - b.hours_ago)
}

export async function pickToday(o: { role: string; level: Level; remote: boolean; resumeId: number | null; pro: boolean }): Promise<TodayState> {
  // While testing, search the last few days first so the ten are actually new, then widen if that is too thin.
  const windows = TESTING ? [3, 7, 14] : [14]
  let res = await api.search({ role: o.role, resumeId: o.resumeId, level: o.level, remoteOnly: o.remote, maxAgeDays: windows[0] })
  let open = focusRecent(res.results.filter((r) => !reposts(r.company) && (o.pro || TESTING || r.hours_ago >= FRESH_HOURS)))
  for (const days of windows.slice(1)) {
    // A short recent list beats padding with jobs from last week.
    if (open.length >= (TESTING ? 4 : DAILY)) break
    res = await api.search({ role: o.role, resumeId: o.resumeId, level: o.level, remoteOnly: o.remote, maxAgeDays: days })
    open = focusRecent(res.results.filter((r) => !reposts(r.company) && (o.pro || TESTING || r.hours_ago >= FRESH_HOURS)))
  }
  // A level that leaves nothing is a dead end. Show every level instead of an empty page.
  if (open.length === 0 && o.level !== 'any') return pickToday({ ...o, level: 'any' })
  lastSearch.set(res.search.search_id)

  const today = dayKey()
  const seen = read<Record<string, string>>(SEEN, {})
  // Jobs shown on an earlier day stay out, unless that leaves fewer than ten.
  let pool = open.filter((r) => !seen[r.job_id] || seen[r.job_id] === today)
  if (pool.length < DAILY) pool = open

  // One per company first, so the ten are ten different doors.
  const picks: JobResult[] = []
  const companies = new Set<number>()
  for (const r of pool) {
    if (picks.length === DAILY) break
    if (companies.has(r.company_id)) continue
    companies.add(r.company_id)
    picks.push(r)
  }
  for (const r of pool) {
    if (picks.length === DAILY) break
    if (!picks.includes(r)) picks.push(r)
  }

  const cutoff = dayKey(new Date(Date.now() - 21 * 864e5))
  const kept = Object.fromEntries(Object.entries(seen).filter(([, d]) => d >= cutoff))
  for (const p of picks) kept[p.job_id] ??= today
  localStorage.setItem(SEEN, JSON.stringify(kept))

  const state: TodayState = {
    date: today,
    role: res.search.role_query,
    level: o.level,
    remote: o.remote,
    resumeId: o.resumeId,
    pro: o.pro,
    usedResume: res.search.used_resume,
    picks,
    held: o.pro || TESTING ? 0 : res.results.length - open.length,
    matched: res.results.length,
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
