export interface KeywordEntry {
  term: string
  weight: number
  section: 'requirements' | 'responsibilities' | 'preferred' | 'body'
  count: number
  category: 'hard' | 'soft'
}

export function extractKeywords(jobText: string): {
  hard: KeywordEntry[]
  soft: KeywordEntry[]
  titles: string[]
  seniority: string
  raw: KeywordEntry[]
}
export function termsInText(text: string): string[]
export function surfacesFor(term: string): string[]
export function canonicalize(word: string): string
export const CANONICAL_TERMS: string[]
export const ALIASES: Record<string, string[]>
export const SOFT: Record<string, string[]>
