// Editor typů – Okna a dveře podle varianty A (docs/maketa-editor-typu.md, ?flags=editor-typu-okna, scéna
// editor-typu-okna): pravidla chování 1–4, 6–8 a pole, která dřív neměla místo. Změny jdou příkazy jádra.
import { expect, test, type Page } from './base.ts';

const M = 'maketa-editor-typu';

interface WType {
  id: string;
  mark: string;
  name: string;
  width: number;
  height: number;
  sill: number;
  insulationOverlap?: number;
  shape: { kind: string; rise?: number };
  frame: { width: number; color: string };
  reveals: Record<'exterior' | 'interior', { kind: string; width: number; top: boolean }>;
  sills: Record<'inner' | 'outer', { on: boolean; overhang: number }>;
  props: { fire: string };
  hardware: { handle: string; hinges: number; lock: string; closer: boolean };
  roof?: { code?: string; reveal: { top: string; bottom: string } };
}
const types = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().windowTypes)) as unknown as Promise<WType[]>;
const type = async (page: Page, mark: string) => (await types(page)).find((t) => t.mark === mark)!;
const used = (page: Page, mark: string) =>
  page.evaluate((k) => {
    const m = window.__bim!.model();
    const id = Object.values(m.windowTypes).find((t) => t.mark === k)?.id;
    return Object.values(m.openings)
      .filter((o) => o.fill?.typeId === id)
      .map((o) => o.id);
  }, mark);

async function open(page: Page, mark: string, size = { width: 1600, height: 1000 }) {
  await page.setViewportSize(size);
  await page.goto('./?flags=editor-typu-okna&ukazka=editor-typu-okna');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-types').click();
  await page.getByTestId('type-kind-openings').click();
  await page.getByTestId(`window-type-${mark}`).click();
}
async function section(page: Page, id: string) {
  const head = page.getByTestId(`fp-sec-${id}-head`);
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
}
async function fill(page: Page, id: string, v: string) {
  await page.getByTestId(id).fill(v);
  await page.getByTestId(id).press('Enter');
}
const view = (page: Page) => page.getByTestId('type-preview').getAttribute('data-view');
/** Klik na kótu nebo díl náhledu s klíči `d` (míří na popisek, čára kóty je tenká). */
const clickPart = (page: Page, d: string, inner = '') =>
  page.locator(`.ts-stage [data-d="${d}"] ${inner}`.trim()).first().click({ force: true });

test(`${M} / 5.1: najetí na pole přepne pohled a zvýrazní míru, psaní překresluje, Zpět vrátí`, async ({
  page,
}) => {
  await open(page, 'O2');
  await section(page, 'place');
  await page.getByTestId('type-view-el').click();
  await page.getByTestId('tf-overlap').hover();
  expect(await view(page)).toBe('pl');
  await expect(page.locator('.ts-stage .hot').first()).toBeAttached();
  await expect(page.getByTestId('type-hint')).toContainText('Přesah zateplení přes rám – ');
  await page.getByTestId('type-search').hover();
  await expect.poll(() => view(page)).toBe('el');
  // Rozepsaná hodnota jen kreslí; model změní Enter, Ctrl+Z ji vrátí a okno zůstane otevřené.
  await page.getByTestId('tf-overlap').fill('55');
  await expect(page.locator('.ts-stage')).toContainText('55');
  expect((await type(page, 'O2')).insulationOverlap ?? 30).toBe(30);
  await page.getByTestId('tf-overlap').press('Enter');
  expect((await type(page, 'O2')).insulationOverlap).toBe(55);
  await page.keyboard.press('Control+z');
  expect((await type(page, 'O2')).insulationOverlap ?? 30).toBe(30);
  await page.keyboard.press('Control+y');
  expect((await type(page, 'O2')).insulationOverlap).toBe(55);
  // Rozepsaný název vrací pole samo, model se nehne.
  await page.getByTestId('type-name').pressSequentially('X');
  await page.keyboard.press('Control+z');
  expect((await type(page, 'O2')).insulationOverlap).toBe(55);
  await expect(page.getByTestId('window-type-fields')).toBeVisible();
});

test(`${M} / 5.2: kóta se přepíše v náhledu, Esc ji vrátí, klik na díl otevře jeho sekci`, async ({
  page,
}) => {
  await open(page, 'O2');
  await page.getByTestId('type-view-el').click();
  await clickPart(page, 'w', 'text');
  await page.getByTestId('type-dim-edit').fill('1650');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('type-dim-edit')).toHaveCount(0);
  expect((await type(page, 'O2')).width).toBe(1500);
  await clickPart(page, 'w', 'text');
  await page.getByTestId('type-dim-edit').fill('1650');
  await page.getByTestId('type-dim-edit').press('Enter');
  expect((await type(page, 'O2')).width).toBe(1650);
  await expect(page.getByTestId('tf-width')).toHaveValue(/1\s?650/);
  // Klik na kótu bez psaní Ctrl+Z nezdrží; Esc zavře nejdřív kartu, pak okno.
  await clickPart(page, 'w', 'text');
  await page.keyboard.press('Control+z');
  expect((await type(page, 'O2')).width).toBe(1500);
  await page.keyboard.press('Escape');
  await page.getByTestId('type-view-sc').click();
  // Díl je přes celý výřez (kreslí se ořezaný), proto událost rovnou na něm.
  await page.locator('.ts-stage [data-d~="lin"]').first().dispatchEvent('click');
  await expect(page.getByTestId('fp-sec-lintel-head')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('fp-sec-dims-head')).toHaveAttribute('aria-expanded', 'false');
  await page.getByTestId('type-copy').click();
  await page.locator('.ts-copy h5').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.ts-copy')).toHaveCount(0);
  await expect(page.getByTestId('type-editor-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('type-editor-dialog')).toHaveCount(0);
});

test(`${M} / 5.3, 5.4: jedna otevřená sekce, dlaždice mění typ a ukážou jen svá pole`, async ({ page }) => {
  await open(page, 'O2');
  await section(page, 'dims');
  await expect(page.getByTestId('tf-rise')).toHaveCount(0);
  await page.getByTestId('tf-shape-segment').click();
  await expect(page.getByTestId('tf-rise')).toBeVisible();
  expect((await type(page, 'O2')).shape.kind).toBe('segment');
  await section(page, 'place');
  await expect(page.getByTestId('fp-sec-dims-head')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTestId('tf-revInW')).toHaveCount(0);
  await page.getByTestId('tf-revin-splay').click();
  await fill(page, 'tf-revInW', '120');
  await page.getByTestId('tf-revin-top').uncheck();
  expect((await type(page, 'O2')).reveals.interior).toMatchObject({ kind: 'splay', width: 120, top: false });
  await section(page, 'sills');
  await page.getByTestId('tf-sill-in').uncheck();
  await expect(page.getByTestId('tf-sillInOver')).toHaveCount(0);
  await expect(page.getByTestId('fp-sec-sills-sum')).toContainText('bez vnitřního');
  await section(page, 'frame');
  await page.getByTestId('tf-color').click();
  await page.getByTestId('tf-color-3b3b3b').click();
  expect((await type(page, 'O2')).frame.color).toBe('#3b3b3b');
  await section(page, 'hw');
  await page.getByTestId('tf-lock-cylinder').click();
  await page.getByTestId('tf-lock-none').click();
  await page.getByTestId('tf-lock-key').click();
  await page.getByTestId('tf-closer').check();
  expect((await type(page, 'O2')).hardware).toMatchObject({ lock: 'key', closer: true });
  await section(page, 'props');
  await fill(page, 'window-prop-fire', 'EI 30');
  expect((await type(page, 'O2')).props.fire).toBe('EI 30');
  await section(page, 'grid');
  await expect(page.getByTestId('window-grid-text')).toContainText('2 díly se sloupkem');
  // Vzhled značky řeší editor popisek: odkaz otevře typ popisky okna.
  await section(page, 'props');
  await page.getByTestId('type-labels').click();
  await expect(page.getByTestId('window-type-fields')).toHaveCount(0);
  await expect(page.getByTestId('type-kind-labels')).toHaveAttribute('aria-selected', 'true');
});

test(`${M} / 5.6: vybrané kusy dostanou kopii, ostatní zůstanou; jedno Zpět`, async ({ page }) => {
  await open(page, 'O2');
  const all = await used(page, 'O2');
  expect(all).toHaveLength(6);
  await expect(page.getByTestId('type-use')).toContainText('6 kusů v projektu');
  await page.evaluate((ids) => window.__bim!.pickOpenings(ids), all.slice(0, 2));
  await page.getByTestId('type-copy').click();
  await expect(page.getByTestId('type-copy-assign')).toContainText('vybraným kusům (2)');
  await page.getByTestId('type-copy-create').click();
  await expect(page.getByTestId('type-mark')).toHaveValue('O12');
  await expect(page.getByTestId('type-use')).toContainText('2 kusy v projektu');
  expect(await used(page, 'O2')).toHaveLength(4);
  // Tlačítko karty zmizelo i s fokusem: klávesy musí zůstat oknu, Delete nesmí smazat kusy vybrané v modelu.
  await page.keyboard.press('Delete');
  expect(await used(page, 'O12')).toHaveLength(2);
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('type-mark')).not.toHaveValue('O12');
  expect(await used(page, 'O2')).toHaveLength(6);
  expect((await types(page)).some((t) => t.mark === 'O12')).toBe(false);
  // Vybrat kusy: označí všechny a okno nezavře.
  await page.getByTestId('window-type-O2').click();
  await page.getByTestId('type-pick').click();
  expect((await page.evaluate(() => window.__bim!.selection().openings)).sort()).toEqual([...all].sort());
  await expect(page.getByTestId('type-pick')).toHaveText('Kusy vybrané');
});

test(`${M} / 5.7: nový typ ze šablony s obrázkem, hledání a filtr, smazání nepoužitého`, async ({ page }) => {
  await open(page, 'O5');
  await expect(page.getByTestId('type-use')).toContainText('není v projektu použitý');
  await page.getByTestId('type-delete-unused').click();
  expect((await types(page)).some((t) => t.mark === 'O5')).toBe(false);
  await page.getByTestId('window-type-new').click();
  await page.getByTestId('type-template-stresni-kyvne-78x118').click();
  await expect(page.getByTestId('type-name')).toHaveValue(/Střešní okno kyvné/);
  await page.getByTestId('type-filter-door').click();
  await expect(page.getByTestId('window-type-O2')).toHaveCount(0);
  await page.getByTestId('type-search').fill('vchodove');
  await expect(page.locator('.fp-type')).toHaveCount(1);
  await expect(page.getByTestId('window-type-D1')).toBeVisible();
});

test(`${M} / 1: střešní okno – kód vyplní rozměr, ostění nahoře a dole, bez půdorysu`, async ({ page }) => {
  await open(page, 'O9');
  await expect(page.getByTestId('type-view-pl')).toHaveCount(0);
  await section(page, 'dims');
  await page.getByTestId('tf-code').selectOption('94/140');
  expect(await type(page, 'O9')).toMatchObject({ width: 990, height: 1450, roof: { code: '94/140' } });
  await section(page, 'lining');
  await page.getByTestId('tf-reveal-bottom-normal').click();
  await page.getByTestId('tf-reveal-top-vertical').click();
  expect((await type(page, 'O9')).roof?.reveal).toEqual({ top: 'vertical', bottom: 'normal' });
});

test(`${M} / 5.3, 8: grafický editor se vrátí do okna; velikost Velké na malé obrazovce nic neořízne`, async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'bim-light.ui',
      JSON.stringify({ v: 1, data: { theme: 'dark', paper: 'light', size: 'large' } }),
    ),
  );
  await open(page, 'O4', { width: 1366, height: 768 });
  const wide = await page
    .getByTestId('type-editor-dialog')
    .evaluate((dialog) =>
      [
        ...dialog.querySelectorAll<HTMLElement>(
          '.ts-list-head, .ts-kinds, .ts-head, .ts-use, .ts-bar, .ts-section',
        ),
      ]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.className),
    );
  expect(wide).toEqual([]);
  await section(page, 'grid');
  await page.getByTestId('window-edit').click();
  await page.getByTestId('window-editor').getByRole('button', { name: 'Hotovo' }).click();
  await expect(page.getByTestId('type-mark')).toHaveValue('O4');
});

test(`${M} / 8: úzké okno prohlížeče (1024 px) nechá místo na název i půdorys`, async ({ page }) => {
  await open(page, 'O2', { width: 1024, height: 768 });
  const width = async (id: string) => (await page.getByTestId(id).boundingBox())!.width;
  expect(await width('type-preview')).toBeGreaterThan(400);
  expect(await width('type-name')).toBeGreaterThan(130);
  await expect(page.getByTestId('type-use')).toContainText('6 kusů v projektu');
  const strip = (await page.getByTestId('type-use').boundingBox())!;
  const copy = (await page.getByTestId('type-copy').boundingBox())!;
  expect(copy.x + copy.width).toBeLessThanOrEqual(strip.x + strip.width);
});

test(`${M}: bez přepínače zůstává dnešní editor`, async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?ukazka=editor-typu-okna');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-types').click();
  await page.getByTestId('type-kind-openings').click();
  await expect(page.getByTestId('window-type-O2')).toBeVisible();
  await expect(page.getByTestId('type-preview')).toHaveCount(0);
});
