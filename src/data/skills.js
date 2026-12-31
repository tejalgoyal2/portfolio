// The working set, in four groups: only things that have done real work, and what that was. If it was
// paid work it says "at work" (the MCP server counts that for more: toDocuments in lib/agent-content.js).
// Each skill's icon lives in src/data/skillIcons.js.
const GROUPS = [
  {
    id: "ai", label: "AI & machine learning",
    skills: {
      "Multi-agent systems": "a test platform at work that mends itself: one agent repairs, another reviews",
      "MCP servers": "giving AI agents secure access to a database. This site has one too",
      "LLM evaluation": "testing models on 300 real cases before choosing one",
      RAG: "matching vendors to the parent companies behind them",
      PyTorch: "federated learning research, with up to a million simulated devices",
      LightGBM: "pit stop calls in pitwall, and a model on trial in bide",
    },
  },
  {
    id: "languages", label: "Languages",
    skills: {
      Python: "AI services, data pipelines and most of my research",
      Go: "chainlog, and bide’s backend on AWS",
      TypeScript: "pitwall, dime, type, and the test platform at work",
      SQL: "moving 21,001 financial records in one transaction, correct to the cent",
      "C# / .NET": "a trading platform that books about 31,000 trades",
      Java: "clearance, which checks open-source licences",
      Rust: "void, my Mac storage app, and claubi",
      Swift: "nib and ontop, two small apps for my Mac’s menu bar",
    },
  },
  {
    id: "apps", label: "Apps & data",
    skills: {
      React: "a trading platform at work, pitwall, dime and this page",
      "Next.js": "dime, all of it, pages and server both",
      "Node.js": "the test platform at work, and what builds this page",
      "three.js": "every street, hill and building on bide’s map of Victoria",
      FastAPI: "the AI service at work that sorts out who’s who among vendors",
      "Spring Boot": "the backend of clearance, with 167 tests",
      PostgreSQL: "access, approvals and audit trails the database itself enforces",
      "SQL Server": "the trade data and reports a funding desk at work runs on",
      Databricks: "a full data platform, built in two days at a hackathon",
      "Azure Data Factory": "checking daily trade feeds before they reach a report",
    },
  },
  {
    id: "cloud", label: "Cloud & shipping",
    skills: {
      AWS: "bide’s second backend, on Lambda and DynamoDB",
      Azure: "most of what I build at work",
      Kubernetes: "running a full test suite across 16 workers at once",
      Docker: "the five-server cluster I tested chainlog on",
      Terraform: "every piece of bide’s AWS setup, written as code",
      "GitHub Actions": "taking bide from a commit to production in under five minutes",
      Playwright: "100+ end-to-end tests of real financial workflows",
      "Security scanning": "one check for code, dependencies and secrets, that blocks only what’s new",
      "Cloudflare Workers": "where pitwall, bide, dime and type run",
    },
  },
];

export const SKILL_NODES = GROUPS.map(({ id, label, skills }) => ({ id, label, items: Object.keys(skills) }));
/** skill → what it's done */
export const SKILL_USED = Object.assign({}, ...GROUPS.map((g) => g.skills));
