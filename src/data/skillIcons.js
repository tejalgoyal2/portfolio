/**
 * The icon each skill shows when you point at it (src/sections/Skills.jsx).
 *
 *   { brand: '<slug>' } → a tool's own mark, src/life/brands/<slug>.svg
 *                          (from thesvg, @thesvg/icons 3.3.9 — see that
 *                          folder's README.md for where they come from and
 *                          how to add one)
 *   { icon: '<name>' }  → a hand-drawn generic icon, src/life/icons/<name>.svg
 *                          (matita.dev, MIT), for things that aren't a product
 *
 * Adding a skill in src/data/skills.js? Add its line here too; anything
 * missing simply has no pop-out.
 */
export const SKILL_ICONS = {
  // AI & machine learning
  'Multi-agent systems': { icon: 'git-branch' },
  'MCP servers': { brand: 'model-context-protocol' },
  'LLM evaluation': { icon: 'chart-bar' },
  RAG: { icon: 'search' },
  PyTorch: { brand: 'pytorch' },
  LightGBM: { icon: 'zap' },
  // Languages
  Python: { brand: 'python' },
  Go: { brand: 'go' },
  TypeScript: { brand: 'typescript' },
  SQL: { icon: 'database' },
  'C# / .NET': { brand: 'csharp' },
  Java: { brand: 'java' },
  Rust: { brand: 'rust' },
  Swift: { brand: 'swift' },
  // Apps & data
  React: { brand: 'react' },
  'Next.js': { brand: 'nextjs' },
  'Node.js': { brand: 'nodejs' },
  'three.js': { brand: 'threejs' },
  FastAPI: { brand: 'fastapi' },
  'Spring Boot': { icon: 'coffee' },
  PostgreSQL: { brand: 'postgresql' },
  'SQL Server': { icon: 'server' },
  Databricks: { icon: 'layers' },
  'Azure Data Factory': { brand: 'azure-data-factories' },
  // Cloud & shipping
  AWS: { brand: 'aws' },
  Azure: { brand: 'azure' },
  Kubernetes: { brand: 'kubernetes' },
  Docker: { brand: 'docker' },
  Terraform: { brand: 'terraform' },
  'GitHub Actions': { brand: 'github-actions' },
  Playwright: { brand: 'playwright' },
  'Security scanning': { icon: 'shield-check' },
  'Cloudflare Workers': { brand: 'cloudflare-workers' },
};
