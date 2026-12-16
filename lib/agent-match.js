// A job description, held up against everything on this site: for each thing it asks for, what
// here backs it, strongest first, and, as plainly, what there's nothing about. Words are matched
// to words; there's no model in it and no opinion. It would be easy to make this flatter him.
// Don't: the gaps are what make the rest worth believing. Pure, so it's tested
// (tests/unit/agent.test.js); lib/agent-mcp.js offers it as the match_role tool.
import { around, toDocuments } from './agent-content.js';

/**
 * What job descriptions ask for, and the ways they say it. `Name: pattern`; the ones he has and
 * the ones he hasn't, because a gap can only be named if it's in here. Patterns are matched
 * without case unless they start with (=): short names (Go, R, C) are words in English too.
 */
const TERMS = {
  Python: 'python', Go: '(=)\\b[Gg]olang\\b|(?:[,/(]\\s*|\\b(?:and|or|in|with|using|know|write)\\s+)Go\\b(?!\\s+(?:to|beyond|above|the|far))|\\bGo\\b(?=\\s*[,/);.]|\\s+(?:and|or|services?|backend|developer|engineer|microservices)\\b)',
  TypeScript: 'typescript', JavaScript: 'javascript|node\\.?js', Java: 'java(?!script)', 'C# / .NET': 'c#|\\.net\\b|asp\\.net', Rust: '(=)\\bRust\\b', SQL: '\\bsql\\b|relational database', 'C++': 'c\\+\\+', C: '(=)(?:[,/]\\s*|\\bin\\s+)C(?=\\s*[,/.)]|\\s+(?:and|or)\\b)',
  Ruby: '\\bruby\\b|\\brails\\b', PHP: '\\bphp\\b|laravel', Swift: '(=)\\bSwift(?:UI)?\\b', Kotlin: 'kotlin', Scala: '\\bscala\\b', R: '(=)\\bR\\b(?=\\s*[,/)]|\\s+(?:programming|language|or|and)\\b)', Elixir: 'elixir', MATLAB: 'matlab',
  React: '\\breact\\b(?!\\s+native)', 'React Native': 'react native', 'Next.js': 'next\\.?js', Vue: '\\bvue', Angular: 'angular', Svelte: 'svelte', 'CSS and front end': '\\bcss\\b|\\bhtml\\b|front[ -]?end|tailwind|user interface', 'three.js / WebGL': 'three\\.?js|webgl|\\b3d\\b', Accessibility: 'accessib|wcag|a11y',
  FastAPI: 'fastapi', Django: 'django', Flask: '\\bflask\\b', 'Spring Boot': 'spring\\s?boot|\\bspring\\b(?= framework)', GraphQL: 'graphql', gRPC: '\\bgrpc\\b|protobuf|protocol buffers', 'APIs': '\\bapis?\\b|\\brest(?:ful)?\\b(?= api|ful)', Microservices: 'micro-?services?',
  PostgreSQL: 'postgres', 'SQL Server': 'sql server|t-?sql|\\bmssql\\b', MySQL: 'mysql', MongoDB: 'mongo', Redis: 'redis', DynamoDB: 'dynamo\\s?db', Snowflake: 'snowflake', BigQuery: 'bigquery', Databricks: 'databricks', Spark: '\\bspark\\b|pyspark', Kafka: 'kafka', Airflow: 'airflow', dbt: '(=)\\bdbt\\b', 'Azure Data Factory': 'data factory|\\badf\\b', 'Data pipelines': 'data pipeline|\\betl\\b|\\belt\\b|data engineering|data ingestion', 'Power BI / Tableau': 'power\\s?bi|tableau|looker', Elasticsearch: 'elastic\\s?search|opensearch',
  AWS: '\\baws\\b|amazon web services|\\blambda\\b', Azure: '\\bazure\\b(?! data factory| devops)', 'Google Cloud': '\\bgcp\\b|google cloud', 'Cloudflare Workers': 'cloudflare|edge computing', Kubernetes: 'kubernetes|\\bk8s\\b|\\baks\\b|\\beks\\b', Docker: 'docker|container', Terraform: 'terraform|infrastructure[ -]as[ -]code|\\biac\\b', Ansible: 'ansible', 'CI/CD': 'ci\\s*/\\s*cd|continuous (?:integration|delivery|deployment)|github actions|azure devops|jenkins|gitlab ci|release pipeline', 'Linux': '\\blinux\\b|\\bunix\\b', Observability: 'observability|monitoring|grafana|prometheus|datadog|opentelemetry|splunk',
  'AI agents': '\\bagents?\\b(?! for)|agentic|multi-agent|langchain|langgraph|autogen|crewai', LLMs: '\\bllms?\\b|large language model|generative ai|gen\\s?ai|\\bgpt\\b|openai|anthropic|claude|gemini|prompt engineering', RAG: '\\brag\\b|retrieval[ -]augmented|vector (?:database|store|search)|embeddings?', MCP: '\\bmcp\\b|model context protocol', 'LLM evaluation': 'evals?\\b|(?:llm|model) evaluation|evaluat\\w+ (?:llm|model)', 'Machine learning': 'machine learning|\\bml\\b|deep learning|neural net|\\bmlops\\b', PyTorch: 'pytorch', TensorFlow: 'tensorflow|keras', 'scikit-learn': 'scikit|sklearn', 'LightGBM / XGBoost': 'lightgbm|xgboost|gradient boost', 'Computer vision': 'computer vision|opencv|\\bocr\\b|object detection', NLP: '\\bnlp\\b|natural language processing', 'Federated learning': 'federated', 'Fine-tuning': 'fine[ -]?tun', CUDA: '\\bcuda\\b|gpu programming',
  Testing: '\\btest(?:s|ing|ed)?\\b|\\bqa\\b|\\btdd\\b|quality assurance', Playwright: 'playwright|cypress|selenium|end[ -]to[ -]end test', Security: 'security|\\biam\\b|identity|threat|vulnerab|\\bsiem\\b|crowdstrike|falcon|devsecops|semgrep|\\bsast\\b|\\bsso\\b|single sign', 'Distributed systems': 'distributed system|consensus|\\braft\\b|replicat|fault[ -]toleran|high availability', 'Concurrency and performance': 'concurren|low[ -]latency|performance|scalab|throughput|high[ -]traffic', 'Real-time systems': 'real[ -]?time|websocket|streaming',
  'Finance': 'financ|invest|trading|capital markets|banking|fintech|asset management|pension', 'Healthcare': 'healthcare|clinical|\\bhipaa\\b|medical', 'Mobile apps': '\\bios\\b|\\bandroid\\b|mobile app', 'macOS apps': 'macos|mac app|desktop app', 'Hardware and embedded': 'embedded|firmware|raspberry pi|microcontroller|\\biot\\b|electronics', Blockchain: 'blockchain|solidity|web3|smart contract', Salesforce: 'salesforce', SAP: '(=)\\bSAP\\b', 'Game engines': 'unity\\b|unreal',
  Research: '\\bresearch(?:er|ers)?\\b|publications?|papers?\\b', 'Working with other teams': 'stakeholder|cross[ -]functional|business (?:partners|teams|users)|collaborat|product managers?|non-technical|sit with the', 'Mentoring and leading': 'mentor|leadership|led (?:a )?team|lead(?:ing)? (?:a |the |other )?(?:team|engineers|developers|people)|coach|teaching', 'Writing': 'technical writing|written communication|documentation|\\bblog', 'Open source': 'open[ -]source',
};
const READY = Object.entries(TERMS).map(([name, p]) => [name, p.startsWith('(=)') ? new RegExp(p.slice(3)) : new RegExp(/^[a-z]/.test(p) ? `\\b(?:${p})` : p, 'i')]);
// what sort of thing it is, and how much it says: work he was paid for, then what he built, then a certificate
const WEIGHT = { work: 6, research: 5, teaching: 4, project: 4, skill: 4.5, award: 3, highlight: 0, education: 2, certificate: 1.5, writing: 1, profile: 0, character: 1 };


/** The terms from the list above that are in a text. */
export const termsIn = (text) => READY.filter(([, re]) => re.test(text)).map(([name]) => name);

let kept = null; // the site's side of it, worked out once
function shelf(m) {
  if (kept?.for !== m) {
    const by = new Map(READY.map(([name]) => [name, []]));
    for (const d of toDocuments(m)) {
      if (!WEIGHT[d.kind]) continue;
      const text = `${d.title}. ${d.text}`;
      for (const [name, re] of READY) {
        const hit = re.exec(text);
        if (hit) by.get(name).push({ d, word: hit[0].replace(/^[\s,/(]+/, ''), weight: WEIGHT[d.kind] + (re.test(d.title) ? 0.8 : 0) });
      }
    }
    for (const list of by.values()) list.sort((a, b) => b.weight - a.weight);
    kept = { for: m, by };
  }
  return kept.by;
}

const months = (a, b) => (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() + 1;

/** `today` is only for how long the job he has now has lasted. */
export function matchRole(m, description, today = new Date()) {
  const by = shelf(m);
  const text = String(description).slice(0, 12000);
  // the things it asks for: its lines, or its sentences if it's all one piece
  const lines = text
    .split(/\n+|(?<=[.;])\s+(?=[A-Z])/)
    .map((s) => s.replace(/^(?:[\s\-–—•*·]+|\d{1,2}[.)]\s+)+/, '').trim())
    .filter((s) => s.length > 2);
  const asked = [];
  const named = new Set();
  for (const line of lines) {
    const terms = termsIn(line);
    if (!terms.length) continue;
    terms.forEach((t) => named.add(t));
    if (asked.length >= 30) continue;
    // the strongest few things behind this line, without saying the same thing twice
    const seen = new Set();
    const behind = terms
      .flatMap((t) => by.get(t).map((e) => ({ ...e, t })))
      .sort((a, b) => b.weight - a.weight)
      .filter((e) => !seen.has(e.d.title) && seen.add(e.d.title))
      .slice(0, 4)
      .map((e) => ({ for: e.t, kind: e.d.kind, where: e.d.title, says: around(e.d.text, [e.word]), url: e.d.url }));
    asked.push({ asksFor: line.length > 260 ? `${line.slice(0, 257)}…` : line, evidence: behind, nothingFoundFor: terms.filter((t) => !by.get(t).length) });
  }
  const sorted = { atWork: [], inProjectsOrResearch: [], onlyInCertificatesOrWriting: [], nothingFound: [] };
  for (const t of named) {
    const best = by.get(t).find((e) => e.d.kind !== 'skill') || by.get(t)[0];
    if (!best) sorted.nothingFound.push(t);
    else if (best.d.kind === 'work') sorted.atWork.push(t);
    else if (['project', 'research', 'teaching', 'skill', 'award'].includes(best.d.kind)) sorted.inProjectsOrResearch.push(t);
    else sorted.onlyInCertificatesOrWriting.push(t);
  }
  const years = [...text.matchAll(/(\d{1,2})\s*(?:\+|(?:-|–|to)\s*\d{1,2})?\s*\+?\s*years?/gi)].map((x) => +x[1]).filter((n) => n < 31);
  const history = m.experience.map((e) => ({ role: e.role, org: e.org, from: e.from, to: e.to || 'now', months: months(new Date(`${e.from}-01T00:00:00Z`), e.to ? new Date(`${e.to}-01T00:00:00Z`) : today) }));
  return {
    how: 'Each line of the description is matched, word for word, against what is on tgoyal.me. It finds evidence; it does not score, and it cannot weigh how much of something a job needs. Lines it found nothing to match in are left out.',
    inShort: sorted,
    asked,
    ...(years.length ? { yearsAskedFor: Math.max(...years), hisHistory: history } : { hisHistory: history }),
    education: m.profile.education.map((e) => `${e.degree}, ${e.school}`),
    worthAsking: [
      ...(sorted.nothingFound.length ? [`Has he worked with ${sorted.nothingFound.slice(0, 6).join(', ')}? There is nothing about it here, which is not the same as no.`] : []),
      ...m.profile.limits.slice(0, 1),
    ],
  };
}

