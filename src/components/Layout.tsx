import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { Logo } from './ui'
import ReviewButton from './ReviewButton'
import Paywall from './Paywall'
import { openPaywall, usePlan } from '../lib/plan'
import { signOut, useSession } from '../lib/auth'
import { databaseReady } from '../lib/api'

const REPO = 'https://github.com/hectorestrada911/database-class-project'

const appLinks = [
  { to: '/today', label: 'Jobs', hint: 'Roles to message' },
  { to: '/find', label: 'Search', hint: 'Look up a title' },
  { to: '/pipeline', label: 'Sent', hint: 'Notes you already sent' },
  { to: '/profile', label: 'You', hint: 'Resume and password' },
]

const projectLinks = [
  { to: '/about', label: 'About', note: 'Team, mission, startup path' },
  { to: '/guide', label: 'Overview & Instructions', note: 'How to use and run it' },
  { to: '/blog', label: 'Blog', note: 'One paragraph from each of us' },
  { to: '/docs', label: 'Source, Executable & Docs', note: 'GitHub, live app, technical PDF' },
]

function ProjectMenu() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  const active = projectLinks.some((l) => pathname.startsWith(l.to))
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-sm transition ${active ? 'text-ink' : 'text-muted hover:text-ink'}`}
        aria-expanded={open}
      >
        CS 514 <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="rise absolute right-0 top-10 w-72 rounded-xl border border-line bg-paper p-1.5 shadow-lift">
          {projectLinks.map((l) => (
            <Link key={l.to} to={l.to} className="block rounded-lg px-3 py-2 transition hover:bg-sand">
              <span className="block text-sm font-medium text-ink">{l.label}</span>
              <span className="block text-xs text-muted">{l.note}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  const { pathname } = useLocation()
  const { pro } = usePlan()
  const { session } = useSession()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <Paywall />
      <nav className="sticky top-0 z-30 border-b border-line/80 bg-cream/80 backdrop-blur-lg">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:gap-6 sm:px-6">
          <Link to="/" aria-label="Leadline home" className="shrink-0">
            <Logo compact />
          </Link>
          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
            {appLinks.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                title={l.hint}
                className={({ isActive }) => `inline-flex h-8 shrink-0 items-center rounded-md px-1.5 text-sm transition sm:px-2.5 ${isActive ? 'text-ink' : 'text-muted hover:text-ink'}`}
              >
                {l.label}
              </NavLink>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ReviewButton email={session?.user.email} />
            <div className="hidden md:block">
              <ProjectMenu />
            </div>
            {session ? (
              <>
                <span className="hidden max-w-36 truncate text-sm text-muted lg:inline" title={session.user.email ?? ''}>
                  {session.user.email}
                </span>
                <button onClick={() => signOut()} className="inline-flex h-8 items-center rounded-md px-2 text-sm text-muted transition hover:text-ink">
                  Log out
                </button>
                {pro ? (
                  <button onClick={() => openPaywall('pricing')} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-sage/30 bg-sage-soft px-3 text-sm font-medium text-sage">
                    Pro
                  </button>
                ) : (
                  <Link to="/" className="hidden h-8 items-center whitespace-nowrap rounded-lg bg-ink px-3 text-sm font-medium text-cream transition hover:bg-ink/85 sm:inline-flex">
                    Find a match
                  </Link>
                )}
              </>
            ) : (
              <Link to="/login" className="inline-flex h-8 items-center whitespace-nowrap rounded-lg bg-ink px-3 text-sm font-medium text-cream transition hover:bg-ink/85">
                Log in
              </Link>
            )}
          </div>
        </div>
      </nav>
      {!databaseReady && (
        <p className="border-b border-line bg-sand px-6 py-2 text-center text-sm text-ink" role="status">
          This deploy is not connected to the job database, so live postings cannot load.
        </p>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-32 border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-[2fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">Your daily 10. Each note asks the recruiter to refer you.</p>
          </div>
          <div>
            <p className="text-sm font-medium">Product</p>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {appLinks.map((l) => (
                <li key={l.to}>
                  <Link className="hover:text-ink" to={l.to}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-medium">CS 514 project</p>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {projectLinks.map((l) => (
                <li key={l.to}>
                  <Link className="hover:text-ink" to={l.to}>{l.label}</Link>
                </li>
              ))}
              <li>
                <a className="hover:text-ink" href={REPO} target="_blank" rel="noreferrer">GitHub</a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line">
          <p className="mx-auto max-w-6xl px-6 py-5 text-xs text-muted">© 2026 Leadline. A San Diego State University CS 514 database project.</p>
        </div>
      </footer>
    </div>
  )
}
