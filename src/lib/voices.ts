// The asks a job can open with. One of them is the default for every job.
// Custom ones are the user's own wording, stored as a template with {hey} {company} {title} {me} {link}.
import { useSyncExternalStore } from 'react'

export interface Voice {
  id: string
  name: string
  /** The question, for a built-in. Empty when `template` is the whole message. */
  ask: string
  template?: string
  custom?: boolean
}

export const VOICES: Voice[] = [
  {
    id: 'refer',
    name: 'Refer me',
    ask: 'Would you look at my resume and refer me if it seems like a fit?',
  },
  {
    id: 'who',
    name: 'You do this?',
    ask: 'Is this the kind of work you actually do?',
  },
  {
    id: 'fit',
    name: 'You hiring?',
    ask: 'Are you the one hiring for this, or is there someone better to ask?',
  },
  {
    id: 'there',
    name: "You're there",
    ask: '',
    template: "{hey} I saw you're at {company}. I already applied for the {title} role. Would you look at my resume and refer me if it seems like a fit?",
  },
  {
    id: 'working',
    name: 'Working there',
    ask: '',
    template: "{hey} I saw you're working at {company}. I already applied for the {title} role. Would you refer me if the resume looks right? A tip works too.",
  },
  {
    id: 'resume',
    name: 'My resume',
    ask: '',
    template: '{hey} I applied for the {title} role at {company}. Would you have a chance to look at my resume and refer me if it seems like a fit?',
  },
  {
    id: 'tips',
    name: 'Any tips?',
    ask: '',
    template: "{hey} I applied for the {title} role at {company}. A referral would mean a lot if the resume looks right. If you'd rather just give a tip, that works too.",
  },
]

const KEY = 'leadline.voices'

interface Store {
  defaultId: string
  custom: Voice[]
}

const listeners = new Set<() => void>()

function load(): Store {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (v && typeof v.defaultId === 'string' && Array.isArray(v.custom)) return v
  } catch {
    /* a bad value just falls back to Referral */
  }
  return { defaultId: 'refer', custom: [] }
}

let cache: Store = load()

function write(next: Store) {
  cache = next
  localStorage.setItem(KEY, JSON.stringify(next))
  listeners.forEach((l) => l())
}

export function voiceList(): Voice[] {
  return [...VOICES, ...cache.custom]
}

export function currentVoice(): Voice {
  return voiceList().find((v) => v.id === cache.defaultId) ?? VOICES[0]
}

export function setDefaultVoice(id: string) {
  if (id === cache.defaultId) return
  if (!voiceList().some((v) => v.id === id)) return
  write({ ...cache, defaultId: id })
}

export function saveVoice(name: string, template: string): Voice {
  const v: Voice = { id: `c${Date.now()}`, name: name.trim() || 'Mine', ask: '', template, custom: true }
  write({ defaultId: v.id, custom: [...cache.custom, v] })
  return v
}

/** Keep the same saved note, with new wording. The next job still fills in the company. */
export function updateVoice(id: string, template: string) {
  const custom = cache.custom.map((v) => (v.id === id ? { ...v, template } : v))
  write({ defaultId: id, custom })
}

export function deleteVoice(id: string) {
  const custom = cache.custom.filter((v) => v.id !== id)
  write({ defaultId: cache.defaultId === id ? 'refer' : cache.defaultId, custom })
}

export function useVoices(): Store {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => cache,
    () => cache,
  )
}
