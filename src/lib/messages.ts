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
  /** A public resume link. Appended under the job link when set. */
  resume?: string
  /** The question the note ends on. The default asks for a referral. */
  ask?: string
  /** A saved message. Tokens: {hey} {company} {title} {me} {link}. */
  template?: string
}

export interface Draft { subject: string | null; body: string; /** The LinkedIn message that stays in the chat after they accept. */ followUp?: string }

const LINKEDIN_LIMIT = 300

/** Easy to answer, specific, and it lets them help without taking the decision on. */
const REFERRAL = 'Would you look at my resume and refer me if it seems like a fit?'

const first = (name: string) => name.trim().split(/\s+/)[0] || ''
const clean = (s: string) => s.replace(/\s*[—–]\s*/g, ', ').replace(/\s+([,.])/g, '$1').replace(/ {2,}/g, ' ').trim()

function skillPhrase(skills: string[]): string {
  const pretty = skills.slice(0, 2).map(skillLabel)
  if (!pretty.length) return ''
  return pretty.length === 1 ? pretty[0] : `${pretty[0]} and ${pretty[1]}`
}

function shortTitle(title: string): string {
  return (
    title
      .replace(/\s*[(\[].*?[)\]]\s*/g, ' ')
      .replace(/\s*[-|,].*$/, '')
      // "Senior Network Engineer I" is a level, not part of the name.
      .replace(/\s+(?:level\s+)?(?:[1-4]|i{1,3}|iv)$/i, '')
      .replace(/\s+/g, ' ')
      .trim() || title
  )
}

/** Who they are, in one sentence. School first. A grad year only if they gave one. */
function schoolLine(i: MessageInput): string {
  if (!i.sender.school) return ''
  const year = i.sender.gradYear ? `, class of '${String(i.sender.gradYear).slice(-2)}` : ''
  return `I'm at ${i.sender.school}${year}.`
}

/**
 * School, then tools only when they are actually on the resume.
 * Never "I work in Datadog": a tool is not a field, and a skill on the posting is not a skill of the person.
 */
function about(i: MessageInput): string {
  const skills = skillPhrase(i.matched)
  const used = skills ? `I've used ${skills}.` : ''
  return [schoolLine(i), used].filter(Boolean).join(' ')
}

/** Fill a saved message. {me} vanishes when we know nothing about the sender. */
function fill(template: string, i: MessageInput): string {
  const hey = i.contactName ? `Hey ${first(i.contactName)}!` : 'Hey!'
  const me = about(i)
  return clean(
    template
      .replaceAll('{hey}', hey)
      .replaceAll('{company}', i.company)
      .replaceAll('{title}', shortTitle(i.jobTitle))
      .replaceAll('{me}', me ? `${me} ` : '')
      .replaceAll('{link}', i.link || '')
      .replaceAll('{resume}', i.resume || ''),
  )
}

function linkedin(i: MessageInput): string {
  const hey = i.contactName ? `Hey ${first(i.contactName)}!` : 'Hey!'
  const title = shortTitle(i.jobTitle)
  const me = about(i)
  const proof = i.sender.proof ? ` ${i.sender.proof.replace(/\.$/, '')}.` : ''

  const open: Record<string, string> = {
    'Technical Recruiter': `${hey} I applied for the ${title} role at ${i.company}.`,
    'University Recruiter': `${hey} I'm applying for the ${title} role at ${i.company}.`,
    'Hiring Manager': `${hey} I applied for the ${title} role on your team.`,
    'Peer on the Team': `${hey} I applied for the ${title} role at ${i.company}.`,
    Alumni: i.sender.school
      ? `${hey} Also ${i.sender.school}. I applied for the ${title} role at ${i.company}.`
      : `${hey} I applied for the ${title} role at ${i.company}.`,
  }

  // The job link and the resume ride along, so copying the message is the whole send.
  const tail = closing(i)
  const limit = LINKEDIN_LIMIT - tail.length
  if (limit < 24) return tail.trim().slice(0, LINKEDIN_LIMIT)

  if (i.template) {
    let text = withTail(fill(i.template, i), i)
    if (text.length > LINKEDIN_LIMIT) text = withTail(fill(i.template.replaceAll('{me}', ''), i), i)
    if (text.length > LINKEDIN_LIMIT) text = `${text.slice(0, LINKEDIN_LIMIT - 1).replace(/\s+\S*$/, '')}…`
    return text
  }

  const question = i.ask || REFERRAL
  const who = schoolLine(i)
  let text = clean(`${open[i.roleLabel] ?? open['Technical Recruiter']} ${me}${proof} ${question}`)
  if (text.length > limit && proof) text = clean(text.replace(proof, ' '))
  if (text.length > limit && me && who) text = clean(text.replace(me, `${who} `))
  if (text.length > limit) text = clean(`${hey} I applied for the ${title} role at ${i.company}. ${who} ${question}`)
  if (text.length > limit) text = `${text.slice(0, limit - 1).replace(/\s+\S*$/, '')}…`
  return text + tail
}

function closing(i: MessageInput): string {
  const lines = [i.link, i.resume ? `Resume: ${i.resume}` : ''].filter(Boolean)
  return lines.length ? `\n${lines.join('\n')}` : ''
}

/** Add the job link and resume only where the note does not already contain them. */
function withTail(text: string, i: MessageInput): string {
  const lines = [i.link && !text.includes(i.link) ? i.link : '', i.resume && !text.includes(i.resume) ? `Resume: ${i.resume}` : ''].filter(Boolean)
  return lines.length ? `${text}\n${lines.join('\n')}` : text
}

/** Turn a message someone edited back into a template, so it works on the next job. */
export function captureTemplate(body: string, i: MessageInput): string {
  const hey = i.contactName ? `Hey ${first(i.contactName)}!` : 'Hey!'
  const title = shortTitle(i.jobTitle)
  const me = about(i)
  let t = body.trim()
  if (i.resume) t = t.split(i.resume).join('{resume}')
  if (i.link) t = t.split(i.link).join('{link}')
  if (me) t = t.split(me).join('{me}')
  if (t.startsWith(hey)) t = `{hey}${t.slice(hey.length)}`
  if (title) t = t.split(title).join('{title}')
  if (i.company) t = t.split(i.company).join('{company}')
  return t.trim()
}

function email(i: MessageInput): Draft {
  if (i.template) {
    const title = shortTitle(i.jobTitle)
    const subject = i.tone === 'direct' ? `${title} at ${i.company}` : `Quick question about the ${title} role`
    return { subject: clean(subject), body: withTail(fill(i.template, i), i) }
  }
  const title = shortTitle(i.jobTitle)
  const hi = i.contactName ? `Hey ${first(i.contactName)}!` : 'Hey!'
  const sign = i.sender.name || 'Your name'

  const opener: Record<string, string> = {
    'Technical Recruiter': `I applied for the ${title} role at ${i.company}.`,
    'University Recruiter': `I'm applying for the ${title} role at ${i.company}.`,
    'Hiring Manager': `I applied for the ${title} role on your team.`,
    'Peer on the Team': `I applied for the ${title} role at ${i.company}.`,
    Alumni: i.sender.school
      ? `Also ${i.sender.school}. I applied for the ${title} role at ${i.company}.`
      : `I applied for the ${title} role at ${i.company}.`,
  }
  const question = i.ask || REFERRAL
  const me = about(i)
  const proof = i.sender.proof ? `Most recently, ${i.sender.proof.charAt(0).toLowerCase()}${i.sender.proof.slice(1).replace(/\.$/, '')}.` : ''

  const lines = [
    hi,
    '',
    opener[i.roleLabel] ?? opener['Technical Recruiter'],
    '',
    [me, proof].filter(Boolean).join(' '),
    '',
    question,
    ...(i.link ? ['', `Here's the role: ${i.link}`] : []),
    ...(i.resume ? ['', `Resume: ${i.resume}`] : []),
    '',
    'Thanks!',
    sign,
  ]
  const subject = i.tone === 'direct' ? `${title} at ${i.company}` : `Quick question about the ${title} role`
  return { subject: clean(subject), body: lines.map((l) => (l && !l.includes('://') ? clean(l) : l)).join('\n') }
}

/**
 * The message they can still open after accepting. A connection note does not
 * stay in the chat, so the role and the resume live here.
 */
function keepMessage(i: MessageInput): string {
  const hey = i.contactName ? `Hey ${first(i.contactName)}!` : 'Hey!'
  const title = shortTitle(i.jobTitle)
  const question = i.ask || REFERRAL
  const who = schoolLine(i)
  const core = i.template
    ? clean(fill(i.template, { ...i, link: '', resume: '' }))
    : clean(`${hey} I already applied for the ${title} role at ${i.company}. ${who} ${question}`)
  const lines = [core]
  if (i.link) lines.push(`The role: ${i.link}`)
  if (i.resume) lines.push(`My resume: ${i.resume}`)
  return lines.join('\n\n')
}

export function draftMessage(i: MessageInput): Draft {
  if (i.channel !== 'linkedin') return email(i)
  // The connect box is short, and the note usually disappears once they accept.
  return { subject: null, body: linkedin({ ...i, link: '', resume: '' }), followUp: keepMessage(i) }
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
