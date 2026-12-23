// The working set, in four groups: only things that have done real work, and what that was.
// Each skill's icon lives in src/data/skillIcons.js.
const GROUPS = [
  {
    id: "ai", label: "AI & machine learning",
    skills: {
      "Multi-agent systems": "one agent fixes the tests, another says no",
      "MCP servers": "letting AI ask a database, safely. This site has one too",
      "LLM evaluation": "300 real cases to pick a model. 94% beat 84%",
      RAG: "finding the parent company behind each of 5,400 vendors",
      PyTorch: "one model, a million simulated devices",
      LightGBM: "calling pit stops, and guessing when the bus will come",
    },
  },
  {
    id: "languages", label: "Languages",
    skills: {
      Python: "the models, the AI services, and a bot that job-hunts for me",
      Go: "chainlog, and bide’s second life on AWS",
      TypeScript: "pitwall, dime, type, and AI agents that fix tests",
      SQL: "moving 21,001 records in one go, or not at all",
      "C# / .NET": "a trading platform that books about 31,000 trades",
      Java: "clearance, which reads the licences nobody reads",
      Rust: "void, which tells you what’s filling your Mac",
    },
  },
  {
    id: "apps", label: "Apps & data",
    skills: {
      React: "the trading platform, pitwall, dime, and this page",
      FastAPI: "the AI service that sorts vendors",
      "Spring Boot": "clearance, with 167 tests behind it",
      PostgreSQL: "approvals and audit trails the app can’t skip",
      "SQL Server": "tracing a trade through six systems to the one that dropped it",
      Databricks: "a platform built in two days, and named Best Secure Build",
      "Azure Data Factory": "trade feeds, checked before they reach a chart",
    },
  },
  {
    id: "cloud", label: "Cloud & shipping",
    skills: {
      AWS: "bide’s recorder, and its nightly scorekeeper",
      Azure: "nearly everything I built at BCI",
      Kubernetes: "16 workers testing at once while I do something else",
      Docker: "five servers I could kill whenever I felt like it",
      Terraform: "bide on AWS, and a merged docs fix to a module everyone uses",
      "GitHub Actions": "push to production in under five minutes, with a human in the middle",
      Playwright: "100+ tests that check the money to the cent",
      "Cloudflare Workers": "pitwall, bide, dime and type all live here",
    },
  },
];

export const SKILL_NODES = GROUPS.map(({ id, label, skills }) => ({ id, label, items: Object.keys(skills) }));
/** skill → what it's done */
export const SKILL_USED = Object.assign({}, ...GROUPS.map((g) => g.skills));
