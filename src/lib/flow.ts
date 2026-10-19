import { api } from './api'
import { guessGradYear, guessName, guessRole, guessSchool, readResume } from './resume'

export interface ResumeUpload { resumeId: number; skills: string[]; role: string; fileName: string }

/** Reads the file in the browser, stores the text, and fills empty profile fields from it. */
export async function uploadResume(file: File): Promise<ResumeUpload> {
  if (file.size > 8 * 1024 * 1024) throw new Error('That file is over 8 MB. Try a PDF export of your resume.')
  const text = await readResume(file)
  if (text.length < 40) throw new Error("We couldn't read text from that file. Scanned PDFs don't work, try exporting again.")
  const saved = await api.addResume(file.name, text.slice(0, 60000))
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
