/**
 * Pull the requirements out of a job description.
 *
 * Weighting matters more than recall here: a term inside "Requirements" is a
 * filter, the same term in the company blurb is decoration. Matching a resume
 * against an unweighted bag of words ranks the boilerplate above the job.
 */

/** canonical term -> surface forms. Canonical is what tags should use. */
const ALIASES = {
  // languages
  javascript: ["javascript", "js", "es6", "ecmascript", "vanilla js"],
  typescript: ["typescript", "ts"],
  python: ["python", "python3", "py"],
  java: ["java"],
  "c++": ["c++", "cpp", "c plus plus"],
  "c#": ["c#", "csharp", "c sharp", ".net", "dotnet"],
  c: ["c programming", "c language"],
  go: ["golang", "go programming"],
  rust: ["rust"],
  ruby: ["ruby"],
  php: ["php"],
  swift: ["swift"],
  kotlin: ["kotlin"],
  scala: ["scala"],
  sql: ["sql"],
  bash: ["bash", "shell scripting", "shell", "zsh"],
  r: ["r programming", "rstats"],
  matlab: ["matlab"],
  html: ["html", "html5"],
  css: ["css", "css3", "sass", "scss", "tailwind", "tailwindcss"],

  // frameworks and runtimes
  react: ["react", "react.js", "reactjs"],
  "react native": ["react native", "react-native"],
  "next.js": ["next.js", "nextjs", "next js"],
  vue: ["vue", "vue.js", "vuejs"],
  angular: ["angular", "angular.js", "angularjs"],
  svelte: ["svelte", "sveltekit"],
  "node.js": ["node.js", "nodejs", "node"],
  express: ["express", "express.js", "expressjs"],
  django: ["django"],
  flask: ["flask"],
  fastapi: ["fastapi", "fast api"],
  rails: ["rails", "ruby on rails"],
  spring: ["spring", "spring boot", "springboot"],
  ".net core": [".net core", "asp.net", "aspnet"],
  graphql: ["graphql", "apollo"],
  "rest api": ["rest", "restful", "rest api", "rest apis", "restful api", "restful apis"],
  grpc: ["grpc", "protobuf", "protocol buffers"],
  websockets: ["websocket", "websockets", "socket.io"],
  pytorch: ["pytorch", "torch"],
  tensorflow: ["tensorflow", "keras"],
  pandas: ["pandas", "numpy"],
  "scikit-learn": ["scikit-learn", "sklearn", "scikit learn"],
  jest: ["jest", "vitest"],
  pytest: ["pytest", "unittest"],
  playwright: ["playwright", "puppeteer"],
  selenium: ["selenium"],
  cypress: ["cypress"],

  // databases and storage
  postgresql: ["postgresql", "postgres", "psql"],
  mysql: ["mysql", "mariadb"],
  sqlite: ["sqlite"],
  mongodb: ["mongodb", "mongo"],
  redis: ["redis"],
  elasticsearch: ["elasticsearch", "opensearch", "elastic search"],
  dynamodb: ["dynamodb", "dynamo"],
  cassandra: ["cassandra"],
  snowflake: ["snowflake"],
  bigquery: ["bigquery", "big query"],
  kafka: ["kafka"],
  rabbitmq: ["rabbitmq", "rabbit mq"],
  s3: ["s3", "object storage"],

  // cloud and infra
  aws: ["aws", "amazon web services", "ec2", "lambda", "cloudformation"],
  gcp: ["gcp", "google cloud", "google cloud platform"],
  azure: ["azure", "microsoft azure"],
  docker: ["docker", "containers", "containerization"],
  kubernetes: ["kubernetes", "k8s", "eks", "gke"],
  terraform: ["terraform", "infrastructure as code", "iac"],
  ansible: ["ansible"],
  jenkins: ["jenkins"],
  "github actions": ["github actions", "gh actions"],
  "ci/cd": ["ci/cd", "cicd", "ci cd", "continuous integration", "continuous deployment", "continuous delivery"],
  linux: ["linux", "unix", "ubuntu"],
  git: ["git", "github", "gitlab", "version control"],
  nginx: ["nginx"],
  datadog: ["datadog", "grafana", "prometheus", "observability", "monitoring"],
  serverless: ["serverless"],
  microservices: ["microservices", "microservice", "service oriented architecture"],

  // methodologies and practice
  agile: ["agile", "scrum", "kanban", "sprint", "sprints", "standup", "standups"],
  "test driven development": ["test driven development", "tdd"],
  "unit testing": ["unit testing", "unit tests", "automated testing", "test coverage"],
  "code review": ["code review", "code reviews", "peer review"],
  "system design": ["system design", "distributed systems", "architecture design"],
  "data structures": ["data structures", "algorithms", "data structures and algorithms", "dsa"],
  "object oriented": ["object oriented", "object-oriented", "oop"],
  "machine learning": ["machine learning", "ml", "deep learning", "neural networks"],
  nlp: ["nlp", "natural language processing", "llm", "llms", "large language models"],
  "data pipelines": ["data pipeline", "data pipelines", "etl", "elt", "airflow", "dbt"],
  security: ["security", "authentication", "authorization", "oauth", "encryption"],
  accessibility: ["accessibility", "a11y", "wcag"],
  performance: ["performance", "performance tuning", "optimization", "latency", "scalability", "scale"],
  "mobile development": ["mobile development", "ios", "android"],
  "api design": ["api design", "api development", "apis"],
  debugging: ["debugging", "troubleshooting", "root cause analysis"]
};

/** Soft requirements. Separate list because they are matched, never bolded as skills. */
const SOFT = {
  communication: ["communication", "communicate", "written communication", "verbal communication"],
  collaboration: ["collaboration", "collaborate", "cross-functional", "cross functional", "teamwork", "team player"],
  ownership: ["ownership", "self-starter", "self starter", "autonomy", "independently", "initiative"],
  mentorship: ["mentorship", "mentoring", "mentor", "coaching"],
  "problem solving": ["problem solving", "problem-solving", "analytical", "critical thinking"],
  curiosity: ["curiosity", "curious", "eager to learn", "fast learner", "learn quickly"],
  "attention to detail": ["attention to detail", "detail oriented", "detail-oriented", "thorough"],
  "customer focus": ["customer focus", "customer facing", "user focused", "customer obsession"],
  documentation: ["documentation", "technical writing", "writing docs"]
};

const CATEGORY = {};
for (const [term] of Object.entries(ALIASES)) CATEGORY[term] = "hard";
for (const [term] of Object.entries(SOFT)) CATEGORY[term] = "soft";

const ALL = { ...ALIASES, ...SOFT };

/** surface form -> canonical, longest form first so "react native" beats "react". */
const SURFACES = Object.entries(ALL)
  .flatMap(([canon, forms]) => forms.map((f) => ({ form: f.toLowerCase(), canon })))
  .sort((a, b) => b.form.length - a.form.length);

export const CANONICAL_TERMS = Object.keys(ALL);

/** Surface forms for a canonical term, longest first. Used for bolding spans. */
export function surfacesFor(term) {
  const forms = ALL[String(term || "").toLowerCase()];
  return forms ? [...forms].sort((a, b) => b.length - a.length) : [String(term || "")];
}

/** Map any surface form to its canonical term. Unknown words map to themselves. */
export function canonicalize(word) {
  const w = String(word || "").toLowerCase().trim();
  if (!w) return "";
  if (ALL[w]) return w;
  const hit = SURFACES.find((s) => s.form === w);
  return hit ? hit.canon : w;
}

function escapeRx(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Word-boundary match that still works for "c++", "c#", ".net" and "ci/cd",
 * where \b is useless because the token ends in punctuation.
 */
function formRegex(form) {
  const body = escapeRx(form);
  const left = /^[a-z0-9]/.test(form) ? "(?<![a-z0-9+#.])" : "(?<![a-z0-9])";
  const right = /[a-z0-9]$/.test(form) ? "(?![a-z0-9+#])" : "(?![a-z0-9])";
  return new RegExp(`${left}${body}${right}`, "gi");
}

const RX_CACHE = new Map();
/** Cached but rewound: these are /g regexes and .test() carries lastIndex. */
function rxFor(form) {
  if (!RX_CACHE.has(form)) RX_CACHE.set(form, formRegex(form));
  const rx = RX_CACHE.get(form);
  rx.lastIndex = 0;
  return rx;
}

/**
 * "C", "R" and "Go" are real languages and also ordinary English. Only count
 * them inside a comma or slash list of languages, where the reading is not in
 * doubt. Case-sensitive on purpose. Under-counting beats a fake gap.
 */
const LIST_CONTEXT = {
  c: /(?:^|[(,/]\s*|\b(?:in|with|using|like|such as)\s+)C(?=\s*[,/).]|\s*$)/gm,
  r: /(?:^|[(,/]\s*|\b(?:in|with|using|like|such as)\s+)R(?=\s*[,/).]|\s*$)/gm,
  go: /(?:^|[(,/]\s*|\b(?:in|with|using|like|such as)\s+)Go(?=\s*[,/).]|\s*$)/gm
};

const REQUIRED_HEAD =
  /^\s*(?:what (?:we|you)(?:'| a)?re looking for|requirements?|qualifications?|basic qualifications?|minimum qualifications?|required (?:skills|qualifications|experience)|must have|you (?:have|will need)|who you are|skills? (?:and|&) (?:experience|qualifications))\b/i;
const PREFERRED_HEAD =
  /^\s*(?:preferred|nice to have|bonus|plus(?:es)?|preferred qualifications?|desired|good to have|extra credit|it'?s a plus)\b/i;
const RESPONSIBILITIES_HEAD =
  /^\s*(?:responsibilities|what you(?:'| wi)?ll do|the role|day to day|day-to-day|about the (?:role|job)|your impact)\b/i;

/** Weight multiplier per section. A "nice to have" is not a requirement. */
const SECTION_WEIGHT = {
  requirements: 3,
  responsibilities: 2,
  preferred: 1.5,
  body: 1
};

/**
 * Split a JD into (section, text) runs. Headings in postings are plain lines,
 * sometimes with a colon, rarely real markup, so line shape is all we get.
 */
export function splitSections(jobText) {
  const lines = String(jobText || "").split(/\r?\n/);
  const runs = [];
  let section = "body";
  let buf = [];
  const flush = () => {
    if (buf.length) runs.push({ section, text: buf.join("\n") });
    buf = [];
  };
  for (const line of lines) {
    const bare = line.replace(/^[\s*#\-•·]+/, "").trim();
    let next = null;
    if (bare && bare.length < 90) {
      if (REQUIRED_HEAD.test(bare)) next = "requirements";
      else if (PREFERRED_HEAD.test(bare)) next = "preferred";
      else if (RESPONSIBILITIES_HEAD.test(bare)) next = "responsibilities";
    }
    if (next) {
      flush();
      section = next;
      continue;
    }
    buf.push(line);
  }
  flush();
  return runs;
}

const TITLE_RX =
  /\b((?:senior|sr\.?|junior|jr\.?|staff|principal|lead|associate|entry[\s-]level|new[\s-]grad(?:uate)?)?\s*(?:software|backend|back[\s-]end|frontend|front[\s-]end|full[\s-]?stack|platform|infrastructure|data|machine learning|ml|mobile|ios|android|site reliability|devops|security|cloud|systems|embedded|qa|test)?\s*(?:engineer|developer|scientist|analyst|architect)(?:\s*(?:i{1,3}|[1-3]))?)\b/gi;

/** Titles the posting names, most frequent first. */
export function extractTitles(jobText) {
  const counts = new Map();
  for (const m of String(jobText || "").matchAll(TITLE_RX)) {
    const t = m[1].replace(/\s+/g, " ").trim().toLowerCase();
    if (t.length < 6) continue;
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, 6);
}

const SENIORITY = [
  ["intern", /\bintern(ship)?\b|\bco-?op\b/i],
  ["new grad", /new[\s-]?grad(uate)?|university (grad|hire|recruit)|campus hire|entry[\s-]?level|class of \d{4}|recent graduate/i],
  ["staff", /\b(staff|principal|distinguished)\s+(engineer|developer)\b/i],
  ["senior", /\b(senior|sr\.?)\s+(software|backend|frontend|full[\s-]?stack|data|platform)?\s*(engineer|developer)\b/i],
  ["junior", /\bjunior\b|\bassociate (software )?engineer\b|engineer\s*i\b(?!\s*i)/i],
  ["mid", /\bmid[\s-]?(level|career)\b|engineer\s*(ii|2)\b/i]
];

/** Level the posting is written for, or "" when it does not say. */
export function extractSeniority(jobText) {
  const t = String(jobText || "");
  for (const [level, rx] of SENIORITY) if (rx.test(t)) return level;
  return "";
}

/**
 * extractKeywords(jobText) -> { hard, soft, titles, seniority, raw }
 * Entries are { term, weight, section, count, category }. Weight is
 * repetition times the strongest section the term appeared in, so a skill
 * named once under Requirements outranks one named twice in the blurb.
 */
export function extractKeywords(jobText) {
  const text = String(jobText || "");
  const found = new Map();

  for (const { section, text: chunk } of splitSections(text)) {
    const mult = SECTION_WEIGHT[section] || 1;
    const lower = chunk.toLowerCase();
    for (const [canon, forms] of Object.entries(ALL)) {
      let hits = 0;
      for (const form of forms) {
        const m = lower.match(rxFor(form));
        if (m) hits += m.length;
      }
      if (LIST_CONTEXT[canon]) {
        LIST_CONTEXT[canon].lastIndex = 0;
        hits += (chunk.match(LIST_CONTEXT[canon]) || []).length;
      }
      if (!hits) continue;
      const prev = found.get(canon) || { term: canon, count: 0, best: 0, section: "body" };
      prev.count += hits;
      if (mult > prev.best) {
        prev.best = mult;
        prev.section = section;
      }
      found.set(canon, prev);
    }
  }

  const entries = [...found.values()].map((e) => ({
    term: e.term,
    // Repetition counts, but with diminishing returns: ten mentions of "python"
    // does not make it ten times the requirement.
    weight: Math.round((e.best * (1 + Math.min(2, Math.log2(e.count + 1)))) * 10) / 10,
    section: e.section,
    count: e.count,
    category: CATEGORY[e.term] || "hard"
  }));

  const byWeight = (a, b) => b.weight - a.weight || a.term.localeCompare(b.term);
  entries.sort(byWeight);

  return {
    hard: entries.filter((e) => e.category === "hard"),
    soft: entries.filter((e) => e.category === "soft"),
    titles: extractTitles(text),
    seniority: extractSeniority(text),
    raw: entries
  };
}

/** Every canonical term a piece of text mentions. Used to tag resume bullets. */
export function termsInText(text) {
  const lower = String(text || "").toLowerCase();
  const out = new Set();
  for (const [canon, forms] of Object.entries(ALL)) {
    if (forms.some((f) => rxFor(f).test(lower))) out.add(canon);
    else if (LIST_CONTEXT[canon]) {
      LIST_CONTEXT[canon].lastIndex = 0;
      if (LIST_CONTEXT[canon].test(String(text || ""))) out.add(canon);
    }
  }
  return [...out];
}
export { ALIASES, SOFT };
