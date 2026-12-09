import { useEffect, useState } from 'react'
import { api, type Stage } from './api'
import { useSession } from './auth'
import { brand } from './companies'

const WROTE: Stage[] = ['messaged', 'applied', 'interviewing', 'offer']

export interface WroteHit {
  jobId: number
  company: string
  title: string
}

function keyOf(name: string) {
  return brand(name).toLowerCase().replace(/[^a-z0-9]/g, '')
}

/**
 * Companies this person already wrote. The next role at that company
 * can say "You already wrote Stripe". LinkedIn will not.
 */
export function useWrote() {
  const { session } = useSession()
  const [hits, setHits] = useState<WroteHit[]>([])

  useEffect(() => {
    if (!session) {
      setHits([])
      return
    }
    let live = true
    api
      .pipeline()
      .then((p) => {
        if (!live) return
        const out: WroteHit[] = []
        const seen = new Set<string>()
        const jobs = [...p.jobs].sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at))
        for (const j of jobs) {
          if (j.messages < 1 && !WROTE.includes(j.stage)) continue
          const key = keyOf(j.company)
          if (!key || seen.has(key)) continue
          seen.add(key)
          out.push({ jobId: j.job_id, company: brand(j.company), title: j.title })
        }
        setHits(out)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [session])

  return (company: string, exceptJobId?: number): WroteHit | null => {
    const key = keyOf(company)
    if (!key) return null
    return hits.find((h) => keyOf(h.company) === key && h.jobId !== exceptJobId) ?? null
  }
}
