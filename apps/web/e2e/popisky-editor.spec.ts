// Prohlížečové testy editoru popisek (docs/navrh-editor-popisek.md 8.1 P2, docs/maketa-editor-popisek.md; scéna
// popisky): řádky ze štítků, smazání používaného typu, velikosti okna, náhled a informační panel popisky.
import { expect, test, type Page } from './base.ts';
import { clickAt, run, typeKind, typeRow, typeSection } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';
import { openTypeEditor } from './panel-helpers.ts';

const P = 'navrh-editor-popisek P2';
const M = 'maketa-editor-popisek';

interface Label {
  id: string;
  elementId: string;
  typeId: string;
  rows: string[];
  leader: boolean;
  at: { x: number; y: number };
}
const labels = (page: Page) => page.evaluate(() => window.__bim!.query('label.list', {})) as Promise<Label[]>;
const types = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().display.labelTypes ?? {}));

async function openLabels(page: Page, size?: { width: number; height: number }, large = false) {
  if (large)
    await page.addInitScript(() =>
      localStorage.setItem('bim-light.ui', JSON.stringify({ theme: 'light', paper: 'light', size: 'large' })),
    );
  await openFlag(page, '&ukazka=popisky');
  if (size) await page.setViewportSize(size);
  await openTypeEditor(page);
  await typeKind(page, 'labels');
  await expect(page.getByTestId('type-name')).toHaveValue('Kolečko');
}

/** Klik na popisku kusu v půdorysu. */
async function pickLabel(page: Page, text: string) {
  const at = await page.evaluate((t) => {
    const all = window.__bim!.query('draft.list', { storeyId: window.__bim!.storeyId() }) as {
      shape: { text?: string; elbow: { x: number; y: number }; link?: object };
    }[];
    return all.find((d) => d.shape.link && d.shape.text?.startsWith(t))!.shape.elbow;
  }, text);
  await clickAt(page, at.x, at.y);
}

test(`${P} 1 / + Řádek, + Pole Šířka, text „ × “, + Pole Hloubka = stejná data jako příkaz`, async ({
  page,
}) => {
  await openLabels(page);
  await page.getByTestId('window-type-new').click();
  await page.getByTestId('label-type-new-furniture').click();
  await typeSection(page, 'rows');
  await page.getByTestId('label-row-new').click();
  await expect(page.getByTestId('label-row-1-note')).toContainText('Prázdný řádek se nekreslí');
  await page.getByTestId('label-row-1-add').click();
  await page.getByTestId('label-field-search').fill('sir');
  await page.getByTestId('label-field-width').click();
  await page.getByTestId('label-row-1-text-1').fill(' × ');
  await page.getByTestId('label-row-1-text-1').press('Enter');
  await page.getByTestId('label-row-1-add').click();
  await page.getByTestId('label-field-depth').click();
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', 'A01 / 1800 × 600');
  const [byCommand] = await run(page, 'labelType.create', {
    target: 'furniture',
    name: 'Příkazem',
    rows: ['{Označení}', '{Šířka} × {Hloubka}'],
  });
  const all = await types(page);
  const drop = ({ id: _i, name: _n, ...rest }: Record<string, unknown>) => rest;
  const mine = all.find((t) => t.name === 'Nový typ')!;
  expect(drop({ ...mine })).toEqual(drop({ ...all.find((t) => t.id === byCommand)! }));
});

test(`${P} 2 / smazání používaného typu se zeptá na náhradu a popisky ji dostanou`, async ({ page }) => {
  await openLabels(page);
  const before = (await labels(page)).filter((l) => l.typeId === 'label-furniture-circle');
  expect(before.length).toBeGreaterThan(4);
  await page.getByTestId('type-more').click();
  await page.getByTestId('label-type-delete').click();
  const dialog = page.getByTestId('label-type-delete-dialog');
  await expect(dialog).toContainText(`${before.length} popisek nábytku ve 2 pohledech`);
  await page.getByTestId('label-type-replace').click();
  await page.locator('.le-pick-item', { hasText: 'Text s čarou' }).click();
  await page.getByTestId('label-type-delete-ok').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('window-type-label-furniture-circle')).toHaveCount(0);
  const after = await labels(page);
  for (const l of before) expect(after.find((x) => x.id === l.id)?.typeId, l.id).toBe('label-furniture-text');
  // Jeden krok Zpět vrátí typ i popisky.
  await page.getByTestId('type-editor-close').click();
  await page.keyboard.press('Control+z');
  await expect
    .poll(async () => (await labels(page)).filter((l) => l.typeId === 'label-furniture-circle').length)
    .toBe(before.length);
});

for (const [name, large] of [
  ['Střední', false],
  ['Velké', true],
] as const)
  test(`${P} 3 / 1366 × 768, velikost ${name}: žádný vodorovný posuvník`, async ({ page }) => {
    await openLabels(page, { width: 1366, height: 768 }, large);
    await typeRow(page, 'Kolečko a rozměr').click();
    await typeSection(page, 'rows');
    // Klik na okraj rámečku: uprostřed je při širším písmu štítek pole a jeho bublina by zakryla další sekce.
    await page.getByTestId('label-row-1-frame').click({ position: { x: 2, y: 2 } });
    for (const k of ['rows', 'shape', 'text', 'leader']) {
      await typeSection(page, k);
      const wide = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('.type-editor-dialog *')]
          .filter((e) => {
            const over = getComputedStyle(e).overflowX;
            return ['auto', 'scroll'].includes(over) && e.scrollWidth > e.clientWidth + 1;
          })
          .map((e) => e.className),
      );
      expect(wide, k).toEqual([]);
      // Obsah sloupce vlastností nepřečnívá přes jeho okraj.
      const props = (await page.locator('.ts-sections').boundingBox())!;
      const rights = await page
        .locator('.ts-sections :is(.seg, select, .le-frame)')
        .evaluateAll((all) => all.map((e) => e.getBoundingClientRect().right));
      expect(Math.max(0, ...rights), k).toBeLessThanOrEqual(props.x + props.width);
    }
  });

test(`${M} 3 a 9 / tažení v náhledu: čára až mimo skříň, Nikdy ji vypne; model se nemění`, async ({
  page,
}) => {
  await openLabels(page);
  const drawn = page.getByTestId('label-preview-label');
  await expect(drawn).toHaveAttribute('data-leader', 'false');
  const before = await labels(page);
  const b = (await page.getByTestId('label-preview-handle').boundingBox())!;
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 60, { steps: 3 });
  // Papír je v okně s velkým náhledem větší, ven ze skříně je to dál.
  await page.mouse.move(x + 120, y + 330, { steps: 3 });
  await page.mouse.up();
  await expect(drawn).toHaveAttribute('data-leader', 'true');
  await expect(page.getByTestId('label-preview-note')).toContainText('čára se nakreslila sama');
  await typeSection(page, 'leader');
  await page.getByTestId('label-leader-off').click();
  await expect(drawn).toHaveAttribute('data-leader', 'false');
  expect((await labels(page)).map((l) => l.at)).toEqual(before.map((l) => l.at));
});

test(`${M} 5 / pořadí řádků tažením za úchop, Esc zavře jen nabídku`, async ({ page }) => {
  await openLabels(page);
  await typeRow(page, 'Rámeček a rozměry').click();
  await typeSection(page, 'rows');
  const drawn = page.getByTestId('label-preview-label');
  await expect(drawn).toHaveAttribute('data-rows', 'A01 / 1800 × 600');
  const a = (await page.getByTestId('label-row-0-grip').boundingBox())!;
  const b = (await page.getByTestId('label-row-1-grip').boundingBox())!;
  await page.mouse.move(a.x + 6, a.y + 6);
  await page.mouse.down();
  await page.mouse.move(b.x + 6, b.y + b.height + 8, { steps: 5 });
  await page.mouse.up();
  await expect(drawn).toHaveAttribute('data-rows', '1800 × 600 / A01');
  await page.getByTestId('label-row-0-add').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('label-field-search')).toHaveCount(0);
  await expect(page.getByTestId('label-row-0-grip')).toBeVisible();
});

test(`${M} 13 / informační panel: jiný typ jen tomuto kusu, Upravit typ… a návrat na střed`, async ({
  page,
}) => {
  await openFlag(page, '&ukazka=popisky');
  await pickLabel(page, 'A02');
  await expect(page.getByTestId('infobox-title')).toHaveText('Popiska');
  await expect(page.getByTestId('infobox-sub')).toHaveText('A02 Komoda');
  await page.getByTestId('label-to-center').click();
  await expect(page.getByTestId('ib-group-pop-poloha-sum')).toHaveText('na prvku · čára podle typu');
  await page.getByTestId('label-type-pick').click();
  await page.locator('.le-pick-item', { hasText: 'Kolečko a rozměr' }).click();
  await expect(page.getByTestId('ib-group-pop-typ-sum')).toHaveText('Kolečko a rozměr');
  // Kus má stejnou popisku i v pohledu (rozhodl uživatel 2026-12-22), jiných kusů se změna netýká.
  await expect
    .poll(async () => (await labels(page)).filter((l) => l.rows.includes('1200 × 450')).length)
    .toBe(2);
  expect((await labels(page)).filter((l) => l.rows[0] === 'A01').every((l) => l.rows.length === 1)).toBe(
    true,
  );
  await page.getByTestId('label-edit-type').click();
  await expect(page.getByTestId('type-name')).toHaveValue('Kolečko a rozměr');
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', 'A02 / 1200 × 450');
});
