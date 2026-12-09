// Company names arrive from job boards as tokens ("Openai", "Doordashusa").
// This is how the ones most people recognize are actually written, where
// their site lives (for the icon), and it doubles as the list the home page
// draws "companies you know" from.
const KNOWN: [key: string, name: string, domain: string][] = [
  ['openai', 'OpenAI', 'openai.com'],
  ['anthropic', 'Anthropic', 'anthropic.com'],
  ['stripe', 'Stripe', 'stripe.com'],
  ['airbnb', 'Airbnb', 'airbnb.com'],
  ['databricks', 'Databricks', 'databricks.com'],
  ['figma', 'Figma', 'figma.com'],
  ['notion', 'Notion', 'notion.so'],
  ['discord', 'Discord', 'discord.com'],
  ['reddit', 'Reddit', 'reddit.com'],
  ['pinterest', 'Pinterest', 'pinterest.com'],
  ['spotify', 'Spotify', 'spotify.com'],
  ['doordash', 'DoorDash', 'doordash.com'],
  ['coinbase', 'Coinbase', 'coinbase.com'],
  ['robinhood', 'Robinhood', 'robinhood.com'],
  ['roblox', 'Roblox', 'roblox.com'],
  ['waymo', 'Waymo', 'waymo.com'],
  ['palantir', 'Palantir', 'palantir.com'],
  ['snowflake', 'Snowflake', 'snowflake.com'],
  ['mongodb', 'MongoDB', 'mongodb.com'],
  ['cloudflare', 'Cloudflare', 'cloudflare.com'],
  ['twitch', 'Twitch', 'twitch.tv'],
  ['vercel', 'Vercel', 'vercel.com'],
  ['supabase', 'Supabase', 'supabase.com'],
  ['gitlab', 'GitLab', 'gitlab.com'],
  ['okta', 'Okta', 'okta.com'],
  ['twilio', 'Twilio', 'twilio.com'],
  ['ramp', 'Ramp', 'ramp.com'],
  ['brex', 'Brex', 'brex.com'],
  ['plaid', 'Plaid', 'plaid.com'],
  ['perplexity', 'Perplexity', 'perplexity.ai'],
  ['xai', 'xAI', 'x.ai'],
  ['cursor', 'Cursor', 'cursor.com'],
  ['replit', 'Replit', 'replit.com'],
  ['rivian', 'Rivian', 'rivian.com'],
  ['zoox', 'Zoox', 'zoox.com'],
  ['samsara', 'Samsara', 'samsara.com'],
  ['rubrik', 'Rubrik', 'rubrik.com'],
  ['zscaler', 'Zscaler', 'zscaler.com'],
  ['thenewyorktimes', 'The New York Times', 'nytimes.com'],
  ['tripadvisor', 'Tripadvisor', 'tripadvisor.com'],
  ['webflow', 'Webflow', 'webflow.com'],
  ['intercom', 'Intercom', 'intercom.com'],
  ['elastic', 'Elastic', 'elastic.co'],
  ['confluent', 'Confluent', 'confluent.io'],
  ['midjourney', 'Midjourney', 'midjourney.com'],
  ['elevenlabs', 'ElevenLabs', 'elevenlabs.io'],
  ['affirm', 'Affirm', 'affirm.com'],
  ['chime', 'Chime', 'chime.com'],
  ['gusto', 'Gusto', 'gusto.com'],
  ['flexport', 'Flexport', 'flexport.com'],
  ['airtable', 'Airtable', 'airtable.com'],
  ['sentry', 'Sentry', 'sentry.io'],
  ['posthog', 'PostHog', 'posthog.com'],
  ['planetscale', 'PlanetScale', 'planetscale.com'],
  ['zapier', 'Zapier', 'zapier.com'],
  ['whoop', 'WHOOP', 'whoop.com'],
  ['sonyinteractive', 'PlayStation', 'playstation.com'],
  ['matchgroup', 'Match Group', 'mtch.com'],
  ['stubhub', 'StubHub', 'stubhub.com'],
  ['coreweave', 'CoreWeave', 'coreweave.com'],
  ['cerebras', 'Cerebras', 'cerebras.ai'],
  ['cohere', 'Cohere', 'cohere.com'],
  ['harvey', 'Harvey', 'harvey.ai'],
  ['mercury', 'Mercury', 'mercury.com'],
  ['handshake', 'Handshake', 'joinhandshake.com'],
  ['1password', '1Password', '1password.com'],
  ['clickup', 'ClickUp', 'clickup.com'],
  ['purestorage', 'Pure Storage', 'purestorage.com'],
  ['pagerduty', 'PagerDuty', 'pagerduty.com'],
  ['newrelic', 'New Relic', 'newrelic.com'],
  ['tubi', 'Tubi', 'tubitv.com'],
  ['kayak', 'KAYAK', 'kayak.com'],
  ['quora', 'Quora', 'quora.com'],
  ['zynga', 'Zynga', 'zynga.com'],
  ['nuro', 'Nuro', 'nuro.ai'],
  ['skydio', 'Skydio', 'skydio.com'],
  ['shieldai', 'Shield AI', 'shield.ai'],
  ['axon', 'Axon', 'axon.com'],
  ['rocketlab', 'Rocket Lab', 'rocketlabusa.com'],
  ['planetlabs', 'Planet', 'planet.com'],
  ['verkada', 'Verkada', 'verkada.com'],
  ['tailscale', 'Tailscale', 'tailscale.com'],
  ['esri', 'Esri', 'esri.com'],
  ['lyrahealth', 'Lyra Health', 'lyrahealth.com'],
  ['colorhealth', 'Color Health', 'color.com'],
  ['abridge', 'Abridge', 'abridge.com'],
  ['tebra', 'Tebra', 'tebra.com'],
  ['commure', 'Commure', 'commure.com'],
  ['garnerhealth', 'Garner Health', 'getgarner.com'],
  ['penumbra', 'Penumbra', 'penumbrainc.com'],
  ['thetradedesk', 'The Trade Desk', 'thetradedesk.com'],
  ['mixpanel', 'Mixpanel', 'mixpanel.com'],
  ['benchling', 'Benchling', 'benchling.com'],
  ['veeva', 'Veeva', 'veeva.com'],
  ['canonical', 'Canonical', 'canonical.com'],
  ['uniswap', 'Uniswap', 'uniswap.org'],
  ['vanta', 'Vanta', 'vanta.com'],
  ['temporal', 'Temporal', 'temporal.io'],
  ['watershed', 'Watershed', 'watershed.com'],
  ['thumbtack', 'Thumbtack', 'thumbtack.com'],
]

const squash = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
// What a board may tack on after the company's name and still be that company.
const TAIL = /^(inc|usa|us|llc|corp|corporation|hq|global|vwtech|labs|operations|operationsllc|entertainment|entertainmentglobal|careers|technologies|technology|group|holdings|systems|software|health)*$/

function entry(name: string) {
  const s = squash(name)
  // "axontalentcommunity" style boards are a mailing list, not the company's jobs.
  if (/talentcommunity|universityrecruiting|earlycareer/.test(s)) return undefined
  return KNOWN.find(([key, shown]) => s === key || s === squash(shown) || (s.startsWith(key) && TAIL.test(s.slice(key.length))))
}

/** Keys the database matches company names against (see field_board). */
export const KNOWN_KEYS = KNOWN.map(([key]) => key)

/** The well-known company this board name belongs to, or null. */
export const known = (name: string): string | null => entry(name)?.[1] ?? null

/** Icons we ship, so the first screen does not wait on another site. */
const MARKED = new Set([
  'openai', 'stripe', 'anthropic', 'figma', 'notion', 'databricks', 'snowflake', 'cloudflare', 'plaid', 'cohere',
  'airbnb', 'ramp', 'discord', 'spotify', 'pinterest', 'lyrahealth', 'colorhealth', 'abridge', 'whoop', 'benchling',
  'veeva', 'brex', 'coinbase', 'robinhood', 'reddit',
])

<<<<<<< HEAD
/**
 * That company's icon. For a company we do not list, its site is guessed from
 * its name; a wrong guess comes back as a tiny placeholder, and the tile shows
 * the initial instead. Null when the name is not something to guess from.
 */
=======
// The site is not the company name with .com. Everything else tries that.
const SITES: Record<string, string> = {
  oclc: 'oclc.org',
  viavi: 'viavisolutions.com',
  innovativedefense: 'idtus.com',
  innovativedefensetechnologies: 'idtus.com',
}

const favicon = (domain: string) => `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`

/** A domain-shaped slug. "T-Mobile" and "Innovative Defense Technologies" both reduce. */
function siteSlug(name: string) {
  const trimmed = brand(name).replace(/\b(incorporated|technologies|technology|solutions|international|company|holdings|systems|labs|health|group)\b/gi, ' ')
  const slug = squash(trimmed)
  return slug.length >= 2 ? slug : squash(brand(name))
}

/** That company's icon. A shipped file when we have one, otherwise its favicon, ready on the first paint. */
>>>>>>> 4aeb91a (Show a company mark on every role, and remember who was already written.)
export function logo(name: string): string | null {
  const hit = entry(name)
  if (hit) {
    const [key, , domain] = hit
    if (MARKED.has(key)) return `/marks/${key}.png`
<<<<<<< HEAD
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=128`
  }
  const guess = squash(brand(name))
  if (guess.length < 3 || guess.length > 30 || /^[0-9a-f]{8}[0-9a-f]{12,}$/.test(guess) || /talentcommunity|universityrecruiting|earlycareer/.test(guess)) return null
  return `https://www.google.com/s2/favicons?domain=${guess}.com&sz=128`
=======
    return favicon(domain)
  }
  const slug = siteSlug(name)
  if (!slug || slug.length > 48) return null
  return favicon(SITES[slug] ?? `${slug}.com`)
>>>>>>> 4aeb91a (Show a company mark on every role, and remember who was already written.)
}

/** Boards that repost other companies' jobs. There is nobody there to message about the role. */
export const reposts = (name: string) => /^jobgether\b/i.test(name.trim())

/** A company name fit to print: the real spelling when we know it, otherwise the board name tidied. */
export function brand(name: string): string {
  return (
    known(name) ??
    name
      .replace(/\s+-\s+.*$/, '')
      .replace(/,?\s+(USA|US|Inc\.?|LLC|Corporation|Corp\.?)$/i, '')
      .replace(/,$/, '')
      .trim()
  )
}
