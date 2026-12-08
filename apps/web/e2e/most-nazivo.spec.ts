// Prohlížečový test mostu naživo (navrh-most-nazivo M1): skutečná stránka, spuštěný most (packages/mcp přes
// stdio, jako ho spouští Claude Code) a skriptovaný klient MCP místo AI. Uživatel klikne Soubor › Připojit AI,
// „AI“ zapíše schodiště v dávce, app_state ho ukáže, dávka je jeden krok Zpět, odpojení během dávky ji vrátí.
// Most poslouchá na testovacím portu 17325 (běží-li u vývojáře jiný most, stránka nabídne výběr).
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { expect, test, type Page } from './base.ts';

const N = 'navrh-most-nazivo / M1';
const PORT = 17325;
const BIN = fileURLToPath(new URL('../../../packages/mcp/bin/bim-light-mcp.mjs', import.meta.url));

type Result = Awaited<ReturnType<Client['callTool']>>;
const json = (r: Result) => JSON.parse((r.content as { text: string }[])[0]?.text ?? 'null');
const stairs = (page: Page) => page.evaluate(() => Object.keys(window.__bim!.model().stairs).length);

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
  await expect(page.getByTestId('live-banner-text')).toContainText('AI připojena (Claude Code)');
}

test(`${N}: Připojit AI → dávka se schodištěm → app_state → jeden krok Zpět; odpojení vrátí dávku`, async ({
  page,
}) => {
  test.setTimeout(90_000);
  const client = await bridge();
  try {
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto('./?ukazka=most-nazivo');
    await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().storeys).length > 1);
    expect(json(await client.callTool({ name: 'app_list', arguments: {} }))).toMatchObject({ apps: [] });
    await connect(page);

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
