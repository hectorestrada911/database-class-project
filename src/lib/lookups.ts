// People opened on LinkedIn, and which of those notes were marked sent.
// LinkedIn does not tell us a message went out. Opening the search counts a person.
// "I sent it" is what marks the message sent.
import { useSyncExternalStore } from 'react'

export interface Lookup {
  jobId: number
  company: string
  role: string
  name: string
  at: number
  sent: boolean
}

const KEY = 'leadline.lookups'
const listeners = new Set<() => void>()

function read(): Lookup[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

let cache = read()

function write(next: Lookup[]) {
  cache = next
  localStorage.setItem(KEY, JSON.stringify(next))
  listeners.forEach((l) => l())
}

function same(a: Lookup, o: { jobId: number; role: string; name: string }) {
  return a.jobId === o.jobId && a.role === o.role && a.name.toLowerCase() === o.name.trim().toLowerCase()
}

/** Count this LinkedIn search once per job, role, and name. */
export function noteLookup(o: { jobId: number; company: string; role: string; name: string }) {
  const name = o.name.trim()
  const list = cache.slice()
  const unnamed = list.find((a) => a.jobId === o.jobId && a.role === o.role && !a.name && !a.sent)
  if (name && unnamed) {
    unnamed.name = name
    unnamed.at = Date.now()
    write(list)
    return
  }
  if (list.some((a) => same(a, { ...o, name }))) return
  list.push({ jobId: o.jobId, company: o.company, role: o.role, name, at: Date.now(), sent: false })
  write(list)
}

/** The note for this person went out. Creates a row if they sent without opening LinkedIn. */
export function noteSent(o: { jobId: number; company: string; role: string; name: string }) {
  const name = o.name.trim()
  const list = cache.slice()
  const hit = list.find((a) => same(a, { ...o, name })) ?? list.find((a) => a.jobId === o.jobId && a.role === o.role && !a.name && !a.sent)
  if (hit) {
    hit.sent = true
    if (name) hit.name = name
    hit.at = Date.now()
  } else {
    list.push({ jobId: o.jobId, company: o.company, role: o.role, name, at: Date.now(), sent: true })
  }
  write(list)
}

export function lookupCounts(rows = cache) {
  return { looked: rows.length, sent: rows.filter((r) => r.sent).length }
}

export function useLookups(): Lookup[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => cache,
    () => cache,
  )
}
