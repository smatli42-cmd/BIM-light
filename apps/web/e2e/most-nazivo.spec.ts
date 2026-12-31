// Prohlížečový test mostu naživo (navrh-most-nazivo M1): skutečná stránka, spuštěný most (packages/mcp přes
// stdio, jako ho spouští Claude Code) a skriptovaný klient MCP místo AI. Uživatel klikne Soubor › Připojit AI,
// „AI“ zapíše schodiště v dávce, app_state ho ukáže, dávka je jeden krok Zpět, odpojení během dávky ji vrátí.
// M2: „AI“ vybere schodiště, udělá snímek půdorysu, přepne podlaží a 3D, udělá 3D snímek a v app_state uvidí
// chybu z konzole; snímek je PNG správné velikosti a není jedné barvy. Most poslouchá na testovacím portu (PORT),
// cizí mosty stránka v testu nevidí (výběr mezi víc mosty ověřují jednotkové testy ai/live).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serializeProject, type Model } from '@bim-light/core';
import { expect, test } from './base.ts';
import {
  bridge,
  connect,
  expectedSize,
  json,
  LAUNCH,
  PAGE_URL,
  picture,
  PORT,
  portTaken,
  stairs,
} from './most-nazivo-helpers.ts';

const N = 'navrh-most-nazivo / M1';
const N2 = 'navrh-most-nazivo / M2';
const N3 = 'navrh-most-nazivo / soubor vs. program';
test.describe.configure({ mode: 'default' });
test.use({ baseURL: PAGE_URL, launchOptions: LAUNCH });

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
    await connect(page, client);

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

test(`${N2}: výběr → snímek půdorysu → podlaží a 3D → snímek 3D → chyba v app_state`, async ({ page }) => {
  test.setTimeout(90_000);
  const client = await bridge();
  try {
    test.skip(await portTaken(client), `port ${PORT} drží jiný most (víc oken Claude Code); v CI je volný`);
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto('./?ukazka=most-nazivo-snimek');
    await page.waitForFunction(() => Object.keys(window.__bim?.model().stairs ?? {}).length === 1);
    await connect(page, client);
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

    // Řez: app_view ho otevře (i místo 3D) a snímek ukáže jeho plátno; hned další řez nevezme plátno předchozího.
    for (const { id, name } of await page.evaluate(() =>
      Object.values(window.__bim!.model().sections).slice(0, 2),
    )) {
      const open = json(
        await client.callTool({ name: 'app_view', arguments: { viewId: id, zoomTo: 'all' } }),
      );
      expect(open.view).toMatchObject({ id, name, mode: '2d', storey: null });
      const cut = await client.callTool({ name: 'app_capture', arguments: {} });
      expect(json(cut)).toMatchObject({ kind: '2d', view: { id, name }, scale: expect.any(Number) });
      expect((await picture(page, cut)).colors).toBeGreaterThan(2);
    }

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

test(`${N3}: program připojený → project_open varuje → po project_save se program načte (odmítnutí nic nemění)`, async ({
  page,
}) => {
  test.setTimeout(90_000);
  const client = await bridge();
  const dir = mkdtempSync(join(tmpdir(), 'bim-e2e-'));
  const call = async (name: string, args: Record<string, unknown> = {}) =>
    json(await client.callTool({ name, arguments: args }));
  try {
    test.skip(await portTaken(client), `port ${PORT} drží jiný most (víc oken Claude Code); v CI je volný`);
    await page.goto('./?ukazka=most-nazivo');
    await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().storeys).length > 1);
    // Soubor s týmž projektem (týž GlobalId), jak by ho uživatel dřív uložil.
    const path = join(dir, 'hala.bim').split('\\').join('/');
    writeFileSync(path, serializeProject((await page.evaluate(() => window.__bim!.model())) as Model));
    await connect(page, client);
    // V programu je neuložená změna (schodiště od AI).
    expect(await call('app_use')).toMatchObject({ using: 'app-1' });
    const storeyId = (await call('project_summary')).storeys[0].id as string;
    const preset = { storeyId, shape: 'straight', origin: { x: 600, y: 300 }, width: 1000 };
    expect((await call('stair_createPreset', preset)).error).toBeUndefined();
    await expect.poll(() => stairs(page)).toBe(1);

    // AI otevře soubor: neodmítne, ale varuje, že se změny v programu neukážou.
    const opened = await call('project_open', { path });
    expect(opened.liveWarning).toMatch(/v programu neukážou/);
    expect(await call('stair_createPreset', { ...preset, origin: { x: 1800, y: 300 } })).not.toHaveProperty(
      'error',
    );
    expect(await call('stair_createPreset', { ...preset, origin: { x: 3000, y: 300 } })).not.toHaveProperty(
      'error',
    );

    // Uložení: program má neuložené změny → dotaz; Zrušit = program beze změny, AI dostane refused.
    page.once('dialog', (d) => void d.dismiss());
    expect((await call('project_save')).program).toMatchObject({ reloaded: false, refused: true });
    expect(await stairs(page)).toBe(1);

    // Znovu a OK: program načte soubor (dvě schodiště ze souboru), v záhlaví je jeho název.
    page.once('dialog', (d) => void d.accept());
    expect((await call('project_save')).program).toMatchObject({ reloaded: true, discardedUnsaved: true });
    await expect.poll(() => stairs(page)).toBe(2);
    await expect(page.getByTestId('project-title')).toHaveText('hala');
    // Spojení zůstalo; stránka hlásí týž projekt.
    expect((await call('app_list')).apps).toMatchObject([{ projectId: expect.any(String) }]);
  } finally {
    await client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test(`STAV-ai / Rozhodl Code (command.run): command_run posune stěnu v připojené stránce`, async ({
  page,
}) => {
  test.setTimeout(90_000);
  const client = await bridge();
  const call = async (name: string, args: Record<string, unknown> = {}) =>
    json(await client.callTool({ name, arguments: args }));
  const wallY = (id: string) =>
    page.evaluate(
      (w) => (window.__bim!.model().elements[w] as { path?: { start: { y: number } } }).path?.start.y,
      id,
    );
  try {
    test.skip(await portTaken(client), `port ${PORT} drží jiný most (víc oken Claude Code); v CI je volný`);
    await page.goto('./?ukazka=most-nazivo');
    await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().storeys).length > 1);
    await connect(page, client);
    expect(await call('app_use')).toMatchObject({ using: 'app-1' });
    expect((await call('command_find', { query: 'posun stěny' })).results).toContainEqual(
      expect.objectContaining({ name: 'wall.move' }),
    );
    const id = ((await call('command_run', { name: 'wall.list' })) as { id: string }[])[0]?.id ?? '';
    const y = await wallY(id);
    expect(
      await call('command_run', { name: 'wall.move', args: { wallIds: [id], vector: { x: 0, y: 250 } } }),
    ).not.toHaveProperty('error');
    await expect.poll(() => wallY(id)).not.toBe(y);
    expect((await call('app_state')).undo).toContain('AI: Přesunout');
  } finally {
    await client.close();
  }
});
