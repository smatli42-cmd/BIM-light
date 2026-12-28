// Prohlížečové testy základů Z1 (docs/navrh-zaklady.md, maketa N1–N3 a T1): nástroj Pas, okno
// Založit pod stěnami, info box pasu, půdorys základů s kótou a na výkrese, 3D Jen základy. Data jsou vymyšlená.
import { readFileSync } from 'node:fs';
import { openPdf, readLayers } from '../../../packages/mcp/src/pdf/read.ts';
import { expect, test, type Page } from './base.ts';
import { clickAt, model, moveTo, px, selection } from './helpers.ts';
import { openSection, panelClosed } from './panel-helpers.ts';

const N = 'navrh-zaklady Z1';
/** Snímky pro porovnání s maketou: SNIMKY=<složka> npx playwright test … zaklady. */
const SHOTS = process.env['SNIMKY'];
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

async function start(page: Page, sample: string) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`./?ukazka=${sample}`);
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 5, undefined, {
    timeout: 30_000,
  });
}

/** Západní pas v souřadnicích řezu A (osa −165, čára začíná na −1500). */
const SECTION_X = -165 + 1500;

const footings = async (page: Page) => Object.values((await model(page)).footings);

/** Zapne nástroj Pas z rodiny Základy v paletě. */
async function startTool(page: Page) {
  await page.getByTestId('pal-foundation').click();
  await page.getByTestId('tool-footing').click();
}

/** Otevře půdorys základů z Obsahu. */
async function openPlan(page: Page) {
  await openSection(page, 'contents');
  await page.getByRole('tab', { name: 'Pohledy' }).click();
  await page.locator('[data-testid="saved-view"][data-name="Základy"]').click();
  await expect(page.getByTestId('window').getByText('Půdorys základů · pod 1.NP')).toBeVisible();
  await panelClosed(page);
}

test(`${N} / 5: nástroj Pas – bublina se stěnou a délkou, klik založí, Tab přepne typ, Zpět vrátí`, async ({
  page,
}) => {
  await start(page, 'zaklady-dum');
  await startTool(page);
  await moveTo(page, 5000, 4465);
  await expect(page.getByTestId('tool-bubble')).toContainText('Nosná zeď 330');
  await expect(page.getByTestId('tool-bubble')).toContainText(/pas Z1, délka osy 11\s130 mm/);
  await shot(page, 'N1-program');
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('footing-new-type').locator('option:checked')).toContainText('Pas 400');
  await page.keyboard.press('Shift+Tab');
  await clickAt(page, 5000, 4465);
  expect(await footings(page)).toHaveLength(1);
  await expect(page.getByText('Pas Z1 je v půdorysu základů.')).toBeVisible();
  // Podruhé pod touž stěnou nejde.
  await expect(page.getByTestId('tool-bubble')).toContainText('základ už má');
  await page.keyboard.press('Control+z');
  expect(await footings(page)).toHaveLength(0);
});

test(`${N} / 1: Založit pod stěnami – 5 pasů a deska, 14,78 m³, příčky odškrtnuté, jeden krok Zpět`, async ({
  page,
}) => {
  await start(page, 'zaklady-dum');
  await startTool(page);
  await page.getByTestId('footing-under-walls').click();
  const dlg = page.getByTestId('under-walls');
  await expect(dlg).toContainText('1.NP · 5 nosných stěn bez základu');
  await expect(dlg.getByTestId('under-walls-row')).toHaveCount(6);
  await expect(dlg.getByTestId('under-walls-row').last()).toContainText('Příčka 1356 stěnstojí na desce');
  await expect(dlg.getByTestId('under-walls-summary')).toHaveText(
    'Vznikne 5 pasů a deska. Beton pasů 14,78 m³. Jeden krok Zpět.',
  );
  await dlg.getByTestId('under-walls-row').nth(4).hover();
  await shot(page, 'N2-program');
  // Výběr klikáním v půdorysu: příčka se přidá a zase ubere.
  await dlg.getByTestId('under-walls-pick').click();
  await clickAt(page, 3357, 6500);
  await expect(dlg.getByTestId('under-walls-summary')).toContainText('Vznikne 6 pasů');
  await clickAt(page, 3357, 6500);
  await page.keyboard.press('Escape');
  await expect(dlg.getByTestId('under-walls-summary')).toContainText('Vznikne 5 pasů');
  await dlg.getByTestId('under-walls-create').click();
  await expect(dlg).toHaveCount(0);
  expect(await footings(page)).toHaveLength(5);
  // Po založení je otevřený půdorys základů.
  await expect(page.getByTestId('window').getByText('Půdorys základů · pod 1.NP')).toBeVisible();
  await panelClosed(page);
  await page.keyboard.press('Control+z');
  expect(await footings(page)).toHaveLength(0);
});

test(`${N} / 3: info box pasu – vazba, výšky, výsledek; ruční úprava jde zrušit`, async ({ page }) => {
  await start(page, 'zaklady');
  await openPlan(page);
  await clickAt(page, -165, 2500);
  expect((await selection(page)).kinds).toMatchObject({ footingIds: [expect.any(String)] });
  await expect(page.getByTestId('footing-host')).toHaveText('západní 465');
  await expect(page.getByTestId('footing-follow')).toBeChecked();
  await expect(page.getByTestId('footing-ends')).toHaveValue('roh');
  await expect(page.getByTestId('footing-length')).toHaveText(/^8\s230 mm$/);
  await expect(page.getByTestId('footing-concrete')).toHaveText('2,47 m³');
  await expect(page.getByTestId('footing-formwork')).toHaveText('4,12 m²');
  await expect(page.getByTestId('footing-depth')).toHaveText(/^1\s000 mm$/);
  await shot(page, 'N3-program');
  await page.getByTestId('footing-info').getByRole('button', { name: 'Smazat' }).scrollIntoViewIfNeeded();
  await shot(page, 'N3-program-dole');
  const bottom = page.getByTestId('footing-bottom');
  await bottom.fill('−1550');
  await bottom.press('Enter');
  await expect(page.getByTestId('footing-depth')).toHaveText(/^1\s250 mm$/);
  await page.getByTestId('footing-reset').click();
  await expect(page.getByTestId('footing-bottom')).toHaveValue('−1300');
});

test(`${N} / 2: pas jde okótovat v půdorysu základů a posun stěny ho posune`, async ({ page }) => {
  await start(page, 'zaklady');
  await openPlan(page);
  // Kóta šířky západního pasu (600) nástrojem Kóta.
  await page.keyboard.press('d');
  await clickAt(page, -465, 2500);
  await clickAt(page, 135, 2500);
  // Umístění mimo pas (uvnitř by se chytla jeho osa a přibyla další kóta řetězu).
  await clickAt(page, 1500, 1500);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect.poll(async () => Object.keys((await model(page)).dimensions).length).toBe(1);
  await shot(page, 'pudorys-zakladu-kota');
  const outline = () => page.evaluate(() => JSON.stringify(window.__bim!.query('foundation.outline', {})));
  const before = await outline();
  await page.evaluate(() => {
    const h = window.__bim!;
    const wall = Object.values(h.model().elements).find(
      (e) => e.category === 'wall' && 'path' in e && JSON.stringify(e.path).includes('"y":4300'),
    );
    if (wall) h.run('selection.move', { wallIds: [wall.id], vector: { x: 0, y: 500, z: 0 } });
  });
  expect(await outline()).not.toBe(before);
});

test(`${N} / 6: půdorys základů jde na výkres a do PDF`, async ({ page }) => {
  await start(page, 'zaklady');
  await page.evaluate(() => {
    const h = window.__bim!;
    const plan = Object.values(h.model().views).find((v) => v.kind === 'foundation')!;
    h.run('sheet.place', { source: { kind: 'view', id: plan.id } });
  });
  await page.getByTestId('project-menu').click();
  await page.getByTestId('export-pdf').click();
  const download = page.waitForEvent('download', { timeout: 60_000 });
  await page.getByTestId('pdf-run').first().click();
  const doc = await openPdf(new Uint8Array(readFileSync(await (await download).path())));
  const layers = [...(await readLayers(doc)).values()].map((l) => l.name);
  expect(doc.numPages).toBe(1);
  expect(layers).toContain('Základy');
  if (SHOTS) await (await download).saveAs(`${SHOTS}/V1-program.pdf`);
});

test(`${N} / T1: 3D Jen základy – součty, klik vybere pas`, async ({ page }) => {
  await start(page, 'zaklady');
  await openSection(page, 'contents');
  await page.getByTestId('open-3d-3D').click();
  await panelClosed(page);
  await page.getByTestId('ib-storeys-3d').selectOption('foundation');
  await expect(page.getByTestId('foundation-Pasy Z1')).toHaveText('14,78 m³');
  await expect(page.getByTestId('foundation-Ztracené bednění')).toHaveText('24,78 m²');
  await expect(page.getByTestId('foundation-Deska ZD1')).toHaveText('14,62 m³');
  await expect(page.getByText('3D · Základy a deska')).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page, 'T1-program');
  await page.getByTestId('ib-storeys-3d').selectOption('all');
  await expect(page.getByTestId('foundation-Pasy Z1')).toHaveCount(0);
});

test(`${N} / 7: řez obvodem – klik v řezu vybere pas`, async ({ page }) => {
  await start(page, 'zaklady');
  await openSection(page, 'contents');
  await page.getByTestId('open-section-Řez A').click();
  await panelClosed(page);
  await expect(page.getByText('Řez · Řez A · 1:20')).toBeVisible();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
  // Přiblížení na patu západní stěny kolečkem; bod leží 0,2 m nad základovou spárou v betonu pasu.
  // Řez jde od x = −1500, vodorovná osa řezu je vzdálenost od začátku čáry.
  const at = async () => {
    const c = page.getByTestId('section-canvas');
    const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as {
      s: number;
      ox: number;
      oy: number;
    };
    const b = (await c.boundingBox())!;
    return { x: b.x + v.ox + SECTION_X * v.s, y: b.y + v.oy + 1100 * v.s };
  };
  for (let i = 0; i < 9; i++) {
    const p = await at();
    await page.mouse.move(p.x, p.y);
    await page.mouse.wheel(0, -120);
    await page.waitForTimeout(80);
  }
  await page.mouse.move(900, 640);
  await page.waitForTimeout(300);
  await shot(page, 'R1-program');
  const p = await at();
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId('footing-host')).toHaveText('západní 465');
});

test(`${N} / 1: i v úzkém okně prohlížeče vyplní půdorys základů po založení plochu`, async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await start(page, 'zaklady-dum');
  await startTool(page);
  await page.getByTestId('footing-under-walls').click();
  await page.getByTestId('under-walls').getByRole('button', { name: 'Založit', exact: true }).click();
  await expect(page.getByTestId('window').getByText('Půdorys základů · pod 1.NP')).toBeVisible();
  await panelClosed(page);
  const part = await page.evaluate(() => {
    const b = window.__bim!;
    const c = document.querySelector('[data-testid="drawing-canvas"]')!.getBoundingClientRect();
    return (b.toPage(11265, 0).x - b.toPage(-465, 0).x) / c.width;
  });
  expect(part).toBeGreaterThan(0.6);
});

test(`${N}: celý postup bez chyb v konzoli`, async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page, 'zaklady');
  await openPlan(page);
  const p = await px(page, -165, 2500);
  await page.mouse.click(p.x, p.y);
  await page.keyboard.press('Delete');
  expect(await footings(page)).toHaveLength(4);
  expect(errors).toEqual([]);
});

test('fronta R1225-1: okno u stěny přes stávající předem řekne, že pas nedostane, a proč', async ({
  page,
}) => {
  await start(page, 'zaklady');
  await page.evaluate(() => {
    const h = window.__bim!;
    const w = Object.values(h.model().elements).find((e) => e.category === 'wall') as unknown as {
      storeyId: string;
      typeId: string;
    };
    const at = { storeyId: w.storeyId, typeId: w.typeId, a: { x: 0, y: 0 } };
    h.run('wall.rectangle', { ...at, b: { x: 5000, y: 4000 } });
  });
  await startTool(page);
  await page.getByTestId('footing-under-walls').click();
  const dlg = page.getByTestId('under-walls');
  await expect(dlg.getByTestId('under-walls-skipped')).toHaveCount(2);
  await expect(dlg.getByTestId('under-walls-skipped').first()).toHaveText(
    'Pas nedostane: celý by ležel v jiném základu.',
  );
  await expect(dlg.getByTestId('under-walls-summary')).toContainText('Vzniknou 2 pasy');
  await shot(page, 'okno-preskocena-stena');
  // Zůstanou-li zaškrtnuté jen přeskočené, okno řekne totéž místo hlášky o výškách.
  const rows = dlg.getByTestId('under-walls-row');
  for (const row of await rows.all())
    if (
      !(await row.getByTestId('under-walls-skipped').count()) &&
      (await row.getByRole('checkbox').isChecked())
    )
      await row.getByRole('checkbox').uncheck();
  await expect(dlg.getByTestId('under-walls-why')).toContainText('celý by ležel v jiném základu');
  await expect(dlg.getByTestId('under-walls-create')).toBeDisabled();
});
