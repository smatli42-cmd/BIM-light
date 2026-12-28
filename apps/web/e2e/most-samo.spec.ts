// AI se po jednom povolení připojuje sama (pokyn uživatele 2026-12-28, STAV-ai / připojení samo): skutečný most
// (packages/mcp přes stdio), skutečná stránka. Uživatel klikne Soubor › Připojit AI jednou;
// pak most skončí, spustí se nový, stránka se načte znovu nebo je projekt otevřený ve dvou záložkách.
import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { expect, test, type Page } from './base.ts';
import { model } from './helpers.ts';
import { bridge, json, LAUNCH, PAGE_URL, PORT, portTaken } from './most-nazivo-helpers.ts';

type BrowserContext = ReturnType<Page['context']>;

const P = 'STAV-ai / připojení samo';
const STAY = { BIM_LIGHT_LIVE_STAY: '1', CLAUDE_PROJECT_DIR: '/data/BIM-light' };
/** Nejdelší čekání na připojení samo (start mostu, pauza mezi pokusy, pomalé CI). */
const AGAIN = { timeout: 60_000 };
test.describe.configure({ mode: 'default' });
test.use({ baseURL: PAGE_URL, launchOptions: LAUNCH });

/** Stránky vidí jen most tohoto testu: ostatní porty vedou o 100 výš, kde nikdo neposlouchá (i po načtení). */
const onlyOwnBridge = (context: BrowserContext) =>
  context.addInitScript((own) => {
    const move = (url: string) =>
      url.replace(/(127\.0\.0\.1:)(173[234]\d)/, (m, h, p) =>
        Number(p) === own ? m : `${h}${Number(p) + 100}`,
      );
    const Real = window.WebSocket;
    window.WebSocket = class extends Real {
      constructor(url: string | URL) {
        super(move(String(url)));
      }
    };
    const get = window.fetch.bind(window);
    window.fetch = (url, init) => get(typeof url === 'string' ? move(url) : url, init);
  }, PORT);

const banner = (page: Page) => page.getByTestId('live-banner-text');
const apps = async (c: Client) => json(await c.callTool({ name: 'app_list', arguments: {} })).apps;
const ready = (page: Page) => page.waitForFunction(() => !!window.__bim);

/** Změna, kterou prohlížeč průběžně uloží (projekt je pak v Posledních projektech). */
async function change(page: Page) {
  await page.evaluate(() => {
    const h = window.__bim!;
    h.run('wall.offset', { wallId: Object.keys(h.model().elements)[0], distance: 700 });
  });
  await page.waitForTimeout(3000);
}

async function connectByHand(page: Page) {
  await page.getByTestId('project-menu').click();
  await page.getByTestId('live-connect').click();
  await expect(banner(page)).toContainText('AI připojena (Claude Code · BIM-light)', { timeout: 20_000 });
}

test(`${P}: most skončí a spustí se nový, stránka se načte znovu – připojí se bez kliknutí; Odpojit to vypne`, async ({
  page,
  context,
}) => {
  test.setTimeout(300_000);
  await onlyOwnBridge(context);
  let ai = await bridge(STAY);
  try {
    test.skip(await portTaken(ai), `port ${PORT} drží jiný most (víc oken Claude Code); v CI je volný`);
    await page.goto('./?ukazka=most-nazivo');
    await ready(page);
    await connectByHand(page);
    const id = (await model(page)).project.id;

    // Session AI skončila; cizí okno se samo nepřipojí, nové okno stejné složky ano.
    await ai.close();
    await expect(page.getByTestId('live-banner')).toHaveCount(0);
    ai = await bridge({ ...STAY, CLAUDE_PROJECT_DIR: '/data/jiny-projekt' });
    await page.waitForTimeout(13_000);
    expect(await apps(ai)).toEqual([]);
    await expect(page.getByTestId('live-banner')).toHaveCount(0);
    await ai.close();
    ai = await bridge(STAY);
    await expect(banner(page)).toContainText('AI připojena', AGAIN);
    expect(json(await ai.callTool({ name: 'app_use', arguments: {} }))).toMatchObject({ using: 'app-1' });

    // Nové načtení: neuložená práce se obnoví a s ní i spojení.
    await change(page);
    await page.reload();
    await ready(page);
    await page.getByTestId('recovery-open').click();
    await expect.poll(async () => (await model(page)).project.id).toBe(id);
    await expect(banner(page)).toContainText('AI připojena', AGAIN);

    // Odpojit: volající most stejné složky už stránku sám nedostane.
    await page.getByTestId('live-disconnect').click();
    await page.waitForTimeout(13_000);
    await expect(page.getByTestId('live-banner')).toHaveCount(0);
    expect(await apps(ai)).toEqual([]);
    await connectByHand(page);
  } finally {
    await ai.close();
  }
});

test(`${P}: víc záložek – samo se připojí jen ta s připojeným projektem`, async ({ page, context }) => {
  test.setTimeout(240_000);
  await onlyOwnBridge(context);
  let ai = await bridge(STAY);
  try {
    test.skip(await portTaken(ai), `port ${PORT} drží jiný most (víc oken Claude Code); v CI je volný`);
    await page.goto('./?ukazka=most-nazivo');
    await ready(page);
    await connectByHand(page);
    const id = (await model(page)).project.id;
    await change(page);
    // Druhá záložka s týmž projektem (program ji otevře jako kopii) a třetí s jiným.
    const twin = await context.newPage();
    await twin.goto('./');
    await ready(twin);
    await twin.getByTestId('project-menu').click();
    await twin.getByTestId('recent-item').first().click();
    await expect(twin.getByTestId('copy-banner')).toBeVisible();
    const other = await context.newPage();
    await other.goto('./?ukazka=dum');
    await ready(other);
    await ai.close();
    ai = await bridge(STAY);
    await expect.poll(async () => (await apps(ai)).length, AGAIN).toBe(1);
    // I po dalších pokusech zůstane jen jedna, vždy s připojeným projektem.
    await page.waitForTimeout(13_000);
    expect(await apps(ai)).toEqual([expect.objectContaining({ projectId: id })]);
    await expect(twin.getByTestId('live-banner')).toHaveCount(0);
    await expect(other.getByTestId('live-banner')).toHaveCount(0);
  } finally {
    await ai.close();
  }
});
