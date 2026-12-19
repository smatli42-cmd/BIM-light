// Prohlížečové testy: správa podlaží (připomínka uživatele 2026-12-01) – okno Nastavení podlaží (Archicad),
// Obsah (dvojklik přejmenuje, pravý klik otevře okno), úrovně v řezu (tažení, dvojklik). Scéna ?ukazka=podlazi.
import { expect, test, type Page } from './base.ts';
import { model, run } from './helpers.ts';

const names = async (page: Page) =>
  page.evaluate(() =>
    (window.__bim!.query('storey.list', {}) as { name: string; elevation: number }[]).map(
      (r) => `${r.name} ${r.elevation}`,
    ),
  );

test.beforeEach(async ({ page }) => {
  await page.goto('./?ukazka=podlazi');
  await expect(page.getByTestId('appbar')).toContainText('Správa podlaží');
});

test('správa podlaží 1: Nastavení ▸ Nastavení podlaží – Vložit nad 1.NP posune Podkroví, Vložit pod 1.PP přidá 2.PP', async ({
  page,
}) => {
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-storeys').click();
  const dlg = page.getByTestId('storey-settings');
  await expect(dlg.locator('tbody tr')).toHaveCount(3);
  await expect(page.getByTestId('storey-bpv-1')).toHaveText('245,500');
  await page.getByTestId('storey-row-1').click();
  await page.getByTestId('storey-insert-above').click();
  expect(await names(page)).toEqual(['1.PP -2700', '1.NP 0', '2.NP 3000', 'Podkroví 6000']);
  await page.getByTestId('storey-row-0').click();
  await page.getByTestId('storey-insert-below').click();
  expect((await names(page))[0]).toBe('2.PP -5400');
  await page.keyboard.press('Control+z');
  await page.getByTestId('storey-settings-done').click();
  await expect(dlg).toHaveCount(0);
});

test('správa podlaží 6: Duplikovat 1.NP zkopíruje stěny, okno a místnost; Smazat prázdné vrátí stav', async ({
  page,
}) => {
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('storeys-settings').click();
  await page.getByTestId('storey-row-1').click();
  await page.getByTestId('storey-duplicate').click();
  const m = await model(page);
  const dup = Object.values(m.storeys).find((s) => s.name === '2.NP')!;
  expect(Object.values(m.elements).filter((e) => e.storeyId === dup.id)).toHaveLength(4);
  expect(Object.values(m.rooms).filter((r) => r.storeyId === dup.id)).toHaveLength(1);
  expect(Object.values(m.openings).filter((o) => o.storeyId === dup.id)).toHaveLength(1);
  await page.getByTestId('storey-insert-above').click();
  await expect(page.getByTestId('storey-name-3')).toHaveValue('3.NP');
  await page.getByTestId('storey-delete').click();
  expect(await names(page)).toEqual(['1.PP -2700', '1.NP 0', '2.NP 3000', 'Podkroví 6000']);
});

test('správa podlaží 5: v Obsahu dvojklik přejmenuje podlaží, pravý klik otevře okno s ním vybraným', async ({
  page,
}) => {
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('open-storey-1.PP').dblclick();
  await page.getByTestId('rename-storey').fill('Sklep');
  await page.getByTestId('rename-storey').press('Enter');
  await expect(page.getByTestId('open-storey-Sklep')).toBeVisible();
  await page.getByTestId('open-storey-Podkroví').click({ button: 'right' });
  await expect(page.getByTestId('storey-row-2')).toHaveAttribute('aria-selected', 'true');
  await page.getByTestId('storey-name-2').fill('Půda');
  await page.getByTestId('storey-name-2').press('Enter');
  await expect(page.getByTestId('open-storey-Půda')).toBeVisible();
});

test('správa podlaží 7: v řezu tažení praporku úrovně posune podlaží, dvojklik ho přejmenuje', async ({
  page,
}) => {
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('open-section-Řez A').click();
  const c = page.getByTestId('section-canvas');
  await expect(c).toHaveAttribute('data-view', /"s"/);
  const lv = await page.evaluate(() => {
    const m = window.__bim!.model();
    const sec = Object.values(m.sections).find((s) => s.name === 'Řez A')!;
    const attic = Object.values(m.storeys).find((s) => s.name === 'Podkroví')!;
    const rows = window.__bim!.query('section.storeyLevels', { sectionId: sec.id }) as {
      storeyId: string;
      z: number;
      x0: number;
    }[];
    return { ...rows.find((r) => r.storeyId === attic.id)!, scale: sec.scale };
  });
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  const sx = box.x + v.ox + (lv.x0 + 9 * lv.scale) * v.s;
  const sy = box.y + v.oy - lv.z * v.s;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx, sy - 100, { steps: 5 });
  await page.mouse.up();
  const z = await page.evaluate((id) => window.__bim!.model().storeys[id]!.elevation, lv.storeyId);
  expect(z).toBeGreaterThan(3000);
  expect(z % 10).toBe(0);
  page.once('dialog', (d) => void d.accept('Půda'));
  const y2 = box.y + v.oy - z * v.s;
  await page.mouse.dblclick(sx, y2);
  await expect.poll(async () => (await model(page)).storeys[lv.storeyId]!.name).toBe('Půda');
  await run(page, 'storey.update', { storeyId: lv.storeyId, elevation: 3000 });
});

test('úrovně 2026-12-19: v řezu značka i vpravo – klik na výšku dá přepsat úroveň podlaží', async ({
  page,
}) => {
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('open-section-Řez A').click();
  const c = page.getByTestId('section-canvas');
  await expect(c).toHaveAttribute('data-view', /"s"/);
  const mk = await page.evaluate(() => {
    const m = window.__bim!.model();
    const sec = Object.values(m.sections).find((s) => s.name === 'Řez A')!;
    const attic = Object.values(m.storeys).find((s) => s.name === 'Podkroví')!;
    type Mark = { side: string; x: number; valueY: number; name: string; value: string };
    const rows = window.__bim!.query('section.storeyLevels', { sectionId: sec.id }) as {
      storeyId: string;
      marks: Mark[];
    }[];
    const row = rows.find((r) => r.storeyId === attic.id)!;
    return {
      id: attic.id,
      sides: row.marks.map((x) => x.side),
      right: row.marks.find((x) => x.side === 'right')!,
    };
  });
  expect(mk.sides).toEqual(['left', 'right']);
  expect([mk.right.name, mk.right.value]).toEqual(['Podkroví', '+3,000']);
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  // Text vpravo roste od praporku doprava: klik kousek za jeho začátek na řádku výšky.
  const sx = box.x + v.ox + mk.right.x * v.s + 8;
  const sy = box.y + v.oy - mk.right.valueY * v.s;
  page.once('dialog', (d) => void d.accept('3300'));
  await page.mouse.click(sx, sy);
  await expect.poll(async () => (await model(page)).storeys[mk.id]!.elevation).toBe(3300);
  await run(page, 'storey.update', { storeyId: mk.id, elevation: 3000 });
});
