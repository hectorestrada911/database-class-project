// Rewrites resume lines toward one posting. The browser has already put the
// lines in order; this only rewords them, and the browser throws away any
// line that names a tool or number the original did not (src/lib/tailor.ts).
import { parseJSON, respond } from "./openai.mjs";

const INSTRUCTIONS = `You edit resume bullet points so they speak to one job posting.
You are given the posting, what it asks for, and the candidate's bullets with ids.
Rules:
- Every fact must already be in that bullet. Never add a tool, language, number, employer, result or responsibility the bullet does not state.
- You may reorder a bullet's words, tighten it, lead with the part the posting cares about, and use the posting's wording for something the bullet already says.
- Keep every number and proper noun from the original bullet.
- Start with a strong past-tense verb. One sentence. No first person. No buzzwords.
- Stay within the original length, give or take a few words.
- Never use em dashes or en dashes. Use commas or periods.
- Leave a bullet out of your answer if it is already good for this posting.
- summary: two short sentences, under 300 characters, describing the candidate for this role using only facts found in the bullets and skills. No adjectives about character. null if you cannot do it honestly.
Reply with JSON only: {"summary": string or null, "bullets": [{"id": string, "text": string}]}`;

export async function tailor(input) {
  const bullets = (input.bullets || []).slice(0, 60).map((b) => ({ id: String(b.id), where: String(b.where || "").slice(0, 120), text: String(b.text || "").slice(0, 500) }));
  if (!bullets.length) throw Object.assign(new Error("no resume lines to rewrite"), { status: 400 });
  const payload = {
    job: {
      title: String(input.jobTitle || ""),
      company: String(input.company || ""),
      asks_for: (input.asks || []).slice(0, 14),
      description_excerpt: String(input.description || "").slice(0, 3500)
    },
    candidate: { skills: (input.skills || []).slice(0, 60), bullets }
  };
  const out = parseJSON(await respond({ instructions: INSTRUCTIONS, input: JSON.stringify(payload), timeoutMs: 80000 }));
  const ids = new Set(bullets.map((b) => b.id));
  return {
    summary: typeof out.summary === "string" ? out.summary : null,
    bullets: (Array.isArray(out.bullets) ? out.bullets : []).filter((b) => b && ids.has(String(b.id)) && typeof b.text === "string").map((b) => ({ id: String(b.id), text: b.text }))
  };
}
