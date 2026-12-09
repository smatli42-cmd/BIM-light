// Pomocníci e2e testů mostu naživo (most-nazivo.spec.ts): spuštění mostu přes stdio na testovacím portu,
// připojení stránky (Soubor › Připojit AI) a čtení výsledků a snímků. Rozděleno ze spec souboru (základ 33).
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { expect, type Page } from './base.ts';

export const PORT = 17335;
export const BIN = fileURLToPath(new URL('../../../packages/mcp/bin/bim-light-mcp.mjs', import.meta.url));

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

export async function bridge(): Promise<Client> {
  const client = new Client({ name: 'claude-code', version: '0.0.0' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [BIN],
      stderr: 'ignore',
      env: { ...(process.env as Record<string, string>), BIM_LIGHT_LIVE_PORTS: String(PORT) },
    }),
  );
  return client;
}

export async function connect(page: Page) {
  const banner = page.getByTestId('live-banner');
  // Hledání mostu končí nejpozději po 2 s; na vytíženém stroji (CI #455, #467) se most napoprvé nemusí ozvat –
  // pruh pak zmizí a připojení se zkusí znovu, jako by to udělal uživatel.
  await expect(async () => {
    if (!(await banner.count())) {
      await page.getByTestId('project-menu').click();
      await page.getByTestId('live-connect').click();
    }
    await expect(banner).toContainText(/AI připojena|vyber/, { timeout: 3000 });
  }).toPass({ timeout: 20_000 });
  const choose = page.locator(`[data-testid="live-choose"][data-port="${PORT}"]`);
  if (await choose.count()) await choose.click();
  // Pruh ukáže i složku okna Claude Code (výběr mostu při víc oknech).
  await expect(page.getByTestId('live-banner-text')).toContainText(/AI připojena \(Claude Code · [^)]+\)/);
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
