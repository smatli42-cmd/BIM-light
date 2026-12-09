// Prohlížečový test mostu naživo (navrh-most-nazivo M1): skutečná stránka, spuštěný most (packages/mcp přes
// stdio, jako ho spouští Claude Code) a skriptovaný klient MCP místo AI. Uživatel klikne Soubor › Připojit AI,
// „AI“ zapíše schodiště v dávce, app_state ho ukáže, dávka je jeden krok Zpět, odpojení během dávky ji vrátí.
// M2: „AI“ vybere schodiště, udělá snímek půdorysu, přepne podlaží a 3D, udělá 3D snímek a v app_state uvidí
// chybu z konzole; snímek je PNG správné velikosti a není jedné barvy. Most poslouchá na testovacím portu 17325
// (běží-li u vývojáře jiný most, stránka nabídne výběr – v M1 se k volajícímu mostu připojí sama); testy souboru
// běží po sobě (stránka zkouší všechny porty).
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { expect, test, type Page } from './base.ts';

const N = 'navrh-most-nazivo / M1';
const N2 = 'navrh-most-nazivo / M2';
const PORT = 17325;
const BIN = fileURLToPath(new URL('../../../packages/mcp/bin/bim-light-mcp.mjs', import.meta.url));

type Result = Awaited<ReturnType<Client['callTool']>>;
type Content = { type: string; text?: string; data?: string; mimeType?: string };
const content = (r: Result) => r.content as Content[];
const json = (r: Result) => JSON.parse(content(r).find((c) => c.type === 'text')?.text ?? 'null');
const stairs = (page: Page) => page.evaluate(() => Object.keys(window.__bim!.model().stairs).length);

/** Testovací port drží most jiného okna Claude Code (u vývojáře běží víc oken) – test by se připojil k cizímu. */
async function portTaken(client: Client) {
  const { bridge } = json(await client.callTool({ name: 'app_list', arguments: {} }));
  return !bridge;
}

async function bridge(): Promise<Client> {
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

async function connect(page: Page) {
  await page.getByTestId('project-menu').click();
  await page.getByTestId('live-connect').click();
  const banner = page.getByTestId('live-banner');
  await expect(banner).toContainText(/AI připojena|vyber/);
  const choose = page.locator(`[data-testid="live-choose"][data-port="${PORT}"]`);
  if (await choose.count()) await choose.click();
  // Pruh ukáže i složku okna Claude Code (výběr mostu při víc oknech).
  await expect(page.getByTestId('live-banner-text')).toContainText(/AI připojena \(Claude Code · [^)]+\)/);
}

test.describe.configure({ mode: 'default' });

test(`${N}: Připojit AI → dávka se schodištěm → app_state → jeden krok Zpět; odpojení vrátí dávku`, async ({
  page,
}) => {
  test.setTimeout(90_000);
  const client = await bridge();
  try {
    test.skip(await portTaken(client), `port ${PORT} drží jiný most (víc oken Claude Code); v CI je volný`);
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto('./?ukazka=most-nazivo');
    await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().storeys).length > 1);
    // Výběr mostu „okno, které volá“: app_list bez stránky = most volá a AI ví, co říct uživateli.
    expect(json(await client.callTool({ name: 'app_list', arguments: {} }))).toMatchObject({
      apps: [],
      calling: { tellUser: expect.stringContaining('Soubor › Připojit AI') },
    });
    // Jediný volající most: stránka se připojí rovnou, i když běží další mosty (bez výběru).
    await page.getByTestId('project-menu').click();
    await page.getByTestId('live-connect').click();
    await expect(page.getByTestId('live-banner-text')).toContainText(/AI připojena \(Claude Code · [^)]+\)/);
    await expect(page.getByTestId('live-choose')).toHaveCount(0);

    const list = json(await client.callTool({ name: 'app_list', arguments: {} }));
    expect(list.apps).toHaveLength(1);
    expect(list.apps[0]).toMatchObject({ busy: false, url: expect.stringContaining('ukazka=most-nazivo') });
    expect(json(await client.callTool({ name: 'app_use', arguments: {} }))).toMatchObject({ using: 'app-1' });
    const summary = json(await client.callTool({ name: 'project_summary', arguments: {} }));
    const storeyId = summary.storeys[0].id as string;

    // Dávka: během ní pruh „AI upravuje projekt · Přerušit“ a ruční Zpět nic nevrátí.
    await client.callTool({ name: 'ai_batch', arguments: { action: 'begin', label: 'Schodiště do haly' } });
    const created = await client.callTool({
      name: 'stair_createPreset',
      arguments: { storeyId, shape: 'straight', origin: { x: 600, y: 300 }, width: 1000 },
    });
    expect(created.isError).toBeFalsy();
    await expect.poll(() => stairs(page)).toBe(1);
    await expect(page.getByTestId('live-banner-text')).toContainText('AI upravuje projekt');
    await expect(page.getByTestId('live-interrupt')).toBeVisible();
    await page.getByLabel('Zpět', { exact: true }).first().click();
    expect(await stairs(page)).toBe(1);
    expect(json(await client.callTool({ name: 'ai_batch', arguments: { action: 'commit' } }))).toMatchObject({
      steps: 1,
    });
    await expect(page.getByTestId('live-banner-text')).toContainText('AI připojena');

    // app_state ukáže schodiště a krok Zpět „AI: …“; uložení dělá uživatel.
    const state = json(await client.callTool({ name: 'app_state', arguments: {} }));
    expect(state).toMatchObject({ batch: null, counts: { stairs: 1 }, undo: ['AI: Schodiště do haly'] });
    expect(state.project).toMatchObject({ unsaved: true });
    const save = await client.callTool({ name: 'project_save', arguments: {} });
    expect(save.isError).toBe(true);
    expect(json(save).error.message).toContain('Soubor › Uložit');

    // Odpojení uprostřed dávky: dávka se v programu vrátí, AI dostane disconnected.
    await client.callTool({ name: 'ai_batch', arguments: { action: 'begin', label: 'Druhé' } });
    await client.callTool({
      name: 'stair_createPreset',
      arguments: { storeyId, shape: 'straight', origin: { x: 1800, y: 300 }, width: 800 },
    });
    await expect.poll(() => stairs(page)).toBe(2);
    await page.getByTestId('live-disconnect').click();
    await expect(page.getByTestId('live-banner')).toHaveCount(0);
    expect(await stairs(page)).toBe(1);
    const late = await client.callTool({ name: 'ai_batch', arguments: { action: 'commit' } });
    expect(json(late).error.code).toBe('disconnected');

    // Celá první úprava AI je jeden krok Zpět.
    await page.getByLabel('Zpět', { exact: true }).first().click();
    await expect.poll(() => stairs(page)).toBe(0);
  } finally {
    await client.close();
  }
});

/** Obrázek ze snímku přečtený ve stránce: rozměr a počet různých barev (vzorek mřížkou). */
async function picture(page: Page, r: Result) {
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
async function expectedSize(page: Page, testId: string, max: number) {
  const { w, h } = await page
    .getByTestId(testId)
    .evaluate((c: HTMLCanvasElement) => ({ w: c.width, h: c.height }));
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

test(`${N2}: výběr → snímek půdorysu → podlaží a 3D → snímek 3D → chyba v app_state`, async ({ page }) => {
  test.setTimeout(90_000);
  const client = await bridge();
  try {
    test.skip(await portTaken(client), `port ${PORT} drží jiný most (víc oken Claude Code); v CI je volný`);
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto('./?ukazka=most-nazivo-snimek');
    await page.waitForFunction(() => Object.keys(window.__bim?.model().stairs ?? {}).length === 1);
    await connect(page);
    expect(json(await client.callTool({ name: 'app_use', arguments: {} }))).toMatchObject({ using: 'app-1' });
    const stairId = await page.evaluate(() => Object.keys(window.__bim!.model().stairs)[0] as string);

    // Výběr jako klik: v programu je schodiště vybrané (úchopy jsou na snímku).
    const sel = json(await client.callTool({ name: 'app_selection', arguments: { ids: [stairId] } }));
    expect(sel).toMatchObject({ selected: [stairId], missing: [] });
    expect(await page.evaluate(() => window.__bim!.selection().stairs)).toEqual([stairId]);

    // Snímek půdorysu: PNG velikosti plátna (nejvýš 1 600 px), ne jedné barvy, s popisem.
    const plan = await client.callTool({ name: 'app_capture', arguments: {} });
    expect(plan.isError).toBeFalsy();
    expect(json(plan)).toMatchObject({ kind: '2d', storey: '1.NP', selection: 1, scale: expect.any(Number) });
    const p = await picture(page, plan);
    expect(p).toMatchObject(await expectedSize(page, 'drawing-canvas', 1600));
    expect(p.colors).toBeGreaterThan(2);
    const small = await picture(
      page,
      await client.callTool({ name: 'app_capture', arguments: { maxSize: 600 } }),
    );
    expect(Math.max(small.w, small.h)).toBe(600);

    // 3D zavřené: snímek 3D poradí app_view.
    const no3d = await client.callTool({ name: 'app_capture', arguments: { target: '3d' } });
    expect(json(no3d).error).toMatchObject({ code: 'no-3d' });

    // Podlaží 2.NP, pak 3D přiblížené na schodiště.
    const up = json(await client.callTool({ name: 'app_view', arguments: { storey: '2.NP' } }));
    expect(up.view).toMatchObject({ mode: '2d', storey: { name: '2.NP' } });
    expect(await page.evaluate(() => window.__bim!.model().storeys[window.__bim!.storeyId()]?.name)).toBe(
      '2.NP',
    );
    const v3 = json(
      await client.callTool({ name: 'app_view', arguments: { mode: '3d', zoomTo: [stairId] } }),
    );
    expect(v3.view).toMatchObject({ mode: '3d', view3d: { id: expect.any(String) } });
    await expect(page.getByTestId('canvas-3d')).toBeVisible();

    const shot = await client.callTool({ name: 'app_capture', arguments: { target: '3d' } });
    expect(shot.isError).toBeFalsy();
    expect(json(shot)).toMatchObject({ kind: '3d', scale: null });
    const d = await picture(page, shot);
    expect(d).toMatchObject(await expectedSize(page, 'canvas-3d', 1600));
    expect(d.colors).toBeGreaterThan(2);

    // Chyba programu od připojení se objeví v app_state; pohled ani výběr model nezměnily.
    await page.evaluate(() => console.error('Zkušební chyba pro AI'));
    const state = json(await client.callTool({ name: 'app_state', arguments: {} }));
    expect(state.errors).toContainEqual(
      expect.objectContaining({ source: 'console', message: 'Zkušební chyba pro AI' }),
    );
    expect(state.undo).toEqual([]);
  } finally {
    await client.close();
  }
});
