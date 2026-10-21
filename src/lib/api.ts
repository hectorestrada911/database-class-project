import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const supabase = createClient(url, key, { auth: { persistSession: false } })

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
export interface Message { message_id: number; contact_role_id: number; contact_id: number | null; channel: Channel; subject: string | null; body: string; status: MessageStatus; created_at: string; sent_at: string | null }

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

export function workspace(): Promise<string> {
  const existing = localStorage.getItem(WS_KEY)
  if (existing) return Promise.resolve(existing)
  workspacePromise ??= rpc<string>('create_workspace').then((id) => {
    localStorage.setItem(WS_KEY, id)
    return id
  })
  return workspacePromise
}

async function withWs<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const p_ws = await workspace()
  return rpc<T>(fn, { p_ws, ...args })
}

export const api = {
  pulse: () => rpc<Pulse>('market_pulse'),
  latest: (limit = 8) =>
    rpc<{ job_id: number; title: string; company: string; location: string; is_remote: boolean; level: string; posted_at: string; url: string }[]>('latest_jobs', { p_limit: limit }),
  profile: () => withWs<Profile>('get_profile'),
  updateProfile: (p: { name: string; school: string; gradYear: number | null; proof: string }) =>
    withWs<void>('update_profile', { p_name: p.name, p_school: p.school, p_grad_year: p.gradYear, p_proof: p.proof }),
  addResume: (fileName: string, body: string) =>
    withWs<{ resume_id: number; skills: string[] }>('add_resume', { p_file_name: fileName, p_body: body }),
  search: (o: { role: string; resumeId: number | null; level: Level; remoteOnly: boolean; maxAgeDays: number }) =>
    withWs<SearchResponse>('run_search', {
      p_role: o.role,
      p_resume_id: o.resumeId,
      p_level: o.level,
      p_remote_only: o.remoteOnly,
      p_max_age_days: o.maxAgeDays,
      p_limit: 100,
    }),
  getSearch: (id: number) => withWs<SearchResponse>('get_search', { p_search_id: id }),
  searches: () => withWs<{ search_id: number; role_query: string; level_filter: Level; created_at: string; results: number }[]>('list_searches'),
  job: (id: number) => withWs<JobDetail>('get_job', { p_job_id: id }),
  saveContact: (o: { jobId: number; roleId: number; name: string; linkedin: string; email: string }) =>
    withWs<number>('save_contact', { p_job_id: o.jobId, p_role_id: o.roleId, p_name: o.name, p_linkedin: o.linkedin, p_email: o.email }),
  deleteContact: (id: number) => withWs<void>('delete_contact', { p_contact_id: id }),
  saveMessage: (o: { jobId: number; roleId: number; contactId: number | null; channel: Channel; subject: string | null; body: string; status: MessageStatus }) =>
    withWs<number>('save_message', {
      p_job_id: o.jobId,
      p_role_id: o.roleId,
      p_contact_id: o.contactId,
      p_channel: o.channel,
      p_subject: o.subject,
      p_body: o.body,
      p_status: o.status,
    }),
  setMessageStatus: (id: number, status: MessageStatus) => withWs<void>('set_message_status', { p_message_id: id, p_status: status }),
  deleteMessage: (id: number) => withWs<void>('delete_message', { p_message_id: id }),
  setStage: (jobId: number, stage: Stage) => withWs<void>('set_stage', { p_job_id: jobId, p_stage: stage }),
  unsave: (jobId: number) => withWs<void>('unsave_job', { p_job_id: jobId }),
  pipeline: () => withWs<Pipeline>('get_pipeline'),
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
}

export function ago(iso: string): string {
  const h = Math.max(0, (Date.now() - Date.parse(iso)) / 3600000)
  if (h < 1) return 'just now'
  if (h < 24) return `${Math.round(h)}h ago`
  const d = Math.round(h / 24)
  return d === 1 ? 'yesterday' : `${d}d ago`
}

export const LEVELS: { id: Level; label: string }[] = [
  { id: 'any', label: 'Any level' },
  { id: 'intern', label: 'Internship' },
  { id: 'new_grad', label: 'New grad' },
  { id: 'mid', label: 'Mid' },
  { id: 'senior', label: 'Senior' },
]

export const STAGES: { id: Stage; label: string }[] = [
  { id: 'saved', label: 'Saved' },
  { id: 'messaged', label: 'Messaged' },
  { id: 'applied', label: 'Applied' },
  { id: 'interviewing', label: 'Interviewing' },
  { id: 'offer', label: 'Offer' },
  { id: 'closed', label: 'Closed' },
]
