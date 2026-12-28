// Pomocníci e2e testů mostu naživo (most-nazivo.spec.ts): spuštění mostu přes stdio na testovacím portu,
// připojení stránky (Soubor › Připojit AI) a čtení výsledků a snímků. Rozděleno ze spec souboru (základ 33).
// Žádný závod: kliká se až po potvrzení mostu, že poslouchá; delší hledání (prohlížeč spojení zdržuje) řeší
// program sám (ai/live/live-probe.ts), test nic neopakuje.
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { expect, type Page } from './base.ts';
import { portFor, PREVIEW_PORT, ROOT } from './worktree-port.ts';

/**
 * Testovací port 17330–17340 (horní část portů, které stránka zkouší): podle worktree (dvě sessions nepustí
 * most na stejném portu) a podle souběžného běhu (--repeat-each), ať si most neobsadí.
 */
export const PORT = portFor(ROOT, Number(process.env['TEST_PARALLEL_INDEX'] ?? 0), 17330, 11);
export const BIN = fileURLToPath(new URL('../../../packages/mcp/bin/bim-light-mcp.mjs', import.meta.url));

/** Adresa, ze které most stránku přijme (LIVE_ORIGINS v jádře); jiný port odmítne i místní náhled. */
export const PAGE_URL = 'http://localhost:4317/BIM-light/';

/**
 * Místní náhled ve worktree běží na jiném portu (MCP2312-1): prohlížeč testu má adresu 4317 a spojení vede na port
 * náhledu. Seznam adres mostu se kvůli testu nerozšiřuje. V CI běží náhled rovnou na 4317.
 */
export const LAUNCH = {
  args: PREVIEW_PORT === 4317 ? [] : [`--host-resolver-rules=MAP localhost:4317 localhost:${PREVIEW_PORT}`],
};

export type Result = Awaited<ReturnType<Client['callTool']>>;
export type Content = { type: string; text?: string; data?: string; mimeType?: string };
export const content = (r: Result) => r.content as Content[];
export const json = (r: Result) => JSON.parse(content(r).find((c) => c.type === 'text')?.text ?? 'null');
export const stairs = (page: Page) => page.evaluate(() => Object.keys(window.__bim!.model().stairs).length);

/** Testovací port drží most jiného okna Claude Code (u vývojáře běží víc oken) – test by se připojil k cizímu. */
export async function portTaken(client: Client) {
  const { bridge } = json(await client.callTool({ name: 'app_list', arguments: {} }));
  return !bridge;
}

/** Spustí most jako Claude Code; `env` = další proměnné (stálý most, složka okna). */
export async function bridge(more: Record<string, string> = {}): Promise<Client> {
  const client = new Client({ name: 'claude-code', version: '0.0.0' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [BIN],
      stderr: 'ignore',
      env: { ...(process.env as Record<string, string>), BIM_LIGHT_LIVE_PORTS: String(PORT), ...more },
    }),
  );
  return client;
}

/**
 * Stránka smí najít jen most tohoto testu: ostatní porty mostu vedou na zavřené porty o 100 výš – pořád skutečná
 * spojení (i se zdržením prohlížeče), ale žádný cizí most (jiné okno Claude Code, souběžný test).
 */
function onlyOwnBridge(page: Page) {
  return page.evaluate((own) => {
    const Real = window.WebSocket;
    window.WebSocket = class extends Real {
      constructor(url: string | URL) {
        super(
          String(url).replace(/:(173[234]\d)$/, (m, p) => (Number(p) === own ? m : `:${Number(p) + 100}`)),
        );
      }
    };
  }, PORT);
}

export async function connect(page: Page, client: Client) {
  // Most otevírá port až na nástroj app_* a odpoví teprve, když na něm poslouchá – tohle je signál, ne čekání.
  expect(json(await client.callTool({ name: 'app_list', arguments: {} }))).toMatchObject({
    bridge: { port: PORT },
  });
  await onlyOwnBridge(page);
  await page.getByTestId('project-menu').click();
  await page.getByTestId('live-connect').click();
  // Pruh ukáže i složku okna Claude Code (výběr mostu při víc oknech). Limit pokryje i opakované hledání.
  await expect(page.getByTestId('live-banner-text')).toContainText(/AI připojena \(Claude Code · [^)]+\)/, {
    timeout: 20_000,
  });
}

/** Obrázek ze snímku přečtený ve stránce: rozměr a počet různých barev (vzorek mřížkou). */
export async function picture(page: Page, r: Result) {
  const img = content(r).find((c) => c.type === 'image');
  expect(img?.mimeType).toBe('image/png');
  return page.evaluate(async (data) => {
    const el = new Image();
    el.src = `data:image/png;base64,${data}`;
    await el.decode();
    const c = document.createElement('canvas');
    c.width = el.width;
    c.height = el.height;
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    ctx.drawImage(el, 0, 0);
    const px = ctx.getImageData(0, 0, c.width, c.height).data;
    const colors = new Set<number>();
    for (let i = 0; i < px.length; i += 4 * 7) colors.add((px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!);
    return { w: el.width, h: el.height, colors: colors.size };
  }, img?.data ?? '');
}

/** Očekávaná velikost snímku plátna: delší strana nejvýš `max` px, poměr stran zachovaný. */
export async function expectedSize(page: Page, testId: string, max: number) {
  const { w, h } = await page
    .getByTestId(testId)
    .evaluate((c: HTMLCanvasElement) => ({ w: c.width, h: c.height }));
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}
