// Spuštění mostu k AI přes stdio (etapa K0) a server naživo pro stránku BIM-light (M1, port na požádání). Klient MCP
// (Claude Code) server spustí a posílá mu požadavky; na standardní výstup smí jen protokol, hlášky jdou na chybový výstup.
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { SCHEMA_VERSION } from '@bim-light/core';
import './clip-guard.ts';
import { Bridge } from './bridge.ts';
import { Freshness, noticeText } from './freshness.ts';
import { instructionsWith } from './instructions.ts';
import { LivePages } from './live-pages.ts';
import { LivePort } from './live-port.ts';
import { Router } from './router.ts';
import { loadSolidKernel } from './solid-kernel.ts';
import { windowFolder } from './window-name.ts';

// Zastaralá složka mostu: AI se to dozví hned z pokynů, později i z app_list, app_use a project_open.
const freshness = new Freshness();
const [stale] = await Promise.all([freshness.notice(), loadSolidKernel()]);
if (stale) console.error(noticeText(stale));

const server = new Server(
  { name: 'bim-light', version: `0.3.${SCHEMA_VERSION}` },
  { capabilities: { tools: {} }, instructions: instructionsWith(noticeText(stale)) },
);
// Složka a čas spuštění: stránka podle nich v nabídce Připojit AI ukáže, které okno Claude Code je které.
const folder = windowFolder();
// Stálý most (okno AI, které pracuje v programu): port otevře hned, volá a drží ho, dokud neskončí.
const stay = process.env['BIM_LIGHT_LIVE_STAY'] === '1';
const pages = new LivePages({
  client: () => server.getClientVersion()?.name ?? 'AI',
  port: (): number => live.port(),
  ...(folder ? { folder } : {}),
  startedAt: new Date().toISOString(),
  stay,
});
// Port mostu naživo se otevře až na požádání (první nástroj app_*), ať okna, která program nepotřebují, porty
// nedrží. Porty z proměnné prostředí jen pro testy (e2e nesmí potkat most jiného okna Claude Code).
const envPorts = process.env['BIM_LIGHT_LIVE_PORTS']?.split(',').map(Number).filter(Number.isInteger);
const live: LivePort = new LivePort(pages, { stay, ...(envPorts?.length ? { ports: envPorts } : {}) });
const router = new Router(new Bridge(), pages, live, freshness);
server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: router.listTools() }));
server.setRequestHandler(CallToolRequestSchema, (req) =>
  router.callTool(req.params.name, (req.params.arguments ?? {}) as Record<string, unknown>),
);

// Okno Claude Code skončilo (vstup se zavřel): stránku odpojit a skončit. Jinak by most s připojeným programem běžel
// dál, držel port a stránka by ukazovala „AI připojena“. Rozdělaný zápis se nechá doběhnout.
const QUIT_LIMIT_MS = 15_000;
let quitting = false;
const quit = async () => {
  if (quitting) return;
  quitting = true;
  await new Promise((r) => setImmediate(r));
  pages.closeAll();
  await Promise.allSettled([live.close(), router.idle(QUIT_LIMIT_MS)]);
  // Poslední odpověď odchází až po skončení nástroje.
  setTimeout(() => process.exit(0), 50);
};
process.stdin.once('end', () => void quit()).once('close', () => void quit());

await server.connect(new StdioServerTransport());
console.error(
  `BIM-light MCP server běží (stdio); most naživo ${stay ? 'drží port stále' : 'otevře port až při app_list'}.`,
);
await live.stay();
