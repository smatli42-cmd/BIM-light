// Prohlížečové testy: správa podlaží (připomínka uživatele 2026-12-01) – okno Nastavení podlaží (Archicad),
// Obsah (dvojklik přejmenuje, pravý klik otevře okno), úrovně v řezu (tažení, dvojklik). Scéna ?ukazka=podlazi.
import { expect, test, type Page } from './base.ts';
import { model, run } from './helpers.ts';
import { openSection } from './panel-helpers.ts';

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
  await openSection(page, 'contents');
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

test('správa podlaží 5: v Obsahu dvojklik přejmenuje podlaží, pravý klik › Nastavení podlaží otevře okno s ním vybraným', async ({
  page,
}) => {
  await openSection(page, 'contents');
  await page.getByTestId('open-storey-1.PP').dblclick();
  await page.getByTestId('cl-rename-input').fill('Sklep');
  await page.getByTestId('cl-rename-input').press('Enter');
  await expect(page.getByTestId('open-storey-Sklep')).toBeVisible();
  await page.getByTestId('open-storey-Podkroví').click({ button: 'right' });
  await page.getByTestId('cl-storey').click();
  await expect(page.getByTestId('storey-row-2')).toHaveAttribute('aria-selected', 'true');
  await page.getByTestId('storey-name-2').fill('Půda');
  await page.getByTestId('storey-name-2').press('Enter');
  await expect(page.getByTestId('open-storey-Půda')).toBeVisible();
});

test('správa podlaží 7 / úrovně 2026-12-19: modrá značka – název táhne úroveň, šipka konec, klik na výšku, dvojklik přejmenuje', async ({
  page,
}) => {
  await openSection(page, 'contents');
  await page.getByTestId('open-section-Řez A').click();
  const c = page.getByTestId('section-canvas');
  await expect(c).toHaveAttribute('data-view', /"s"/);
  const level = () =>
    page.evaluate(() => {
      const m = window.__bim!.model();
      const sec = Object.values(m.sections).find((s) => s.name === 'Řez A')!;
      const attic = Object.values(m.storeys).find((s) => s.name === 'Podkroví' || s.name === 'Půda')!;
      const rows = window.__bim!.query('section.storeyLevels', { sectionId: sec.id }) as {
        storeyId: string;
        z: number;
        x0: number;
      }[];
      return rows.find((r) => r.storeyId === attic.id)!;
    });
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  // Levá značka: hrot šipky na konci čáry, odkazová čára 12 px šikmo vlevo nahoru, nad ní výška a název.
  const tip = (l: { x0: number; z: number }) => ({
    x: box.x + v.ox + l.x0 * v.s,
    y: box.y + v.oy - l.z * v.s,
  });
  const drag = async (from: { x: number; y: number }, dx: number, dy: number) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + dx, from.y + dy, { steps: 5 });
    await page.mouse.up();
  };
  const lv = await level();
  let t = tip(lv);
  await drag({ x: t.x - 20, y: t.y - 34 }, 0, -30);
  const z = (await level()).z;
  expect(z).toBeGreaterThan(3000);
  expect(z % 10).toBe(0);
  t = tip(await level());
  await drag(t, 40, 0);
  const x0 = (await level()).x0;
  expect(x0).toBeGreaterThan(lv.x0);
  expect(Math.abs(x0 % 10)).toBe(0);
  expect((await model(page)).storeys[lv.storeyId]!.elevation).toBe(z);
  t = tip(await level());
  page.once('dialog', (d) => void d.accept('3300'));
  await page.mouse.click(t.x - 20, t.y - 19);
  await expect.poll(async () => (await model(page)).storeys[lv.storeyId]!.elevation).toBe(3300);
  t = tip(await level());
  page.once('dialog', (d) => void d.accept('Půda'));
  await page.mouse.dblclick(t.x - 20, t.y - 34);
  await expect.poll(async () => (await model(page)).storeys[lv.storeyId]!.name).toBe('Půda');
  await run(page, 'storey.update', { storeyId: lv.storeyId, elevation: 3000 });
});
