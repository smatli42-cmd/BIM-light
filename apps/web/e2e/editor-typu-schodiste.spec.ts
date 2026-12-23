// Editor typů – Schodiště a Vikýře (docs/maketa-editor-typu-ostatni.md 2.6 a 2.7, scéna editor-typu-schodiste):
// díly jako vrstvy, náhled, kóty, karty typů stěn a střechy s návratem. Změny jdou příkazy jádra.
import type { DormerType, StairType } from '@bim-light/core';
import { expect, test, type Page } from './base.ts';
import { typeKind } from './helpers.ts';

const M = 'maketa-editor-typu-ostatni';
const SCENE = './?ukazka=editor-typu-schodiste';

const typeOf = <T>(page: Page, kind: 'stairTypes' | 'dormerTypes', mark: string) =>
  page.evaluate(
    ([k, mk]) =>
      (Object.values(window.__bim!.model()[k]) as { mark: string }[]).find((t) => t.mark === mk) ?? null,
    [kind, mark] as const,
  ) as Promise<T | null>;
const stair = (page: Page, mark: string) => typeOf<StairType>(page, 'stairTypes', mark);
const dormer = (page: Page, mark: string) => typeOf<DormerType>(page, 'dormerTypes', mark);
const part = async (page: Page, mark: string, kind: string) =>
  (await stair(page, mark))?.assembly?.parts.find((p) => p.kind === kind);

async function open(page: Page, kind: string, mark: string, size = { width: 1600, height: 1000 }) {
  await page.setViewportSize(size);
  await page.goto(`${SCENE}&flags=editor-typu-schodiste`);
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-types').click();
  await typeKind(page, kind);
  await page.getByTestId(`window-type-${mark}`).click();
}
const id = (page: Page, testid: string) => page.getByTestId(testid);
async function section(page: Page, name: string) {
  const head = id(page, `fp-sec-${name}-head`);
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
}
async function fill(page: Page, testid: string, v: string) {
  await id(page, testid).fill(v);
  await id(page, testid).press('Enter');
}
const undo = (page: Page) => page.keyboard.press('Control+z');
const view = (page: Page) => expect(id(page, 'type-preview'));

test(`${M} / 2.6: díly schodiště – řádek, podrobnosti, kóta v náhledu, Zpět po kroku`, async ({ page }) => {
  await open(page, 'stairs', 'SCH1');
  await section(page, 'parts');
  await id(page, 'part-name-tread').click();
  await view(page).toHaveAttribute('data-view', 'st');
  const nosing = (await part(page, 'SCH1', 'tread')) as { nosing: number };
  await fill(page, 'stair-part-tread-nosing', String(nosing.nosing + 10));
  expect(await part(page, 'SCH1', 'tread')).toMatchObject({ nosing: nosing.nosing + 10 });
  await page.locator('.ts-stage .d[data-d~="nose"] text').first().click({ force: true });
  await id(page, 'type-dim-edit').fill('15');
  await id(page, 'type-dim-edit').press('Enter');
  expect(await part(page, 'SCH1', 'tread')).toMatchObject({ nosing: 15 });
  await undo(page);
  await undo(page);
  expect(await part(page, 'SCH1', 'tread')).toMatchObject(nosing);
  // Klik na díl v náhledu otevře jeho řádek.
  await id(page, 'type-view-re').click();
  await id(page, 'part-name-body').click();
  await expect(id(page, 'stair-part-body-bottom-stepped')).toBeVisible();
  await id(page, 'stair-part-body-bottom-stepped').click();
  expect(await part(page, 'SCH1', 'body')).toMatchObject({ bottom: 'stepped' });
});

test(`${M} / 2.6: typ bez skladby má díly konstrukce; Rozložit na díly je jeden krok`, async ({ page }) => {
  await open(page, 'stairs', 'SCH2');
  await section(page, 'parts');
  const before = await stair(page, 'SCH2');
  expect(before?.assembly ?? null).toBeNull();
  await expect(id(page, 'part-list')).toContainText('Podesta');
  await id(page, 'part-split').click();
  expect((await stair(page, 'SCH2'))?.assembly?.parts.length).toBeGreaterThan(1);
  await undo(page);
  expect(await stair(page, 'SCH2')).toEqual(before);
  await id(page, 'stair-structure-stringers').click();
  expect((await stair(page, 'SCH2'))?.structure).toBe('stringers');
});

test(`${M} / 2.6: uložení, stupně a kresba v půdorysu přepnou náhled a zapíšou typ`, async ({ page }) => {
  await open(page, 'stairs', 'SCH1');
  await section(page, 'ends');
  await id(page, 'stair-end-body-foot-shape-notch').click();
  await view(page).toHaveAttribute('data-view', 're');
  expect(await part(page, 'SCH1', 'body')).toMatchObject({ foot: { shape: 'notch' } });
  await section(page, 'rules');
  await view(page).toHaveAttribute('data-view', 'st');
  await fill(page, 'stair-type-riser-max', '165');
  await section(page, 'plan');
  await view(page).toHaveAttribute('data-view', 'pl');
  await id(page, 'stair-type-cut-line-none').click();
  // Úhel dělí plnou a čerchovanou část i bez čáry řezu.
  await expect(id(page, 'stair-type-angle')).toBeVisible();
  expect(await stair(page, 'SCH1')).toMatchObject({ riserMax: 165, plan: { cutLine: 'none' } });
});

test(`${M} / 2.7: vikýř – klik na obrázek otevře typ stěny, Zpět na vikýř se vrátí`, async ({ page }) => {
  await open(page, 'dormers', 'VK1');
  await section(page, 'walls');
  const t = (await dormer(page, 'VK1'))!;
  await id(page, 'dormer-front').hover();
  await view(page).toHaveAttribute('data-view', 're');
  await id(page, 'dormer-front-open').click();
  await expect(id(page, 'type-kind-walls')).toHaveAttribute('aria-selected', 'true');
  await expect(id(page, 'fp-sec-layers-head')).toBeVisible();
  await id(page, 'type-back').click();
  await expect(id(page, 'type-mark')).toHaveValue('VK1');
  await expect(id(page, 'type-back')).toHaveCount(0);
  // Název karty nabídne jiný typ.
  await id(page, 'dormer-front-pick').click();
  await id(page, 'dormer-front-S1').click();
  expect((await dormer(page, 'VK1'))?.frontWallTypeId).not.toBe(t.frontWallTypeId);
  await section(page, 'roof');
  await id(page, 'dormer-roof-own').getByText('jako hlavní').click();
  expect((await dormer(page, 'VK1'))?.roofTypeId).toBeNull();
  await undo(page);
  await undo(page);
  expect(await dormer(page, 'VK1')).toEqual(t);
  await section(page, 'shape');
  await expect(id(page, 'dormer-shape-gable')).toBeDisabled();
});

test(`${M} / 1: Vybrat kusy vybere vikýře v modelu, kopie se přiřadí vybraným`, async ({ page }) => {
  await open(page, 'dormers', 'VK1');
  await id(page, 'type-pick').click();
  await id(page, 'type-copy').click();
  await expect(id(page, 'type-copy-assign')).toContainText('vybraným kusům (2)');
  await id(page, 'type-copy-create').click();
  const used = (mark: string) =>
    page.evaluate((mk) => {
      const m = window.__bim!.model();
      return Object.values(m.dormers).filter((d) => m.dormerTypes[d.settings.typeId]?.mark === mk).length;
    }, mark);
  expect([await used('VK1'), await used('VK3')]).toEqual([0, 2]);
  await undo(page);
  expect(await used('VK1')).toBe(2);
});

test(`${M} / 1: Nový ▾, náhrada při mazání a kopie; bez přepínače dnešní formulář`, async ({ page }) => {
  await open(page, 'dormers', 'VK2');
  await id(page, 'window-type-new').click();
  await id(page, 'type-template-shed').click();
  await expect(id(page, 'type-name')).toHaveValue('Nový typ vikýře');
  await undo(page);
  await typeKind(page, 'stairs');
  await id(page, 'window-type-SCH4').click();
  await id(page, 'type-more').click();
  await id(page, 'type-delete-replace').click();
  expect(await stair(page, 'SCH4')).toBeNull();
  await undo(page);
  expect(await stair(page, 'SCH4')).not.toBeNull();
  await page.goto(SCENE);
  await page.waitForFunction(() => !!window.__bim);
  await id(page, 'tab-types').click();
  await typeKind(page, 'stairs');
  await expect(id(page, 'type-preview')).toHaveCount(0);
});

test(`${M} / 3: velikost Velké na 1366 × 768 a úzké okno nic neořízne`, async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'bim-light.ui',
      JSON.stringify({ v: 1, data: { theme: 'dark', paper: 'light', size: 'large' } }),
    ),
  );
  for (const width of [1366, 1024]) {
    for (const [kind, mark, names] of [
      ['stairs', 'SCH4', ['parts', 'ends', 'rules', 'plan', 'props']],
      ['dormers', 'VK1', ['shape', 'walls', 'roof', 'props']],
    ] as const) {
      await open(page, kind, mark, { width, height: 768 });
      // Širší písmo (jako na Linuxu v CI), ať test chytí přetečení i na Windows.
      await page.addStyleTag({ content: '* { font-family: Verdana, "DejaVu Sans" !important }' });
      for (const name of names) {
        await section(page, name);
        const over = await page.evaluate(() => {
          const box = document.querySelector('.ts-sections')!;
          const right = box.getBoundingClientRect().right;
          const wide = [...box.querySelectorAll('button, input, select, p')].filter(
            (e) => e.getBoundingClientRect().right > right + 1,
          );
          return [box.scrollWidth - box.clientWidth, ...wide.map((e) => e.outerHTML.slice(0, 90))];
        });
        expect(over, `${kind} ${name} ${width}`).toEqual([0]);
      }
    }
  }
});
