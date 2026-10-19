import type { Channel } from './api'
import { article, skillLabel } from './skills'

export interface MessageInput {
  channel: Channel
  roleLabel: string
  contactName: string
  company: string
  jobTitle: string
  level: string
  matched: string[]
  sender: { name: string; school: string; gradYear: number | null; proof: string }
  tone: 'warm' | 'direct'
}

export interface Draft { subject: string | null; body: string }

const LINKEDIN_LIMIT = 300

const first = (name: string) => name.trim().split(/\s+/)[0] || ''
const clean = (s: string) => s.replace(/\s*[—–]\s*/g, ', ').replace(/\s+([,.])/g, '$1').replace(/ {2,}/g, ' ').trim()

function skillPhrase(skills: string[]): string {
  const pretty = skills.slice(0, 2).map(skillLabel)
  if (!pretty.length) return ''
  return pretty.length === 1 ? pretty[0] : `${pretty[0]} and ${pretty[1]}`
}

function shortTitle(title: string): string {
  return title.replace(/\s*[(\[].*?[)\]]\s*/g, ' ').replace(/\s*[-|,].*$/, '').trim() || title
}

function intro(i: MessageInput): string {
  const year = i.sender.gradYear ? ` '${String(i.sender.gradYear).slice(-2)}` : ''
  const school = i.sender.school ? `${i.sender.school}${year}` : ''
  const skills = skillPhrase(i.matched)
  if (school && skills) return `I'm ${article(school)} ${school} grad who works in ${skills}`
  if (school) return `I'm ${article(school)} ${school} grad`
  if (skills) return `I work in ${skills}`
  return `I'm early in my career and building fast`
}

function linkedin(i: MessageInput): string {
  const hi = i.contactName ? `Hi ${first(i.contactName)},` : 'Hi there,'
  const title = shortTitle(i.jobTitle)
  const proof = i.sender.proof ? ` ${i.sender.proof.replace(/\.$/, '')}.` : ''
  const ask = i.tone === 'direct' ? 'Open to a quick chat this week?' : 'Would you be open to a quick chat?'

  const byRole: Record<string, string[]> = {
    'Technical Recruiter': [`${hi} I saw ${i.company} just posted the ${title} role. ${intro(i)}.${proof} ${ask}`],
    'University Recruiter': [`${hi} I'm applying to ${i.company}'s ${title} role. ${intro(i)}.${proof} Is there anything that helps early career candidates stand out?`],
    'Hiring Manager': [`${hi} I'm applying for ${title} on your team.${proof} ${intro(i)}, and I'd love 10 minutes to learn what the team is building next.`],
    'Peer on the Team': [`${hi} I'm applying for ${title} at ${i.company}. ${intro(i)}.${proof} Would you share what you like about the team? I'll keep it short.`],
    Alumni: [`${hi} fellow ${i.sender.school || 'alum'} here. I'm applying for ${title} at ${i.company}.${proof} Any advice on standing out, or open to a quick chat?`],
  }
  const variants = byRole[i.roleLabel] ?? byRole['Technical Recruiter']

  let text = clean(variants[0])
  if (text.length > LINKEDIN_LIMIT && proof) text = clean(text.replace(proof, ''))
  if (text.length > LINKEDIN_LIMIT) text = clean(text.replace(title, 'open'))
  if (text.length > LINKEDIN_LIMIT) text = `${text.slice(0, LINKEDIN_LIMIT - 1).replace(/\s+\S*$/, '')}…`
  return text
}

function email(i: MessageInput): Draft {
  const title = shortTitle(i.jobTitle)
  const hi = i.contactName ? `Hi ${first(i.contactName)},` : 'Hi,'
  const skills = skillPhrase(i.matched)
  const sign = i.sender.name || 'Your name'

  const opener: Record<string, string> = {
    'Technical Recruiter': `I noticed ${i.company} just opened the ${title} role and wanted to reach out directly.`,
    'University Recruiter': `I'm applying to ${i.company}'s ${title} role and wanted to introduce myself before my application lands in the stack.`,
    'Hiring Manager': `I'm applying for the ${title} role on your team and wanted to put a face to the application.`,
    'Peer on the Team': `I'm applying for ${title} at ${i.company} and would love an insider's view of the team.`,
    Alumni: `I found you through our ${i.sender.school || 'school'} network. I'm applying for ${title} at ${i.company} and would value your perspective.`,
  }
  const ask: Record<string, string> = {
    'Technical Recruiter': 'Would you be open to a 15 minute call, or could you point me to the right recruiter for this team?',
    'University Recruiter': 'Is there anything you recommend early career candidates do to stand out for this role?',
    'Hiring Manager': "Would you have 10 minutes in the next week or two? I'd love to hear what the team is focused on.",
    'Peer on the Team': "Would you be up for a short call? I'd also be grateful if you felt comfortable referring me after we talk.",
    Alumni: 'Would you be open to a quick call? Any advice on the process would mean a lot.',
  }

  const lines = [
    hi,
    '',
    opener[i.roleLabel] ?? opener['Technical Recruiter'],
    '',
    [
      intro(i) + '.',
      skills ? `The posting leans on ${skills}, which is exactly where I've spent my time.` : '',
      i.sender.proof ? `Most recently, ${i.sender.proof.charAt(0).toLowerCase()}${i.sender.proof.slice(1).replace(/\.$/, '')}.` : '',
    ]
      .filter(Boolean)
      .join(' '),
    '',
    ask[i.roleLabel] ?? ask['Technical Recruiter'],
    '',
    'Thank you,',
    sign,
  ]
  const subject = i.tone === 'direct' ? `${title} at ${i.company}` : `Quick question about the ${title} role`
  return { subject: clean(subject), body: lines.map((l) => (l ? clean(l) : l)).join('\n') }
}

export function draftMessage(i: MessageInput): Draft {
  return i.channel === 'linkedin' ? { subject: null, body: linkedin(i) } : email(i)
}

export function linkedinSearchUrl(keywords: string): string {
  return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(keywords)}&origin=GLOBAL_SEARCH_HEADER`
}

export function googleXrayUrl(company: string, title: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`site:linkedin.com/in "${company}" "${title}"`)}`
}

export function fillKeywords(template: string, v: { company: string; role: string; team: string; school: string }): string {
  return template
    .replace('{company}', v.company)
    .replace('{role}', v.role)
    .replace('{team}', v.team)
    .replace('{school}', v.school || 'alumni')
    .replace(/\s+/g, ' ')
    .trim()
}

/** "Senior Software Engineer, Payments" -> team "payments engineering", role "software engineer". */
export function roleAndTeam(title: string): { role: string; team: string } {
  const base = title.toLowerCase().replace(/\s*[(\[].*?[)\]]\s*/g, ' ')
  const [head, ...rest] = base.split(/\s*[,|\-–]\s*/)
  const role = head.replace(/\b(senior|sr\.?|staff|principal|junior|jr\.?|lead|new grad|i{1,3}|[1-3])\b/g, '').replace(/\s+/g, ' ').trim()
  const tail = rest.join(' ').replace(/\b(new grad|20\d\d|remote|us|usa)\b/g, '').trim()
  const domain = /engineer|developer|sre|devops/.test(role) ? 'engineering' : role.split(' ').slice(-1)[0] || ''
  return { role: role || 'engineer', team: tail ? `${tail} ${domain}`.trim() : domain }
}
