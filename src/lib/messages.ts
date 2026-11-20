import type { Channel } from './api'
import { skillLabel } from './skills'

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
  /** The posting's URL. When set, the note ends with it so the reader knows exactly which role. */
  link?: string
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

/** One short line about the sender. Empty when we know nothing, so the note never invents a bio. */
function about(i: MessageInput): string {
  const year = i.sender.gradYear ? ` '${String(i.sender.gradYear).slice(-2)}` : ''
  const school = i.sender.school ? `${i.sender.school}${year}` : ''
  const skills = skillPhrase(i.matched)
  if (school && skills) return `I'm ${school}, mostly ${skills}.`
  if (school) return `I'm ${school}.`
  if (skills) return `I mostly work in ${skills}.`
  return ''
}

function linkedin(i: MessageInput): string {
  const hey = i.contactName ? `Hey ${first(i.contactName)}!` : 'Hey!'
  const title = shortTitle(i.jobTitle)
  const me = about(i)
  const proof = i.sender.proof ? ` ${i.sender.proof.replace(/\.$/, '')}.` : ''

  const open: Record<string, string> = {
    'Technical Recruiter': `${hey} Saw ${i.company} posted the ${title} role and wanted to reach out.`,
    'University Recruiter': `${hey} I'm applying for the ${title} role at ${i.company}.`,
    'Hiring Manager': `${hey} Applying for ${title} on your team. Hope this isn't too out of the blue.`,
    'Peer on the Team': `${hey} Applying for ${title} at ${i.company} and wanted to ask someone on the team.`,
    Alumni: `${hey} Fellow ${i.sender.school || 'alum'} here. Applying for ${title} at ${i.company}.`,
  }
  const ask: Record<string, string> = {
    'Technical Recruiter': 'Any tips or tricks for getting this in front of the right person?',
    'University Recruiter': 'Any tips or tricks that help early career people stand out?',
    'Hiring Manager': 'Any tips on what the team actually looks for?',
    'Peer on the Team': 'Any tips or tricks from the inside, or open to referring me?',
    Alumni: 'Any tips or tricks for standing out there?',
  }

  // The link always rides along, so copying the note is the whole send. Text shrinks to keep the total at 300.
  const link = i.link ? `\n${i.link}` : ''
  const limit = LINKEDIN_LIMIT - link.length
  if (limit < 24) return (i.link ?? '').slice(0, LINKEDIN_LIMIT)
  const question = ask[i.roleLabel] ?? ask['Technical Recruiter']
  let text = clean(`${open[i.roleLabel] ?? open['Technical Recruiter']} ${me}${proof} ${question}`)
  if (text.length > limit && proof) text = clean(text.replace(proof, ' '))
  if (text.length > limit && me) text = clean(text.replace(me, ''))
  if (text.length > limit) text = clean(`${hey} Saw the ${title} role at ${i.company}. ${question}`)
  if (text.length > limit) text = `${text.slice(0, limit - 1).replace(/\s+\S*$/, '')}…`
  return text + link
}

function email(i: MessageInput): Draft {
  const title = shortTitle(i.jobTitle)
  const hi = i.contactName ? `Hey ${first(i.contactName)}!` : 'Hey!'
  const skills = skillPhrase(i.matched)
  const sign = i.sender.name || 'Your name'

  const opener: Record<string, string> = {
    'Technical Recruiter': `Saw ${i.company} just posted the ${title} role and wanted to reach out before I vanish into the pile.`,
    'University Recruiter': `I'm going for ${i.company}'s ${title} role. Figured I'd say hi before the application lands.`,
    'Hiring Manager': `I'm applying for ${title} on your team. Hope a note like this isn't too out of the blue.`,
    'Peer on the Team': `I'm applying for ${title} at ${i.company} and wanted to ask someone who actually does the work.`,
    Alumni: `Found you through our ${i.sender.school || 'school'} network. Small world. I'm applying for ${title} at ${i.company}.`,
  }
  const ask: Record<string, string> = {
    'Technical Recruiter': 'Any tips or tricks for getting this in front of the right person? Even a pointer would help a ton.',
    'University Recruiter': 'Any tips or tricks that help early career people stand out for this one?',
    'Hiring Manager': 'Any tips on what the team actually looks for? Happy to keep it short.',
    'Peer on the Team': "Any tips or tricks from the inside? And if it seems like a fit, I'd be grateful for a referral.",
    Alumni: 'Any tips or tricks for standing out there? Would mean a lot.',
  }
  const me = about(i)

  const lines = [
    hi,
    '',
    opener[i.roleLabel] ?? opener['Technical Recruiter'],
    '',
    [
      me,
      skills ? `The posting leans on ${skills}, which is where I've actually spent my time.` : '',
      i.sender.proof ? `Most recently, ${i.sender.proof.charAt(0).toLowerCase()}${i.sender.proof.slice(1).replace(/\.$/, '')}.` : '',
    ]
      .filter(Boolean)
      .join(' '),
    '',
    ask[i.roleLabel] ?? ask['Technical Recruiter'],
    ...(i.link ? ['', `Here's the role: ${i.link}`] : []),
    '',
    'Thanks!',
    sign,
  ]
  const subject = i.tone === 'direct' ? `${title} at ${i.company}` : `Quick question about the ${title} role`
  return { subject: clean(subject), body: lines.map((l) => (l && !l.includes('://') ? clean(l) : l)).join('\n') }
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
