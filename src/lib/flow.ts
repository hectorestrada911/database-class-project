import { api } from './api'
import { flatten, guessGradYear, guessName, guessRole, guessSchool, readResumeLayout } from './resume'

export interface ResumeUpload { resumeId: number; skills: string[]; role: string; fileName: string }

// The resume's own lines stay in this browser so it can be fitted to a job
// without another upload. The database keeps the flat text for matching.
const RESUME_KEY = 'leadline.resume'
export interface LocalResume { resumeId: number; fileName: string; text: string }
export function localResume(): LocalResume | null {
  try {
    const v = JSON.parse(localStorage.getItem(RESUME_KEY) || 'null')
    return v && typeof v.text === 'string' ? v : null
  } catch {
    return null
  }
}

/** Reads the file in the browser, stores the text, and fills empty profile fields from it. */
export async function uploadResume(file: File): Promise<ResumeUpload> {
  if (file.size > 8 * 1024 * 1024) throw new Error('That file is over 8 MB. Try a PDF export of your resume.')
  let layout = ''
  try {
    layout = await readResumeLayout(file)
  } catch (e) {
    const m = e instanceof Error ? e.message : ''
    if (/couldn't read|over 8 MB|Scanned/i.test(m)) throw e
    throw new Error("We couldn't read that PDF in this browser. Export it again from Google Docs or Word, or drop a .txt file.")
  }
  const text = flatten(layout)
  if (text.length < 40) throw new Error("We couldn't read text from that file. Scanned PDFs don't work, try exporting again.")
  const saved = await api.addResume(file.name, text.slice(0, 60000))
  try {
    localStorage.setItem(RESUME_KEY, JSON.stringify({ resumeId: saved.resume_id, fileName: file.name, text: layout.slice(0, 60000) } satisfies LocalResume))
  } catch {
    // Storage full or blocked: tailoring will ask for the file again.
  }
  const profile = await api.profile()
  await api.updateProfile({
    name: profile.display_name || guessName(text),
    school: profile.school || guessSchool(text),
    gradYear: profile.grad_year || guessGradYear(text),
    proof: profile.proof_point || '',
  })
  return { resumeId: saved.resume_id, skills: saved.skills, role: guessRole(text), fileName: file.name }
}

const LAST_SEARCH = 'leadline.lastSearch'
export const lastSearch = {
  get: () => Number(localStorage.getItem(LAST_SEARCH)) || null,
  set: (id: number) => localStorage.setItem(LAST_SEARCH, String(id)),
}
