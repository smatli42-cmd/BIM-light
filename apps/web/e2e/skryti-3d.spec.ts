// Prohlížečové testy: skrývání ve 3D (úkol 2026-11-28, Revit HH / HI / HR, Archicad Skrýt vybrané) – panel
// Vrstvy řídí aktivní 3D okno, Alt+H skryje výběr, Alt+I izoluje, Alt+R / Zobrazit vše vrátí. docs/STAV-3d.md.
import { expect, test, type Page } from './base.ts';
import type { Element } from '@bim-light/core';
import { model } from './helpers.ts';

const elements3d = (page: Page) => page.evaluate(() => [...window.__bim3d!.elements()].sort());

async function openScene(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov-skryti&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const els = Object.values((await model(page)).elements as unknown as Record<string, Element>);
  const of = (c: string) => els.filter((e) => e.category === c).map((e) => e.id);
  return { roofs: of('roof'), beams: of('beam'), walls: of('wall') };
}

/** Klik ve 3D na první trám ze seznamu, který jde trefit; vrací jeho id. */
async function clickBeam(page: Page, ids: string[], shift = false): Promise<string> {
  const [id, at] = await page.evaluate((list) => {
    for (const x of list) {
      const p = window.__bim3d!.hitOf(x);
      if (p) return [x, p] as const;
    }
    throw new Error('žádný trám není ve 3D vidět');
  }, ids);
  if (shift) await page.keyboard.down('Shift');
  await page.mouse.click(at.x, at.y);
  if (shift) await page.keyboard.up('Shift');
  return id;
}

test('úkol skrytí ve 3D: střecha skrytá vrstvou 3D pohledu, krov vidět; oko v panelu Vrstvy (3D) ji vrátí', async ({
  page,
}) => {
  const { roofs, beams } = await openScene(page);
  const shown = await elements3d(page);
  expect(shown.some((id) => roofs.includes(id))).toBe(false);
  expect(beams.every((id) => shown.includes(id))).toBe(true);
  // Klik do 3D okna = pracuje se ve 3D; panel Vrstvy pak mění vrstvy 3D pohledu, ne půdorys.
  const c = (await page.getByTestId('canvas-3d').boundingBox())!;
  await page.mouse.click(c.x + 8, c.y + c.height - 8);
  await page.getByTestId('tab-layers').click();
  await expect(page.getByTestId('layers-panel')).toHaveAttribute('data-target', '3d');
  await page.getByTestId('layer-Střechy').getByTestId('layer-eye').click();
  // Panel ve 3D jako v půdorysu (H1c): oko otevře nabídku stavů, „Normální“ střechu vrátí.
  await page.getByTestId('layer-Střechy').getByTestId('layer-mode-normal').click();
  await expect.poll(async () => (await elements3d(page)).some((id) => roofs.includes(id))).toBe(true);
  const plan = await page.evaluate(() => {
    const m = window.__bim!.model();
    return Object.values(m.views).map((v) => v.local.layerStates ?? {});
  });
  expect(plan.every((st) => Object.keys(st).length === 0)).toBe(true);
});

test('Revit HH / HI / HR: Alt+H skryje trám, Alt+I izoluje dva trámy, Zobrazit vše vrátí krov', async ({
  page,
}) => {
  const { beams } = await openScene(page);
  const all = await elements3d(page);
  const hidden = await clickBeam(page, beams);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().beams)).toEqual([hidden]);
  await page.keyboard.press('Alt+H');
  await expect.poll(async () => (await elements3d(page)).includes(hidden)).toBe(false);
  await expect(page.getByTestId('temp-frame')).toContainText('Dočasně skryto: 1');
  await page.getByTestId('temp-reset').click();
  await expect.poll(() => elements3d(page)).toEqual(all);
  // Izolace dvou trámů (Shift+klik přidá), Alt+I: ve 3D jen ony; titulek okna „Výběr (2)“.
  const a = await clickBeam(page, beams);
  const b = await clickBeam(
    page,
    beams.filter((x) => x !== a),
    true,
  );
  await page.keyboard.press('Alt+I');
  await expect.poll(() => elements3d(page)).toEqual([a, b].sort());
  await expect(page.getByTestId('window-3d-title')).toHaveText('3D · Výběr (2)');
  await page.keyboard.press('Alt+R');
  await expect.poll(() => elements3d(page)).toEqual(all);
});

test('F4 = izolace výběru ve 3D pohledu, Shift+F4 ji zruší; půdorys: Alt+H skryje stěnu jen v půdorysu', async ({
  page,
}) => {
  const { beams, walls } = await openScene(page);
  const all = await elements3d(page);
  const id = await clickBeam(page, beams);
  await page.keyboard.press('F4');
  await expect.poll(() => elements3d(page)).toEqual([id]);
  await expect.poll(() => page.evaluate(() => window.__bim3d!.only())).toEqual([id]);
  await page.keyboard.press('Shift+F4');
  await expect.poll(() => elements3d(page)).toEqual(all);
  // V půdorysu (klik do okna půdorysu) se skrytí týká půdorysu, 3D zůstane celé.
  await page.getByTestId('drawing-canvas').click({ position: { x: 5, y: 5 } });
  const viewId = await page.evaluate(() => window.__bim!.viewId());
  await page.evaluate(([v, w]) => window.__bim!.run('view.hideTemporary', { viewId: v, elementIds: [w] }), [
    viewId,
    walls[0]!,
  ] as const);
  await expect(page.getByTestId('window').getByTestId('temp-frame')).toBeVisible();
  await page.keyboard.press('Alt+R');
  await expect(page.getByTestId('window').getByTestId('temp-frame')).toHaveCount(0);
  expect(await elements3d(page)).toEqual(all);
});
