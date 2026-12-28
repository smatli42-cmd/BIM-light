// Prohlížečové testy popisek oken a dveří (docs/navrh-editor-popisek.md 8.1 P3, docs/maketa-editor-popisek.md 8
// až 10; scéna popisky-okna): výchozí typ, jiný typ u jednoho kusu, řádky v editoru, náhled a šířky.
import { expect, test, type Page } from './base.ts';
import { clickAt, typeKind, typeRow as rowOf, typeSection } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';
import { openTypeEditor } from './panel-helpers.ts';

const P = 'navrh-editor-popisek P3';
const M = 'maketa-editor-popisek';

interface Label {
  elementId: string;
  target: string;
  place: string;
  typeName: string;
  from: string;
  rows: string[];
  at: { x: number; y: number };
}
const labels = (page: Page, target: string) =>
  page.evaluate((t) => window.__bim!.query('label.list', { target: t }), target) as Promise<Label[]>;
const typeRow = (page: Page, id: string) => page.getByTestId(`window-type-${id}`);

async function openLabels(page: Page, large = false) {
  if (large)
    await page.addInitScript(() =>
      localStorage.setItem('bim-light.ui', JSON.stringify({ theme: 'light', paper: 'light', size: 'large' })),
    );
  await openFlag(page, '&ukazka=popisky-okna');
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTypeEditor(page);
  await typeKind(page, 'labels');
}

test(`${P}/3 a ${M} 8 / výchozí typ okna z Další: všechna okna bez vlastního typu ho dostanou`, async ({
  page,
}) => {
  await openLabels(page);
  await typeRow(page, 'label-window-circle').click();
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', 'O01');
  await expect(page.getByTestId('label-preview-note')).toHaveText('Kolečko leží mimo okno, proto má čáru');
  await rowOf(page, 'Rámeček s rozměrem').click();
  await page.getByTestId('type-more').click();
  await page.getByTestId('label-type-default').click();
  await expect
    .poll(async () => (await labels(page, 'window')).map((l) => l.typeName))
    .toEqual(Array(4).fill('Rámeček s rozměrem'));
  await expect(page.getByTestId('type-use')).toContainText('4 popisky');
  await page.getByTestId('label-impact-open').click();
  await expect(page.getByTestId('label-impact-list').locator('li')).toHaveCount(1);
});

test(`${P}/2 / řádky dveří v editoru: Označení a pod čarou Průchod / Výška otvoru`, async ({ page }) => {
  await openLabels(page);
  await typeRow(page, 'label-door-size').click();
  await expect(page.getByTestId('label-preview-note')).toHaveText('Stojí v ose dveří, posunout nejde');
  await expect(page.getByTestId('fp-sec-leader-head')).toHaveCount(0);
  await page.getByTestId('label-preview-piece').selectOption({ label: 'D02 Dveře · 800 × 1970' });
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', '800 / 1 970');
  await typeSection(page, 'rows');
  await page.getByTestId('label-row-1-add').click();
  await page.getByTestId('label-field-tag').click();
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', '800 / 1 970 D02');
  // Tisíce bez mezery: volba v kartě pole.
  await page.getByTestId('label-row-1').getByText('Výška otvoru').click();
  await page.getByTestId('label-part-thousands-none').click();
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', '800 / 1970 D02');
});

test(`${P} / info box: jiný typ jen jednomu oknu, u dveří každé místo zvlášť, odkaz do editoru`, async ({
  page,
}) => {
  await openFlag(page, '&ukazka=popisky-okna');
  const o1 = (await labels(page, 'window')).find((l) => l.rows[0] === 'O01')!;
  await clickAt(page, o1.at.x, o1.at.y);
  await page.getByTestId('fp-sec-tag-head').click();
  await page.getByTestId('opening-label-pick-window.tag').click();
  await page.locator('.le-pick-item', { hasText: 'Rámeček s rozměrem' }).click();
  await expect
    .poll(async () => (await labels(page, 'window')).map((l) => [l.typeName, l.from].join(' ')))
    .toEqual(['Rámeček s rozměrem own', 'Rámeček s rozměrem own', 'Kolečko default', 'Kolečko default']);
  await page.getByTestId('opening-label-leader').selectOption('off');
  await page.getByTestId('opening-label-edit-window.tag').click();
  await expect(page.getByTestId('type-name')).toHaveValue('Rámeček s rozměrem');
  await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', 'O01 / 1 500 × 1 500');
});

test(`${P} / Nastavení zobrazení: Popiska okna › Upravit typ… otevře editor nahoře`, async ({ page }) => {
  await openFlag(page, '&ukazka=popisky-okna');
  await page.getByTestId('view-more').click();
  await page.getByTestId('display-settings-open').click();
  await page
    .getByTestId('display-settings-dialog')
    .getByRole('button', { name: 'Dveře', exact: true })
    .click();
  await page.getByTestId('ds-cell-door.tag-Projekt').click();
  await expect(page.getByTestId('ds-label-type')).toContainText('Kolečko');
  await page.getByTestId('ds-label-edit').click();
  await expect(page.getByTestId('type-name')).toHaveValue('Kolečko');
  // Klik projde, jen když editor nic nezakrývá.
  await page.getByTestId('window-type-label-door-size').click();
  await expect(page.getByTestId('type-name')).toHaveValue('Šířka / výška');
});

test(`${M} 10 / Nový typ pro Okno a Dveře, náhled na vzorovém kusu bez prvku v projektu`, async ({
  page,
}) => {
  await openFlag(page);
  await openTypeEditor(page);
  await typeKind(page, 'labels');
  for (const [target, mark] of [
    ['window', 'O01'],
    ['door', 'D01'],
  ] as const) {
    await page.getByTestId('window-type-new').click();
    await page.getByTestId(`label-type-new-${target}`).click();
    await expect(page.getByTestId('type-name')).toHaveValue(/^Nový typ/);
    await expect(page.getByTestId('label-preview-label')).toHaveAttribute('data-rows', mark);
    await expect(page.getByTestId('label-preview-piece')).toHaveValue(`sample:${target}`);
  }
});

for (const [name, large] of [
  ['Střední', false],
  ['Velké', true],
] as const)
  test(`${P} / 1366 × 768, velikost ${name}, širší písmo: nic nepřetéká`, async ({ page }) => {
    await openLabels(page, large);
    // Písmo rozhraní v CI (Linux) je širší než Segoe UI, Verdana to ukáže i na Windows.
    await page.addStyleTag({ content: '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
    for (const id of ['label-window-circle', 'label-door-size', 'label-door-circle']) {
      await typeRow(page, id).click();
      for (const k of ['rows', 'shape', 'text', 'leader']) {
        // Popiska v ose dveří odkazovou čáru nemá.
        if (k === 'leader' && id === 'label-door-size') continue;
        await typeSection(page, k);
        const wide = await page.evaluate(() => {
          const props = document.querySelector('.ts-sections')!.getBoundingClientRect();
          const scrolls = [...document.querySelectorAll('.type-editor-dialog *')].filter(
            (e) =>
              ['auto', 'scroll'].includes(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1,
          );
          const out = [...document.querySelectorAll('.ts-sections :is(.seg, select, .le-frame)')]
            .filter((e) => e.getBoundingClientRect().right > props.right + 0.5)
            .map((e) => e.className);
          return [...scrolls.map((e) => e.className), ...out];
        });
        expect(wide, `${id} ${k}`).toEqual([]);
      }
    }
  });
