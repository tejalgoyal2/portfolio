// The working set, in four groups: only things that have done real work, and what that was.
// Each skill's icon lives in src/data/skillIcons.js.
const GROUPS = [
  {
    id: "ai", label: "AI & machine learning",
    skills: {
      "Multi-agent systems": "BCI’s first self-healing test platform: one agent repairs, another reviews",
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
      TypeScript: "pitwall, dime, type, and the test platform at BCI",
      SQL: "moving 21,001 financial records in one transaction, correct to the cent",
      "C# / .NET": "a trading platform that books about 31,000 trades",
      Java: "clearance, which checks open-source licences",
      Rust: "void, my Mac storage app, and claubi",
    },
  },
  {
    id: "apps", label: "Apps & data",
    skills: {
      React: "a trading platform at BCI, pitwall, dime and this page",
      FastAPI: "the AI service that classifies vendors at BCI",
      "Spring Boot": "the backend of clearance, with 167 tests",
      PostgreSQL: "access, approvals and audit trails the database itself enforces",
      "SQL Server": "the trade data and reports behind BCI’s funding desk",
      Databricks: "a full data platform, built in two days at a hackathon",
      "Azure Data Factory": "checking daily trade feeds before they reach a report",
    },
  },
  {
    id: "cloud", label: "Cloud & shipping",
    skills: {
      AWS: "bide’s second backend, on Lambda and DynamoDB",
      Azure: "most of what I’ve built at BCI",
      Kubernetes: "running a full test suite across 16 workers at once",
      Docker: "the five-server cluster I tested chainlog on",
      Terraform: "every piece of bide’s AWS setup, written as code",
      "GitHub Actions": "taking bide from a commit to production in under five minutes",
      Playwright: "100+ end-to-end tests of real financial workflows",
      "Cloudflare Workers": "where pitwall, bide, dime and type run",
    },
  },
];

export const SKILL_NODES = GROUPS.map(({ id, label, skills }) => ({ id, label, items: Object.keys(skills) }));
/** skill → what it's done */
export const SKILL_USED = Object.assign({}, ...GROUPS.map((g) => g.skills));
