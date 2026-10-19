// Entity relationship diagram drawn from the real schema. PK = primary key,
// FK = foreign key. Lines follow foreign keys, the dot marks the "many" side.

type Col = [name: string, key?: 'PK' | 'FK' | 'PK FK' | 'UQ']
interface Entity { id: string; x: number; y: number; cols: Col[]; tone?: 'ref' | 'user' | 'job' }

const W = 190
const ROW = 17
const HEAD = 26

const ENTITIES: Entity[] = [
  { id: 'companies', x: 20, y: 20, tone: 'job', cols: [['company_id', 'PK'], ['name'], ['ats'], ['board_token', 'UQ']] },
  { id: 'jobs', x: 20, y: 160, tone: 'job', cols: [['job_id', 'PK'], ['company_id', 'FK'], ['external_id', 'UQ'], ['title'], ['location'], ['level'], ['url'], ['posted_at'], ['is_open'], ['title_doc (tsvector)']] },
  { id: 'job_skills', x: 260, y: 230, tone: 'job', cols: [['job_id', 'PK FK'], ['skill_id', 'PK FK'], ['weight']] },
  { id: 'skills', x: 500, y: 230, tone: 'ref', cols: [['skill_id', 'PK'], ['name', 'UQ'], ['category']] },
  { id: 'skill_aliases', x: 740, y: 230, tone: 'ref', cols: [['alias', 'PK'], ['skill_id', 'FK'], ['pattern (generated)']] },
  { id: 'resume_skills', x: 500, y: 380, tone: 'user', cols: [['resume_id', 'PK FK'], ['skill_id', 'PK FK']] },
  { id: 'resumes', x: 740, y: 400, tone: 'user', cols: [['resume_id', 'PK'], ['workspace_id', 'FK'], ['file_name'], ['body']] },
  { id: 'workspaces', x: 740, y: 20, tone: 'user', cols: [['workspace_id', 'PK'], ['display_name'], ['school'], ['grad_year'], ['proof_point']] },
  { id: 'searches', x: 980, y: 380, tone: 'user', cols: [['search_id', 'PK'], ['workspace_id', 'FK'], ['resume_id', 'FK'], ['role_query'], ['level_filter']] },
  { id: 'search_results', x: 260, y: 470, tone: 'user', cols: [['search_id', 'PK FK'], ['job_id', 'PK FK'], ['rank', 'UQ'], ['score']] },
  { id: 'contact_roles', x: 260, y: 20, tone: 'ref', cols: [['contact_role_id', 'PK'], ['label', 'UQ'], ['search_keywords'], ['why']] },
  { id: 'contacts', x: 500, y: 20, tone: 'user', cols: [['contact_id', 'PK'], ['workspace_id', 'FK'], ['company_id', 'FK'], ['contact_role_id', 'FK'], ['full_name'], ['linkedin_url'], ['email']] },
  { id: 'messages', x: 260, y: 600, tone: 'user', cols: [['message_id', 'PK'], ['workspace_id', 'FK'], ['job_id', 'FK'], ['contact_role_id', 'FK'], ['contact_id', 'FK'], ['channel'], ['body'], ['status']] },
  { id: 'saved_jobs', x: 20, y: 470, tone: 'user', cols: [['workspace_id', 'PK FK'], ['job_id', 'PK FK'], ['stage', 'FK'], ['updated_at']] },
  { id: 'stages', x: 20, y: 620, tone: 'ref', cols: [['stage', 'PK'], ['sort_order', 'UQ']] },
  { id: 'stage_history', x: 500, y: 560, tone: 'user', cols: [['history_id', 'PK'], ['workspace_id', 'FK'], ['job_id', 'FK'], ['from_stage', 'FK'], ['to_stage', 'FK']] },
]

// [one side, many side]
const LINKS: [string, string][] = [
  ['companies', 'jobs'], ['jobs', 'job_skills'], ['skills', 'job_skills'], ['skills', 'skill_aliases'], ['skills', 'resume_skills'],
  ['resumes', 'resume_skills'], ['workspaces', 'resumes'], ['workspaces', 'searches'], ['resumes', 'searches'], ['searches', 'search_results'],
  ['jobs', 'search_results'], ['contact_roles', 'contacts'], ['companies', 'contacts'], ['workspaces', 'contacts'], ['jobs', 'messages'],
  ['contacts', 'messages'], ['jobs', 'saved_jobs'], ['stages', 'saved_jobs'], ['saved_jobs', 'stage_history'],
]

const TONE = { ref: '#ece4d6', user: '#fbe3d9', job: '#e1ece3' }
const h = (e: Entity) => HEAD + e.cols.length * ROW + 6
const center = (e: Entity) => ({ x: e.x + W / 2, y: e.y + h(e) / 2 })

function edge(a: Entity, b: Entity) {
  const ca = center(a)
  const cb = center(b)
  const pt = (e: Entity, toward: { x: number; y: number }) => {
    const c = center(e)
    const dx = toward.x - c.x
    const dy = toward.y - c.y
    const sx = W / 2 / Math.abs(dx || 1e-6)
    const sy = h(e) / 2 / Math.abs(dy || 1e-6)
    const s = Math.min(sx, sy)
    return { x: c.x + dx * s, y: c.y + dy * s }
  }
  return { from: pt(a, cb), to: pt(b, ca) }
}

export default function ERDiagram() {
  const byId = Object.fromEntries(ENTITIES.map((e) => [e.id, e]))
  return (
    <figure className="overflow-x-auto rounded-3xl border border-line bg-white p-4">
      <svg viewBox="0 0 1190 800" className="min-w-[900px]" fontFamily="Inter, sans-serif">
        {LINKS.map(([one, many]) => {
          const { from, to } = edge(byId[one], byId[many])
          return (
            <g key={one + many}>
              <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#14213d" strokeOpacity="0.35" strokeWidth="1.3" />
              <circle cx={to.x} cy={to.y} r="4" fill="#e8603c" />
              <rect x={from.x - 3} y={from.y - 3} width="6" height="6" fill="#14213d" />
            </g>
          )
        })}
        {ENTITIES.map((e) => (
          <g key={e.id} transform={`translate(${e.x},${e.y})`}>
            <rect width={W} height={h(e)} rx="10" fill="#fff" stroke="#14213d" strokeOpacity="0.25" />
            <rect width={W} height={HEAD} rx="10" fill={TONE[e.tone ?? 'ref']} />
            <rect y={HEAD - 10} width={W} height="10" fill={TONE[e.tone ?? 'ref']} />
            <text x="10" y="17" fontSize="12" fontWeight="700" fill="#14213d">{e.id}</text>
            {e.cols.map(([name, key], i) => (
              <g key={name} transform={`translate(0,${HEAD + 13 + i * ROW})`}>
                <text x="10" fontSize="10.5" fill="#3b4660" fontWeight={key?.includes('PK') ? 700 : 400}>{name}</text>
                {key && <text x={W - 10} fontSize="9" textAnchor="end" fill={key.includes('PK') ? '#e8603c' : '#7a7466'} fontWeight="600">{key}</text>}
              </g>
            ))}
          </g>
        ))}
        <g transform="translate(980,560)" fontSize="11" fill="#3b4660">
          <rect width="190" height="120" rx="10" fill="#fbf8f2" stroke="#e2d8c7" />
          <text x="12" y="22" fontWeight="700">Legend</text>
          <rect x="12" y="34" width="12" height="12" fill={TONE.job} /><text x="30" y="44">Job market data (ingested)</text>
          <rect x="12" y="54" width="12" height="12" fill={TONE.user} /><text x="30" y="64">User data (per workspace)</text>
          <rect x="12" y="74" width="12" height="12" fill={TONE.ref} /><text x="30" y="84">Lookup / reference</text>
          <rect x="14" y="96" width="6" height="6" fill="#14213d" /><text x="30" y="103">one</text>
          <circle cx="80" cy="99" r="4" fill="#e8603c" /><text x="90" y="103">many</text>
        </g>
      </svg>
      <figcaption className="mt-2 text-center text-xs text-muted">Leadline ER diagram: 16 tables, every relationship enforced by a foreign key.</figcaption>
    </figure>
  )
}
