import { useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { known, logo } from '../lib/companies'

/** Google first. If that 404s, DuckDuckGo. A letter only after both miss. */
function iconSources(name: string): string[] {
  const primary = logo(name)
  if (!primary) return []
  if (primary.startsWith('/')) return [primary]
  try {
    const domain = new URL(primary).searchParams.get('domain')
    if (domain) return [primary, `https://icons.duckduckgo.com/ip3/${domain}.ico`]
  } catch {
    /* the shipped path is not a URL */
  }
  return [primary]
}

/** A company's own icon on a white tile, so every mark reads on a dark page. Falls back to its initial. */
export function CompanyIcon({ name, className = 'h-9 w-9 rounded-[10px]' }: { name: string; className?: string }) {
  const sources = iconSources(name)
  const [step, setStep] = useState(0)
  const [seen, setSeen] = useState(name)
  if (seen !== name) {
    setSeen(name)
    setStep(0)
  }
  const src = sources[step]
  const local = !!src?.startsWith('/marks/')
  const letter = (known(name) ?? name).trim()[0] || ''
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden bg-white ${className}`}>
      {src ? (
        <img
          src={src}
          alt=""
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          className={local ? 'h-full w-full object-cover' : 'h-[78%] w-[78%] object-contain'}
          onError={() => setStep((n) => n + 1)}
          // A missing site used to come back as a tiny gray globe. Width 0 means it has not decoded yet.
          onLoad={(e) => {
            const w = e.currentTarget.naturalWidth
            if (!local && w > 0 && w < 16) setStep((n) => n + 1)
          }}
        />
      ) : (
        <span className="text-[13px] font-semibold text-[#111]">{letter}</span>
      )}
    </span>
  )
}

/**
 * One job, as one line: the company's logo, the title, where it is, when it
 * went up. Put these in a `ul.jobs` and pointing at one makes the others step
 * back. Clicking it is the only thing it does.
 */
export default function JobRow({
  company,
  title,
  sub,
  right,
  done = false,
  onClick,
  i = 0,
}: {
  company: string
  title: string
  sub: ReactNode
  right?: ReactNode
  /** Already messaged. */
  done?: boolean
  onClick: () => void
  /** Position in the list, so rows arrive one after another. */
  i?: number
}) {
  return (
    <li className="row-in" style={{ '--i': i } as CSSProperties}>
      <button onClick={onClick} className="job group flex w-full items-center gap-4 py-3.5 text-left outline-none">
        <CompanyIcon name={company} className="h-11 w-11 rounded-xl transition-transform duration-300 ease-out group-hover:scale-[1.07]" />
        <span className="job-fade min-w-0 flex-1 transition-transform duration-300 ease-out group-hover:translate-x-1 group-focus-visible:translate-x-1">
          <span className={`block truncate text-[17px] font-medium leading-snug ${done ? 'text-ink-soft' : 'text-ink'}`}>{title.trim()}</span>
          <span className="block truncate text-sm text-ink-soft">{sub}</span>
        </span>
        {done ? (
          <span className="job-fade inline-flex shrink-0 items-center gap-1.5 text-sm text-sage">
            <Check className="check-in h-4 w-4" /> Messaged
          </span>
        ) : (
          right && <span className="job-fade shrink-0 text-sm tabular-nums text-muted">{right}</span>
        )}
        <ArrowRight className="hidden h-4 w-4 shrink-0 -translate-x-2 text-ink opacity-0 transition duration-300 ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 sm:block" />
      </button>
    </li>
  )
}
