// Plan state lives in localStorage next to the workspace key. Free users get
// the full search and the people map; the first FREE_NOTES notes are free, and
// Pro unlocks every note, AI tailoring, email drafts and whole-web search.
import { useEffect, useReducer } from 'react'

export const FREE_NOTES = 3
export const PRO_PRICE = '$12'

/** Testers get the product. Sending is capped in the database, not in this flag. */
export const OPEN_ACCESS = true

/** Kept so older saved lists are not rebuilt on every visit. */
export const TESTING = false

const PLAN_KEY = 'leadline.plan'
const NOTES_KEY = 'leadline.notes'

export type PaywallReason = 'notes' | 'ai' | 'web' | 'email' | 'fresh' | 'pricing'

/** Roles posted within this many hours are Pro. On Free they open after. */
export const FRESH_HOURS = 24

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const isPro = () => localStorage.getItem(PLAN_KEY) === 'pro'

export function startPro() {
  localStorage.setItem(PLAN_KEY, 'pro')
  emit()
}

export function endPro() {
  localStorage.removeItem(PLAN_KEY)
  emit()
}

function usedJobs(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(NOTES_KEY) || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export const notesUsed = () => usedJobs().length

/** A job's note is open if you're Pro, already opened it, or still have free notes. */
export function noteUnlocked(jobId: number) {
  if (OPEN_ACCESS || TESTING) return true
  const u = usedJobs()
  return isPro() || u.includes(jobId) || u.length < FREE_NOTES
}

/** Counts a free note the first time a job's note is shown. */
export function useFreeNote(jobId: number) {
  if (OPEN_ACCESS || TESTING) return
  const u = usedJobs()
  if (isPro() || u.includes(jobId) || u.length >= FREE_NOTES) return
  u.push(jobId)
  localStorage.setItem(NOTES_KEY, JSON.stringify(u))
  emit()
}

// What the user is looking at, so the paywall can talk about their search.
let ctx: { role: string; jobs: number; fresh: number } = { role: '', jobs: 0, fresh: 0 }
export const setSearchContext = (c: { role: string; jobs: number; fresh: number }) => {
  ctx = c
}
export const searchContext = () => ctx

const HINT_KEY = 'leadline.hint.open'
export const hintSeen = () => localStorage.getItem(HINT_KEY) === '1'
export const markHintSeen = () => localStorage.setItem(HINT_KEY, '1')

const PREF_KEY = 'leadline.pref'
export type LevelPref = { level: 'any' | 'intern' | 'new_grad' | 'mid' | 'senior'; remote: boolean }
export function levelPref(): LevelPref | null {
  try {
    const v = JSON.parse(localStorage.getItem(PREF_KEY) || 'null')
    return v && typeof v.level === 'string' ? v : null
  } catch {
    return null
  }
}
export const setLevelPref = (p: LevelPref) => localStorage.setItem(PREF_KEY, JSON.stringify(p))

export function openPaywall(reason: PaywallReason) {
  window.dispatchEvent(new CustomEvent<PaywallReason>('leadline:paywall', { detail: reason }))
}

export function usePlan() {
  const [, tick] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    listeners.add(tick)
    return () => {
      listeners.delete(tick)
    }
  }, [])
  const used = notesUsed()
  return { pro: isPro(), used, left: Math.max(0, FREE_NOTES - used) }
}
