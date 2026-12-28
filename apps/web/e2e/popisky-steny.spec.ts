// Prohlížečové testy popisek stěn (docs/navrh-editor-popisek.md 8.1 P4, scéna popisky-steny): skupina Stěny
// v editoru, řádky a náhled, jiný typ u jedné stěny z info boxu, větev Popisky nábytku a šířky.
import { expect, test, type Page } from './base.ts';
import { clickAt, typeKind, typeSection } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';
import { openTypeEditor } from './panel-helpers.ts';

const P = 'navrh-editor-popisek P4';
const M = 'maketa-editor-popisek';

interface Label {
  elementId: string;
  typeName: string;
  from: string;
  rows: string[];
  at: { x: number; y: number };
}
const tags = (page: Page) =>
  page.evaluate(() => window.__bim!.query('label.list', { target: 'wall' })) as Promise<Label[]>;
const names = async (page: Page) => (await tags(page)).map((l) => l.typeName);

async function openLabels(page: Page, large = false) {
  if (large)
    await page.addInitScript(() =>
      localStorage.setItem('bim-light.ui', JSON.stringify({ theme: 'light', paper: 'light', size: 'large' })),
    );
  await openFlag(page, '&ukazka=popisky-steny');
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTypeEditor(page);
  await typeKind(page, 'labels');
}

test(`${P}/2 / skupina Stěny: přidaný řádek Tloušťka změní náhled i všechny kroužky`, async ({ page }) => {
  await openLabels(page);
  await expect(page.locator('.ts-list h5', { hasText: 'Stěny' })).toBeVisible();
  await page.getByTestId('window-type-label-wall-mark').click();
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', 'S1');
  await expect(page.getByTestId('label-preview-note')).toHaveText('Stojí u líce, posunout nejde');
  await typeSection(page, 'shape');
  await expect(page.getByTestId('label-size')).toHaveValue('6,25');
  // Značka u líce odkazovou čáru nemá.
  await expect(page.getByTestId('fp-sec-leader-head')).toHaveCount(0);
  await typeSection(page, 'rows');
  await page.getByTestId('label-row-new').click();
  await page.getByTestId('label-row-1-add').click();
  await page.getByTestId('label-field-thickness').click();
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', 'S1 / 300');
  await expect.poll(async () => (await tags(page))[0]!.rows).toEqual(['S1', '300']);
  await page.getByTestId('label-preview-piece').selectOption({ label: 'S2 Příčka 125 · 125 mm' });
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', 'S2 / 125');
  await page.getByTestId('type-view-vy').click();
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', 'S2 / 125');
});

test(`${P}/3 / klik na značku vybere stěnu, jiný typ jen u ní, odkaz do editoru`, async ({ page }) => {
  await openFlag(page, '&ukazka=popisky-steny');
  const first = (await tags(page))[0]!;
  await clickAt(page, first.at.x, first.at.y);
  await page.getByTestId('wall-label-pick').click();
  await page.locator('.le-pick-item', { hasText: 'Značka a tloušťka' }).click();
  await expect.poll(async () => (await names(page)).filter((n) => n === 'Značka a tloušťka')).toHaveLength(2);
  expect((await tags(page))[0]).toMatchObject({ from: 'own', rows: ['S1', '300'] });
  await page.getByTestId('wall-label-edit').click();
  await expect(page.getByTestId('type-name')).toHaveValue('Značka a tloušťka');
  // Vybraný typ je v seznamu vidět, i když leží pod okrajem.
  await expect(page.locator('.fp-type.on')).toBeInViewport({ ratio: 0.9 });
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', 'S1 / 300');
});

test(`${P}/2 a ${M} 10 / Nový typ pro Stěnu na vzorové stěně, Nastavit jako výchozí`, async ({ page }) => {
  await openFlag(page);
  await openTypeEditor(page);
  await typeKind(page, 'labels');
  await page.getByTestId('window-type-new').click();
  await page.getByTestId('label-type-new-wall').click();
  await expect(page.getByTestId('type-name')).toHaveValue(/^Nový typ/);
  await expect(page.getByTestId('label-preview-piece')).toHaveValue('sample:wall');
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', 'S1');
  await page.getByTestId('type-more').click();
  await page.getByTestId('label-type-default').click();
  await expect(page.locator('.fp-type.on')).toContainText('výchozí');
});

for (const [name, large] of [
  ['Střední', false],
  ['Velké', true],
] as const)
  test(`${P} / 1366 × 768, velikost ${name}, širší písmo: nic nepřetéká`, async ({ page }) => {
    await openLabels(page, large);
    // Písmo rozhraní v CI (Linux) je širší než Segoe UI, Verdana to ukáže i na Windows.
    await page.addStyleTag({ content: '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
    await page.getByTestId('window-type-label-wall-mark').click();
    for (const k of ['rows', 'shape', 'text']) {
      await typeSection(page, k);
      const wide = await page.evaluate(() => {
        const props = document.querySelector('.ts-sections')!.getBoundingClientRect();
        const scrolls = [...document.querySelectorAll('.type-editor-dialog *')].filter(
          (e) =>
            ['auto', 'scroll'].includes(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1,
        );
        const out = [...document.querySelectorAll('.ts-sections :is(.seg, select, .le-frame)')].filter(
          (e) => e.getBoundingClientRect().right > props.right + 0.5,
        );
        const [cap, note] = ['.le-cap:not(.right)', '.le-cap.right'].map((q) =>
          document.querySelector(q)!.getBoundingClientRect(),
        );
        const over = cap!.right > note!.left && cap!.bottom > note!.top && note!.bottom > cap!.top;
        return [...scrolls, ...out].map((e) => String(e.className)).concat(over ? ['popisky náhledu'] : []);
      });
      expect(wide, k).toEqual([]);
    }
  });
