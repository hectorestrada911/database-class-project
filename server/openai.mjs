import { env } from "./env.mjs";

/** One call to the Responses API. Returns the model's text output. */
export async function respond({ instructions, input, webSearch = false, timeoutMs = 45000 }) {
  if (!env.openaiKey) throw Object.assign(new Error("OPENAI_API_KEY is not set"), { status: 503 });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${env.openaiKey}` },
      body: JSON.stringify({
        model: env.openaiModel,
        instructions,
        input,
        // A short search reads fewer pages. The model still has to be right, it just stops sooner.
        ...(webSearch ? { tools: [{ type: "web_search", search_context_size: "low" }], reasoning: { effort: "low" } } : {})
      })
    });
    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error(data?.error?.message || `OpenAI ${res.status}`), { status: 502 });
    if (data.output_text) return data.output_text;
    return (data.output || [])
      .flatMap((o) => o.content || [])
      .filter((c) => c.type === "output_text")
      .map((c) => c.text)
      .join("");
  } finally {
    clearTimeout(timer);
  }
}

/** Models wrap JSON in prose or fences now and then. Take the outermost object. */
export function parseJSON(text) {
  const s = String(text || "");
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("model returned no JSON");
  return JSON.parse(s.slice(start, end + 1));
}
