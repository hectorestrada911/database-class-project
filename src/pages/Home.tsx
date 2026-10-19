import { useEffect, useMemo, useState } from 'react'
import { skillLabel } from '../lib/skills'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Clock, Mail, ShieldCheck, Sparkles, Users } from 'lucide-react'
import StartSearch from '../components/StartSearch'
import { Chip, Eyebrow, Linkedin, btn } from '../components/ui'
import { api, ago, type Pulse } from '../lib/api'
import { draftMessage } from '../lib/messages'

const img = (f: string) => `${import.meta.env.BASE_URL}img/${f}`

function useCount(target: number, ms = 1200) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!target) return
    const start = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms)
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return n
}

function Stat({ value, label }: { value: number; label: string }) {
  const n = useCount(value)
  return (
    <div>
      <p className="font-serif text-4xl tabular-nums">{value ? n.toLocaleString() : '—'}</p>
      <p className="mt-1 text-xs uppercase tracking-widest text-muted">{label}</p>
    </div>
  )
}

const STEPS = [
  {
    img: 'sunrise-city.jpg',
    n: '01',
    title: 'Jobs posted this week, not last quarter',
    body: 'Leadline reads company career boards directly, every few hours. You only see roles that went live recently, ranked against your resume.',
  },
  {
    img: 'coffee-chat.jpg',
    n: '02',
    title: 'The five people worth messaging',
    body: 'For every job we map who actually moves your application: the recruiter, the hiring manager, a peer on the team, and alumni from your school.',
  },
  {
    img: 'writing.jpg',
    n: '03',
    title: 'A first message written for them',
    body: 'Each note is tailored to the person, the role, and the skills you share with the posting. LinkedIn notes fit the 300 character limit.',
  },
]

const DEMO_ROLES = ['Technical Recruiter', 'Hiring Manager', 'Peer on the Team', 'Alumni'] as const

export default function Home() {
  const [pulse, setPulse] = useState<Pulse | null>(null)
  const [demoRole, setDemoRole] = useState<(typeof DEMO_ROLES)[number]>('Technical Recruiter')
  const [demoChannel, setDemoChannel] = useState<'linkedin' | 'email'>('linkedin')

  useEffect(() => {
    api.pulse().then(setPulse).catch(() => setPulse(null))
  }, [])

  const demo = useMemo(
    () =>
      draftMessage({
        channel: demoChannel,
        roleLabel: demoRole,
        contactName: 'Jordan Lee',
        company: 'Figma',
        jobTitle: 'Software Engineer, New Grad',
        level: 'new_grad',
        matched: ['typescript', 'react'],
        sender: { name: 'Maya Patel', school: 'SDSU', gradYear: 2026, proof: 'I built a scheduling app that 2,000 students use every week' },
        tone: 'warm',
      }),
    [demoRole, demoChannel],
  )

  return (
    <div>
      {/* hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div>
            <div className="rise">
              <Eyebrow>Fresh jobs · real people · first messages</Eyebrow>
            </div>
            <h1 className="rise rise-1 mt-5 font-serif text-[3.4rem] leading-[0.98] tracking-tight sm:text-7xl">
              Skip the pile.
              <br />
              <em className="text-ember">Talk to the people</em> who hire.
            </h1>
            <p className="rise rise-2 mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
              Type the role you want or drop in your resume. Leadline finds jobs posted in the last few days, tells you exactly who to reach at each company, and
              writes the message for you.
            </p>
            <div className="rise rise-3 mt-8 max-w-xl">
              <StartSearch />
            </div>
            <div className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6">
              <Stat value={pulse?.open_jobs ?? 0} label="Open US roles" />
              <Stat value={pulse?.last_24h ?? 0} label="Posted in 24h" />
              <Stat value={pulse?.companies_hiring ?? 0} label="Hiring this week" />
            </div>
            {pulse?.last_ingest && <p className="mt-3 text-xs text-muted">Live from our PostgreSQL database. Last refreshed {ago(pulse.last_ingest)}.</p>}
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
            <div className="grain relative overflow-hidden rounded-[2.25rem] shadow-lift">
              <img src={img('hero.jpg')} alt="A recent graduate planning her job search by a sunlit window" className="aspect-[4/4.4] w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/40 via-transparent to-transparent" />
            </div>

            <div className="rise rise-2 absolute -left-4 top-10 w-64 rounded-2xl border border-line bg-white/95 p-4 shadow-lift backdrop-blur sm:-left-10">
              <div className="flex items-center justify-between text-xs text-muted">
                <span className="inline-flex items-center gap-1 font-medium text-sage">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sage" /> Posted 3h ago
                </span>
                <span className="font-semibold text-ink">92 match</span>
              </div>
              <p className="mt-2 font-semibold leading-snug">Software Engineer, New Grad</p>
              <p className="text-sm text-muted">Figma · San Francisco, CA</p>
              <div className="mt-3 flex flex-wrap gap-1">
                <Chip tone="good">typescript</Chip>
                <Chip tone="good">react</Chip>
                <Chip tone="gap">+ graphql</Chip>
              </div>
            </div>

            <div className="rise rise-3 absolute -bottom-6 -right-2 w-72 rounded-2xl bg-ink p-4 text-cream shadow-lift sm:-right-8">
              <p className="flex items-center gap-2 text-xs text-cream/60">
                <Linkedin className="h-3.5 w-3.5" /> To Jordan, Technical Recruiter
              </p>
              <p className="mt-2 text-sm leading-relaxed">
                Hi Jordan, I saw Figma just posted the Software Engineer role. I'm an SDSU '26 grad who works in TypeScript and React…
              </p>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-cream/50">212 / 300</span>
                <span className="rounded-full bg-ember px-2.5 py-1 font-semibold">Copy & open</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* live companies */}
      {pulse?.top_companies?.length ? (
        <section className="border-y border-line bg-paper/70">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">Posting the most this week</p>
            {pulse.top_companies.slice(0, 8).map((c) => (
              <span key={c.company} className="font-serif text-xl text-ink/80">
                {c.company}
                <sup className="ml-1 font-sans text-[10px] font-semibold text-ember">{c.posted_this_week}</sup>
              </span>
            ))}
          </div>
        </section>
      ) : null}

      {/* how it works */}
      <section className="mx-auto max-w-7xl px-5 py-24">
        <div className="max-w-2xl">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-3 font-serif text-5xl leading-tight">Three steps between you and a conversation.</h2>
          <p className="mt-4 text-lg text-ink-soft">Most applications land in a pile of a thousand. A short note to the right person is the shortcut nobody tells you about.</p>
        </div>
        <div className="mt-14 grid gap-8 md:grid-cols-3">
          {STEPS.map((s) => (
            <article key={s.n} className="group">
              <div className="grain relative overflow-hidden rounded-3xl">
                <img src={img(s.img)} alt="" className="aspect-[4/3] w-full object-cover transition duration-700 group-hover:scale-[1.04]" />
                <span className="absolute left-4 top-4 rounded-full bg-cream/90 px-3 py-1 font-serif text-lg">{s.n}</span>
              </div>
              <h3 className="mt-6 text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{s.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* message demo */}
      <section className="grain relative overflow-hidden bg-ink text-cream">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-24 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ember">Try it</p>
            <h2 className="mt-3 font-serif text-5xl leading-tight">Same job. A different message for every person.</h2>
            <p className="mt-4 max-w-lg text-lg text-cream/70">
              A recruiter wants to know you fit the req. A manager wants proof you can do the work. An alum wants a reason to help. Pick who you're writing to.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {DEMO_ROLES.map((r) => (
                <button
                  key={r}
                  onClick={() => setDemoRole(r)}
                  className={`rounded-full border px-4 py-2 text-sm font-medium transition ${demoRole === r ? 'border-ember bg-ember text-white' : 'border-white/15 text-cream/80 hover:border-white/40'}`}
                >
                  {r}
                </button>
              ))}
            </div>
            <ul className="mt-10 space-y-3 text-cream/80">
              {['Uses the skills you and the posting share', 'Fits LinkedIn’s 300 character connection note', 'Never invents people. You choose who to send it to.'].map((t) => (
                <li key={t} className="flex items-start gap-3">
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-ember" /> {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-6 backdrop-blur">
            <div className="flex items-center justify-between">
              <div className="flex rounded-full bg-white/10 p-1 text-sm">
                {(['linkedin', 'email'] as const).map((c) => (
                  <button key={c} onClick={() => setDemoChannel(c)} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition ${demoChannel === c ? 'bg-cream text-ink' : 'text-cream/70'}`}>
                    {c === 'linkedin' ? <Linkedin className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
                    {c === 'linkedin' ? 'LinkedIn note' : 'Email'}
                  </button>
                ))}
              </div>
              <span className="text-xs text-cream/50">Figma · Software Engineer, New Grad</span>
            </div>
            {demo.subject && (
              <p className="mt-6 text-sm">
                <span className="text-cream/50">Subject: </span>
                {demo.subject}
              </p>
            )}
            <p key={demoRole + demoChannel} className="rise mt-4 whitespace-pre-line text-[15px] leading-relaxed">
              {demo.body}
            </p>
            {demoChannel === 'linkedin' && <p className="mt-4 text-right text-xs tabular-nums text-cream/50">{demo.body.length} / 300</p>}
          </div>
        </div>
      </section>

      {/* skills in demand */}
      {pulse?.top_skills?.length ? (
        <section className="mx-auto max-w-7xl px-5 py-24">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <Eyebrow>Live market read</Eyebrow>
              <h2 className="mt-3 font-serif text-5xl leading-tight">What employers asked for this week.</h2>
              <p className="mt-4 text-lg text-ink-soft">
                Counted straight from the descriptions of every job posted in the last 7 days. Upload your resume and Leadline shows which ones you already have.
              </p>
              <Link to="/find" className={`${btn.primary} mt-8`}>
                See how you stack up <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="space-y-3">
              {pulse.top_skills.slice(0, 10).map((s, i) => {
                const max = pulse.top_skills![0].jobs
                return (
                  <div key={s.name} className="grid grid-cols-[8rem_1fr_3.5rem] items-center gap-4 text-sm">
                    <span className="truncate font-medium">{skillLabel(s.name)}</span>
                    <div className="h-3 overflow-hidden rounded-full bg-sand">
                      <div className="rise h-full rounded-full bg-ink" style={{ width: `${(s.jobs / max) * 100}%`, animationDelay: `${i * 0.05}s`, opacity: 1 - i * 0.06 }} />
                    </div>
                    <span className="text-right tabular-nums text-muted">{s.jobs.toLocaleString()}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* pricing */}
      <section className="border-t border-line bg-paper/60">
        <div className="mx-auto max-w-7xl px-5 py-24">
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow>Pricing</Eyebrow>
            <h2 className="mt-3 font-serif text-5xl">Cheaper than one month of guessing.</h2>
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {[
              { name: 'Free', price: '$0', note: 'forever', items: ['5 searches a day', 'Jobs from the last 7 days', 'People map for every job', 'LinkedIn note drafts'], cta: 'Start free' },
              { name: 'Pro', price: '$12', note: 'per month', items: ['Unlimited searches', 'Resume match scores', 'Email drafts and follow-ups', 'Pipeline with reply tracking', 'Alerts when a fit posts'], cta: 'Start 7-day trial', featured: true },
              { name: 'Campus', price: '$4', note: 'per student, billed to the school', items: ['Everything in Pro', 'Career center dashboard', 'Alumni network built in', 'Placement reporting'], cta: 'Talk to us' },
            ].map((p) => (
              <div key={p.name} className={`relative rounded-3xl border p-8 ${p.featured ? 'border-ink bg-ink text-cream shadow-lift' : 'border-line bg-cream'}`}>
                {p.featured && <span className="absolute -top-3 left-8 rounded-full bg-ember px-3 py-1 text-xs font-semibold text-white">Most popular</span>}
                <p className="font-semibold">{p.name}</p>
                <p className="mt-4">
                  <span className="font-serif text-6xl">{p.price}</span> <span className={p.featured ? 'text-cream/60' : 'text-muted'}>{p.note}</span>
                </p>
                <ul className="mt-6 space-y-2.5 text-sm">
                  {p.items.map((i) => (
                    <li key={i} className="flex gap-2">
                      <Check className={`h-4 w-4 shrink-0 ${p.featured ? 'text-ember' : 'text-sage'}`} /> {i}
                    </li>
                  ))}
                </ul>
                <Link to="/find" className={`mt-8 w-full ${p.featured ? btn.ember : btn.ghost}`}>
                  {p.cta}
                </Link>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-muted">Draft pricing for the class project. Everything is free while we build.</p>
        </div>
      </section>

      {/* trust */}
      <section className="mx-auto max-w-7xl px-5 py-24">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { icon: Clock, t: 'Fresh by default', b: 'Every job carries the time it was posted. Anything older than 30 days drops out automatically.' },
            { icon: Users, t: 'Real people, your choice', b: 'We never scrape or invent contacts. We tell you who to find, open the search, and you save who you pick.' },
            { icon: ShieldCheck, t: 'Your data stays yours', b: 'No email or password. Your workspace is a private key in your browser, and the database only answers to it.' },
          ].map(({ icon: Icon, t, b }) => (
            <div key={t} className="rounded-3xl border border-line bg-paper p-7">
              <Icon className="h-6 w-6 text-ember" />
              <p className="mt-4 text-lg font-semibold">{t}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{b}</p>
            </div>
          ))}
        </div>

        <div className="grain relative mt-16 overflow-hidden rounded-[2.5rem]">
          <img src={img('sunrise-city.jpg')} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/30" />
          <div className="relative max-w-2xl px-8 py-16 text-cream sm:px-14">
            <Sparkles className="h-6 w-6 text-ember" />
            <h2 className="mt-4 font-serif text-5xl leading-tight">Your next conversation is one search away.</h2>
            <div className="mt-8">
              <StartSearch dark />
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
