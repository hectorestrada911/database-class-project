import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

// A horizontal jump this wide (in PDF points) is a right-aligned date or city, not a space.
const COLUMN_GAP = 18

/**
 * The resume as lines of text. A tab marks where a line jumps to its
 * right-aligned part ("Software Engineer Intern⇥Jul 2026 – Oct 2026"), which
 * is what lets the tailored copy be laid out like the original.
 */
export async function readResumeLayout(file: File): Promise<string> {
  if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
    const pages: string[] = []
    for (let i = 1; i <= Math.min(doc.numPages, 6); i++) {
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      let line = ''
      let lastY: number | null = null
      let lastEnd: number | null = null
      const out: string[] = []
      for (const item of content.items) {
        if (!('str' in item)) continue
        const x = item.transform[4]
        const y = item.transform[5]
        if (lastY !== null && Math.abs(y - lastY) > 2) {
          out.push(line)
          line = ''
          lastEnd = null
        }
        if (item.str.trim()) {
          if (lastEnd !== null && x - lastEnd > COLUMN_GAP && line.trim()) line = `${line.replace(/\s+$/, '')}\t`
          lastEnd = x + item.width
        }
        line += item.str
        lastY = y
      }
      out.push(line)
      pages.push(out.join('\n'))
    }
    return pages.join('\n').replace(/ +/g, ' ').replace(/ ?\t ?/g, '\t').trim()
  }
  return (await file.text()).replace(/\r/g, '').trim()
}

/** Plain text, one space between words. This is what the database stores and matches on. */
export const flatten = (layout: string) => layout.replace(/[ \t]+/g, ' ').trim()

export async function readResume(file: File): Promise<string> {
  return flatten(await readResumeLayout(file))
}

const ROLE_HINTS: [RegExp, string][] = [
  [/machine learning|deep learning|pytorch|tensorflow/i, 'machine learning engineer'],
  [/data scien/i, 'data scientist'],
  [/data analy|tableau|power bi/i, 'data analyst'],
  [/product manag/i, 'product manager'],
  [/ux|ui design|figma/i, 'product designer'],
  [/devops|kubernetes|terraform|site reliability/i, 'site reliability engineer'],
  [/front[\s-]?end|react|css/i, 'frontend engineer'],
  [/software|developer|engineer|computer science/i, 'software engineer'],
]

export function guessRole(text: string): string {
  const counts = ROLE_HINTS.map(([rx, role]) => ({ role, n: (text.match(new RegExp(rx.source, 'gi')) || []).length }))
  const software = counts.find((c) => c.role === 'software engineer')?.n ?? 0
  const best = counts.filter((c) => c.n > 0).sort((a, b) => b.n - a.n)[0]
  if (!best) return ''
  if (best.role !== 'software engineer' && best.n < software / 2) return 'software engineer'
  return best.role
}

export function guessGradYear(text: string): number | null {
  const years = [...text.matchAll(/\b(20[2-3]\d)\b/g)].map((m) => Number(m[1])).filter((y) => y <= new Date().getFullYear() + 4)
  return years.length ? Math.max(...years) : null
}

export function guessSchool(text: string): string {
  const m = text.match(/(?:University of [A-Z][\w ]+|[A-Z][\w.]+(?: [A-Z][\w.]+)* (?:University|College|Institute of Technology))/)
  return m ? m[0].replace(/\s+/g, ' ').trim().slice(0, 80) : ''
}

export function guessName(text: string): string {
  const firstLine = text.split('\n').map((l) => l.trim()).find((l) => l.length > 2) || ''
  if (!/^[A-Z][a-zA-Z'-]+(?: [A-Z][a-zA-Z'.-]+){1,3}$/.test(firstLine)) return ''
  // Resumes often set the name in capitals. A note should not shout it.
  return firstLine === firstLine.toUpperCase() ? firstLine.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : firstLine
}
