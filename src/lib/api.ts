import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { brand } from './companies'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** False when the deploy was built without the public database keys, which used to crash the page before it could render. */
export const databaseReady = Boolean(url && key)

/** Lets the site render when those keys are missing. Calls fail instead of taking the page down. */
function offlineClient(): SupabaseClient {
  const error = { message: 'Leadline is not connected to its database.' }
  const failed = Promise.resolve({ data: null, error })
  return {
    rpc: () => failed,
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithPassword: async () => ({ data: { user: null, session: null }, error }),
      signUp: async () => ({ data: { user: null, session: null }, error }),
      signOut: async () => ({ error: null }),
      updateUser: async () => ({ data: { user: null }, error }),
    },
  } as unknown as SupabaseClient
}

export const supabase = databaseReady
  ? createClient(url!, key!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
  : offlineClient()

export type Level = 'any' | 'intern' | 'new_grad' | 'junior' | 'mid' | 'senior' | 'staff'
export type Stage = 'saved' | 'messaged' | 'applied' | 'interviewing' | 'offer' | 'closed'
export type Channel = 'linkedin' | 'email'
export type MessageStatus = 'draft' | 'sent' | 'replied'

export interface Profile {
  display_name: string | null
  school: string | null
  grad_year: number | null
  proof_point: string | null
  resume: { resume_id: number; file_name: string; uploaded_at: string; skills: string[] } | null
}

export interface JobResult {
  rank: number
  score: number
  job_id: number
  title: string
  location: string
  is_remote: boolean
  level: string
  url: string
  posted_at: string
  company_id: number
  company: string
  hours_ago: number
  matched: string[]
  missing: string[]
  saved: boolean
}

export interface SearchResponse {
  search: { search_id: number; role_query: string; level_filter: Level; remote_only: boolean; max_age_days: number; created_at: string; used_resume: boolean }
  results: JobResult[]
  demand: { name: string; jobs: number; have: boolean }[]
}

export interface ContactRole { contact_role_id: number; label: string; search_keywords: string; why: string }
export interface Contact { contact_id: number; contact_role_id: number; full_name: string; linkedin_url: string | null; email: string | null; created_at: string }
export interface Message { message_id: number; contact_role_id: number; contact_id: number | null; channel: Channel; subject: string | null; body: string; status: MessageStatus; created_at: string; sent_at: string | null; kind: string | null }
export interface MessageStats {
  kinds: { kind: string; sent: number; replied: number }[]
  waiting: { message_id: number; job_id: number; kind: string | null; sent_at: string; title: string; company: string; name: string | null }[]
  allowance: { limit: number | null; sent_today: number; unlimited: boolean }
}

export interface JobDetail {
  job: { job_id: number; title: string; location: string; is_remote: boolean; level: string; url: string; posted_at: string; description: string; company_id: number; company: string }
  skills: string[]
  stage: Stage | null
  roles: ContactRole[]
  contacts: Contact[]
  messages: Message[]
}

export interface Pipeline {
  jobs: { job_id: number; stage: Stage; updated_at: string; title: string; url: string; location: string; posted_at: string; company: string; messages: number; replies: number }[]
  stages: { stage: Stage; jobs: number }[]
  funnel: { drafted: number; sent: number; replied: number; reply_rate: number | null } | null
  history: { job_id: number; from_stage: Stage | null; to_stage: Stage; changed_at: string; title: string; company: string }[]
}

export interface FieldJob { job_id: number; title: string; company: string; location: string; is_remote: boolean; posted_at: string }

export interface Pulse {
  open_jobs: number
  last_24h: number
  companies_hiring: number
  last_ingest: string | null
  top_companies: { company: string; posted_this_week: number }[] | null
  top_skills: { name: string; jobs: number }[] | null
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) {
    if (error.message.includes('unknown workspace')) {
      localStorage.removeItem(WS_KEY)
      workspacePromise = null
    }
    throw new Error(error.message)
  }
  return data as T
}

const WS_KEY = 'leadline.workspace'
let workspacePromise: Promise<string> | null = null

export function resetWorkspace() {
  workspacePromise = null
}

/** The signed-in person's workspace. Notes, resume, and profile live here. */
export function workspace(): Promise<string> {
  workspacePromise ??= (async () => {
    const { data } = await supabase.auth.getSession()
    if (!data.session) throw new Error('Sign in to keep your notes.')
    const local = localStorage.getItem(WS_KEY)
    const id = await rpc<string>('claim_workspace', { p_ws: local })
    localStorage.setItem(WS_KEY, id)
    return id
  })()
  return workspacePromise
}

async function withWs<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const p_ws = await workspace()
  return rpc<T>(fn, { p_ws, ...args })
}

// Boards name companies by token ("Openai", "Doordashusa"). Everything the app shows or searches with gets the real spelling.
const named = <T extends { company: string }>(x: T): T => ({ ...x, company: brand(x.company) })
const namedSearch = (r: SearchResponse): SearchResponse => ({ ...r, results: r.results.map(named) })

export const api = {
  pulse: () => rpc<Pulse>('market_pulse'),
  latest: (limit = 8) =>
    rpc<{ job_id: number; title: string; company: string; location: string; is_remote: boolean; level: string; posted_at: string; url: string }[]>('latest_jobs', { p_limit: limit }).then((r) => r.map(named)),
  companyNews: (limit = 200) =>
    rpc<{ company: string; open_roles: number; posted_this_week: number; latest_post: string; latest_job_id: number; latest_title: string }[]>('company_news', { p_limit: limit }),
  /** For each title query: open roles, new this week, and the newest role at each of the named companies. */
  fieldBoard: (queries: string[], names: string[], per = 12) =>
    rpc<{ query: string; open: number; new_this_week: number; jobs: FieldJob[] }[]>('field_board', { p_queries: queries, p_names: names, p_per: per }),
  profile: () => withWs<Profile>('get_profile'),
  updateProfile: (p: { name: string; school: string; gradYear: number | null; proof: string }) =>
    withWs<void>('update_profile', { p_name: p.name, p_school: p.school, p_grad_year: p.gradYear, p_proof: p.proof }),
  addResume: (fileName: string, body: string) =>
    withWs<{ resume_id: number; skills: string[] }>('add_resume', { p_file_name: fileName, p_body: body }),
  search: (o: { role: string; resumeId: number | null; level: Level; remoteOnly: boolean; maxAgeDays: number; location?: string }) =>
    withWs<SearchResponse>('run_search', {
      p_role: o.role,
      p_resume_id: o.resumeId,
      p_level: o.level,
      p_remote_only: o.remoteOnly,
      p_max_age_days: o.maxAgeDays,
      p_location: o.location?.trim() || '',
      p_limit: 3000,
    }).then(namedSearch),
  getSearch: (id: number) => withWs<SearchResponse>('get_search', { p_search_id: id }).then(namedSearch),
  searches: () => withWs<{ search_id: number; role_query: string; level_filter: Level; created_at: string; results: number }[]>('list_searches'),
  job: (id: number) => withWs<JobDetail>('get_job', { p_job_id: id }).then((d) => ({ ...d, job: named(d.job) })),
  saveContact: (o: { jobId: number; roleId: number; name: string; linkedin: string; email: string }) =>
    withWs<number>('save_contact', { p_job_id: o.jobId, p_role_id: o.roleId, p_name: o.name, p_linkedin: o.linkedin, p_email: o.email }),
  deleteContact: (id: number) => withWs<void>('delete_contact', { p_contact_id: id }),
  saveMessage: (o: { jobId: number; roleId: number; contactId: number | null; channel: Channel; subject: string | null; body: string; status: MessageStatus; kind: string }) =>
    withWs<number>('save_message', {
      p_job_id: o.jobId,
      p_role_id: o.roleId,
      p_contact_id: o.contactId,
      p_channel: o.channel,
      p_subject: o.subject,
      p_body: o.body,
      p_status: o.status,
      p_kind: o.kind,
    }),
  messageStats: () => withWs<MessageStats>('message_stats'),
  setMessageStatus: (id: number, status: MessageStatus) => withWs<void>('set_message_status', { p_message_id: id, p_status: status }),
  deleteMessage: (id: number) => withWs<void>('delete_message', { p_message_id: id }),
  setStage: (jobId: number, stage: Stage) => withWs<void>('set_stage', { p_job_id: jobId, p_stage: stage }),
  unsave: (jobId: number) => withWs<void>('unsave_job', { p_job_id: jobId }),
  pipeline: () => withWs<Pipeline>('get_pipeline').then((p) => ({ ...p, jobs: (p.jobs ?? []).map(named), history: (p.history ?? []).map(named) })),
}

async function server<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/${path}`, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({ error: `Server returned ${res.status}` }))
  if (!res.ok) throw new Error(data.error || `Server returned ${res.status}`)
  return data as T
}

let healthPromise: Promise<{ openai: boolean }> | null = null

export const ai = {
  health: () => (healthPromise ??= server<{ openai: boolean }>('health').catch(() => ({ openai: false }))),
  discover: (role: string, level: Level) =>
    server<{ suggested: number; verified: number; inserted: number; companies: number }>('discover', { role, level }),
  write: (input: unknown) => server<{ subject: string | null; body: string }>('write', input),
  tailor: (input: unknown) => server<{ summary: string | null; bullets: { id: string; text: string }[] }>('tailor', input),
  importJob: (url: string) => server<{ job_id: number; title: string; company: string; url: string; location: string; is_remote: boolean }>('import', { url }),
  review: (body: string, email?: string | null) => server<{ ok: boolean }>('review', { body, email: email || null }),
}

export function ago(iso: string): string {
  const h = Math.max(0, (Date.now() - Date.parse(iso)) / 3600000)
  if (h < 1) return 'just now'
  if (h < 24) return `${Math.round(h)}h ago`
  const d = Math.round(h / 24)
  return d === 1 ? 'yesterday' : `${d}d ago`
}

/** One city for a line of text: "Atlanta; Austin; Boston" and "HQ: San Francisco, CA" both shorten. */
export const place = (j: { location: string; is_remote: boolean }) =>
  j.is_remote
    ? 'Remote'
    : (j.location || '')
        .replace(/^(HQ|Hybrid|On-?site|In[- ]office)\s*[:-]\s*/i, '')
        .replace(/^US-[A-Z]{2}-/, '')
        .split(/[,;|]|\s\/\s/)[0]
        .trim() || 'United States'

export const AGES: { d: number; label: string }[] = [
  { d: 1, label: 'Today' },
  { d: 7, label: '7 days' },
  { d: 30, label: '30 days' },
  { d: 180, label: '6 months' },
]

export const LEVELS: { id: Level; label: string }[] = [
  { id: 'any', label: 'Any level' },
  { id: 'intern', label: 'Internship' },
  { id: 'new_grad', label: 'New grad' },
  { id: 'mid', label: 'Mid' },
  { id: 'senior', label: 'Senior' },
]

export const STAGES: { id: Stage; label: string }[] = [
  { id: 'saved', label: 'Reached' },
  { id: 'messaged', label: 'Messaged' },
  { id: 'applied', label: 'Waiting' },
  { id: 'interviewing', label: 'Interview' },
  { id: 'offer', label: 'Offer' },
  { id: 'closed', label: 'Closed' },
]
