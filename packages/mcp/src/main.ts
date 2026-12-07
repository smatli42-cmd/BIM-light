// Spuštění mostu k AI přes stdio (etapa K0). Klient MCP (Claude Code) server spustí a posílá mu požadavky;
// na standardní výstup smí jen protokol, hlášky jdou na standardní chybový výstup.
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { Bridge } from './bridge.ts';
import { INSTRUCTIONS } from './instructions.ts';

const bridge = new Bridge();
const server = new Server(
  { name: 'bim-light', version: '0.1.0' },
  { capabilities: { tools: {} }, instructions: INSTRUCTIONS },
);
server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: bridge.listTools() }));
server.setRequestHandler(CallToolRequestSchema, (req) =>
  bridge.callTool(req.params.name, (req.params.arguments ?? {}) as Record<string, unknown>),
);
await server.connect(new StdioServerTransport());
console.error('BIM-light MCP server běží (stdio).');
