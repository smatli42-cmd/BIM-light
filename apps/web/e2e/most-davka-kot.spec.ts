// 60 kót v jedné dávce přes skutečný most s otevřeným řezem velkého měřítka (pád programu 2. 1. 2027,
// docs/STAV-vykon.md): stránka odpovídá po každém kroku, zůstane připojená a dávka je jeden krok Zpět.
import { expect, test } from './base.ts';
import { bridge, connect, json, LAUNCH, PAGE_URL, portTaken } from './most-nazivo-helpers.ts';

const P = 'STAV-vykon / dávka kót';
test.use({ baseURL: PAGE_URL, launchOptions: LAUNCH });

test(`${P}: 60 kót v jedné dávce s otevřeným řezem 1 : 5 projde bez odpojení`, async ({ page }) => {
  test.setTimeout(180_000);
  const client = await bridge();
  try {
    test.skip(await portTaken(client), 'testovací port drží jiný most');
    const call = async (name: string, args: Record<string, unknown> = {}) => {
      const r = await client.callTool({ name, arguments: args });
      expect(r.isError, `${name}: ${JSON.stringify(r.content).slice(0, 300)}`).toBeFalsy();
      return json(r);
    };
    const run = (name: string, args: unknown) => call('command_run', { name, args });
    await page.goto(`${PAGE_URL}?ukazka=dum`);
    await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().sections).length > 0);
    await connect(page, client);
    await call('app_use');
    const sectionId = await page.evaluate(
      () => Object.values(window.__bim!.model().sections).find((s) => s.kind === 'section')!.id,
    );
    await run('section.update', { sectionId, scale: 5 });
    await call('app_view', { viewId: sectionId, zoomTo: 'all' });
    await expect(page.getByTestId('section-canvas')).toBeVisible();

    const targets = (await run('levelDim.targets', { sectionId })) as { ref: { kind: string } }[];
    const [a, b, ...rest] = targets.map((t) => t.ref).filter((r) => r.kind === 'storey');
    const count = () =>
      page.evaluate(() => {
        const m = window.__bim!.model();
        return Object.keys(m.sectionDims).length + Object.keys(m.levelDims).length;
      });
    const before = await count();
    await call('ai_batch', { action: 'begin', label: 'Kóty' });
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 4) await run('levelDim.create', { sectionId, ref: a, at: -2000 - i * 50 });
      else await run('sectionDim.create', { sectionId, a, b, chain: rest, offset: -1000 - i * 100 });
    }
    await call('ai_batch', { action: 'commit' });
    // Řetězec přes víc hladin si přidá i celkovou kótu.
    expect(await count()).toBeGreaterThanOrEqual(before + 60);
    const state = await call('app_state');
    expect(state.lateCalls).toBeUndefined();
    expect(state.errors ?? []).toEqual([]);
    await call('history_undo');
    expect(await count()).toBe(before);
  } finally {
    await client.close();
  }
});
