import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Logo } from './ui'

const REPO = 'https://github.com/hectorestrada911/database-class-project'

const appLinks = [
  { to: '/find', label: 'Find jobs' },
  { to: '/pipeline', label: 'Pipeline' },
  { to: '/profile', label: 'Profile' },
]

const projectLinks = [
  { to: '/about', label: 'About' },
  { to: '/guide', label: 'Overview & Instructions' },
  { to: '/blog', label: 'Blog' },
  { to: '/docs', label: 'Source, Executable & Docs' },
]

export default function Layout() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <div className="border-b border-ink/10 bg-ink text-cream">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-1 px-5 py-2 text-xs">
          <span className="font-semibold tracking-wide text-cream/60">CS 514 · Phase 1 Draft Database Product</span>
          {projectLinks.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => `transition hover:text-white ${isActive ? 'text-white underline underline-offset-4' : 'text-cream/80'}`}>
              {l.label}
            </NavLink>
          ))}
        </div>
      </div>

      <nav className="sticky top-0 z-30 border-b border-line/70 bg-cream/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <Link to="/" aria-label="Leadline home">
            <Logo />
          </Link>
          <div className="flex items-center gap-1">
            {appLinks.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) => `rounded-full px-3.5 py-2 text-sm font-medium transition ${isActive ? 'bg-ink text-cream' : 'text-ink-soft hover:bg-sand hover:text-ink'}`}
              >
                {l.label}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-24 border-t border-line bg-paper">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-[2fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-sm text-muted">
              Fresh jobs, the right people, and a first message worth reading. Built on PostgreSQL for SDSU CS 514, Fall 2026.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">Product</p>
            <ul className="mt-3 space-y-2 text-sm">
              {appLinks.map((l) => (
                <li key={l.to}>
                  <Link className="hover:text-ember" to={l.to}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">Class project</p>
            <ul className="mt-3 space-y-2 text-sm">
              {projectLinks.map((l) => (
                <li key={l.to}>
                  <Link className="hover:text-ember" to={l.to}>{l.label}</Link>
                </li>
              ))}
              <li>
                <a className="hover:text-ember" href={REPO} target="_blank" rel="noreferrer">GitHub repository</a>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}
