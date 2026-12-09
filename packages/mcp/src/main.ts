// Spuštění mostu k AI přes stdio (etapa K0) a server naživo pro stránku BIM-light (M1). Klient MCP (Claude Code)
// server spustí a posílá mu požadavky; na standardní výstup smí jen protokol, hlášky jdou na chybový výstup.
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { basename } from 'node:path';
import { Bridge } from './bridge.ts';
import { INSTRUCTIONS } from './instructions.ts';
import { LivePages } from './live-pages.ts';
import { startLiveServer } from './live-server.ts';
import { Router } from './router.ts';

const server = new Server(
  { name: 'bim-light', version: '0.2.0' },
  { capabilities: { tools: {} }, instructions: INSTRUCTIONS },
);
let port = 0;
// Složka a čas spuštění: stránka podle nich v nabídce Připojit AI ukáže, které okno Claude Code je které.
const pages = new LivePages({
  client: () => server.getClientVersion()?.name ?? 'AI',
  port: () => port,
  folder: basename(process.cwd()),
  startedAt: new Date().toISOString(),
});
const router = new Router(new Bridge(), pages);
server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: router.listTools() }));
server.setRequestHandler(CallToolRequestSchema, (req) =>
  router.callTool(req.params.name, (req.params.arguments ?? {}) as Record<string, unknown>),
);
// Most naživo se spustí před stdio: první app_list už zná port (a může „volat“ – výběr mostu).
// Porty z proměnné prostředí jen pro testy (e2e nesmí potkat most jiného okna Claude Code).
const envPorts = process.env['BIM_LIGHT_LIVE_PORTS']?.split(',').map(Number).filter(Number.isInteger);
const live = await startLiveServer(pages, envPorts?.length ? { ports: envPorts } : {});
port = live?.port ?? 0;
await server.connect(new StdioServerTransport());
console.error(
  live
    ? `BIM-light MCP server běží (stdio); most naživo na ws://127.0.0.1:${live.port}`
    : 'BIM-light MCP server běží (stdio); porty mostu naživo jsou obsazené – jen práce se soubory.',
);
