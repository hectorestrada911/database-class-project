// Company marks, fetched on the server so the browser only talks to this site.
// A third-party favicon host is what leaves the tile blank.

const OK = /^[a-z0-9.-]{3,80}$/;

async function pull(url) {
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0", accept: "image/*" }, redirect: "follow" });
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 80) return null;
  return { buf, type: res.headers.get("content-type") || "image/png" };
}

export async function loadIcon(domain) {
  const d = String(domain || "").trim().toLowerCase();
  if (!OK.test(d) || !d.includes(".") || d.startsWith(".") || d.endsWith(".")) return null;
  const google = await pull(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(d)}&sz=128`);
  if (google) return google;
  return pull(`https://icons.duckduckgo.com/ip3/${d}.ico`);
}
