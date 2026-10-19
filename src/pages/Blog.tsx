import { PageHeader } from '../components/ui'
import { TEAM } from '../content/team'

const img = (f: string) => `${import.meta.env.BASE_URL}img/${f}`

export default function Blog() {
  return (
    <div className="mx-auto max-w-3xl px-5">
      <PageHeader eyebrow="Blog · October 19, 2026" title="Why we built Leadline, in our own words.">
        One paragraph from each of us on what we worked on and what makes this project different.
      </PageHeader>

      <div className="grain relative overflow-hidden rounded-[2rem]">
        <img src={img('writing.jpg')} alt="Hands typing a message on a laptop" className="aspect-[16/8] w-full object-cover" />
      </div>

      <div className="mt-14 space-y-12">
        {TEAM.map((m) => (
          <article key={m.name} className={m.placeholder ? 'opacity-60' : ''}>
            <div className="flex items-center gap-4">
              <div className="grid h-12 w-12 place-items-center rounded-full bg-ink font-serif text-xl text-cream">
                {m.name
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div>
                <p className="font-semibold">{m.name}</p>
                <p className="text-sm text-ember">{m.role}</p>
              </div>
            </div>
            <p className="mt-5 text-lg leading-relaxed text-ink-soft">{m.blog}</p>
          </article>
        ))}
      </div>
    </div>
  )
}
