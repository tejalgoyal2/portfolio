// /mcp — a read-only MCP server about me (lib/agent-mcp.js has the protocol and the tools).
// Nothing to configure: no bindings, no secrets, no writes. Its facts come from src/data/*,
// bundled in at deploy, so a new project or post reaches it with the same push that shows it.
import { model } from '../lib/agent-model.js';
import { handleRequest } from '../lib/agent-mcp.js';

export const onRequest = ({ request }) => handleRequest(model, request);
