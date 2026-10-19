// Tailored first message. The template in src/lib/messages.ts is the fallback
// and also the draft the model improves on, so output stays on format.
import { parseJSON, respond } from "./openai.mjs";

const INSTRUCTIONS = `You write short first-contact messages from a job seeker to one person at a company.
Rules:
- Sound like a sharp, humble person, not a cover letter. No buzzwords, no flattery, no "I hope this finds you well".
- Use only facts given in the input. Never invent experience, numbers, names, or mutual connections.
- Match the recipient: a recruiter wants fit for the role, a hiring manager wants proof of skill, a peer wants a low-effort ask, an alum wants a shared-school hook.
- Mention at most two shared skills, and only from the list provided.
- End with one small, specific ask.
- Never use em dashes or en dashes. Use commas or periods.
- linkedin: one paragraph, 300 characters or fewer including spaces, no subject.
- email: subject under 60 characters, body under 130 words with a greeting and the sender's name as the sign-off.
Reply with JSON only: {"subject": string or null, "body": string}`;

const clean = (s) => String(s || "").replace(/\s*[—–]\s*/g, ", ").replace(/ {2,}/g, " ").trim();

export async function write(input) {
  const channel = input.channel === "email" ? "email" : "linkedin";
  const payload = {
    channel,
    recipient: { role: input.roleLabel, name: input.contactName || null },
    job: { title: input.jobTitle, company: input.company, level: input.level, description_excerpt: String(input.description || "").slice(0, 2500) },
    shared_skills: (input.matched || []).slice(0, 6),
    sender: input.sender,
    tone: input.tone,
    template_draft: input.draft
  };

  let out;
  for (let attempt = 0; attempt < 2; attempt++) {
    out = parseJSON(await respond({ instructions: INSTRUCTIONS, input: JSON.stringify(payload), timeoutMs: 45000 }));
    out.body = clean(out.body);
    out.subject = channel === "email" ? clean(out.subject) || null : null;
    if (channel === "email" || out.body.length <= 300) break;
    payload.too_long = `Your last draft was ${out.body.length} characters. Rewrite it under 300.`;
  }
  if (channel === "linkedin" && out.body.length > 300) out.body = `${out.body.slice(0, 299).replace(/\s+\S*$/, "")}…`;
  return out;
}
