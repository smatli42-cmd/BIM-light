// Spuštění mostu k AI přes stdio (etapa K0) a server naživo pro stránku BIM-light (M1, port na požádání). Klient MCP (Claude Code)
// server spustí a posílá mu požadavky; na standardní výstup smí jen protokol, hlášky jdou na chybový výstup.
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { basename } from 'node:path';
import { Bridge } from './bridge.ts';
import { INSTRUCTIONS } from './instructions.ts';
import { LivePages } from './live-pages.ts';
import { LivePort } from './live-port.ts';
import { Router } from './router.ts';
import { loadSolidKernel } from './solid-kernel.ts';

const server = new Server(
  { name: 'bim-light', version: '0.2.0' },
  { capabilities: { tools: {} }, instructions: INSTRUCTIONS },
);
// Složka a čas spuštění: stránka podle nich v nabídce Připojit AI ukáže, které okno Claude Code je které.
const pages = new LivePages({
  client: () => server.getClientVersion()?.name ?? 'AI',
  port: (): number => live.port(),
  folder: basename(process.cwd()),
  startedAt: new Date().toISOString(),
});
// Port mostu naživo se otevře až na požádání (první nástroj app_*), ať okna, která program nepotřebují, porty
// nedrží. Porty z proměnné prostředí jen pro testy (e2e nesmí potkat most jiného okna Claude Code).
const envPorts = process.env['BIM_LIGHT_LIVE_PORTS']?.split(',').map(Number).filter(Number.isInteger);
const live: LivePort = new LivePort(pages, envPorts?.length ? { ports: envPorts } : {});
const router = new Router(new Bridge(), pages, live);
server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: router.listTools() }));
server.setRequestHandler(CallToolRequestSchema, (req) =>
  router.callTool(req.params.name, (req.params.arguments ?? {}) as Record<string, unknown>),
);
await loadSolidKernel();
await server.connect(new StdioServerTransport());
console.error('BIM-light MCP server běží (stdio); most naživo otevře port až při app_list.');
