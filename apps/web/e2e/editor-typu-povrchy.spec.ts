// Editor typů – Úpravy povrchů, Povrchy, Materiály a Popisky ve velkém okně (docs/maketa-editor-typu-ostatni.md
// 2.8–2.10, přepínač a scéna editor-typu-povrchy): náhled, sekce, kóty, kopie. Změny jdou příkazy jádra.
import { expect, test, type Page } from './base.ts';
import { typeKind } from './helpers.ts';

const M = 'maketa-editor-typu-ostatni';
const FLAG = 'flags=editor-typu-povrchy';
const TILING = 'cov-tiling-300x600';

async function open(page: Page, kind: string, name: string, size = { width: 1600, height: 1000 }) {
  await page.setViewportSize(size);
  await page.goto(`./?${FLAG}&ukazka=editor-typu-povrchy`);
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-types').click();
  await typeKind(page, kind);
  await pick(page, name);
}
const id = (page: Page, testid: string) => page.getByTestId(testid);
const row = (page: Page, name: string) =>
  page.locator('.fp-type').filter({ has: page.locator(`b:text-is("${name}")`) });
const pick = (page: Page, name: string) => row(page, name).first().click();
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
const covering = (page: Page, typeId = TILING) =>
  page.evaluate((t) => window.__bim!.model().coveringTypes[t], typeId);
const byName = (page: Page, list: 'coveringTypes' | 'materials', name: string) =>
  page.evaluate(
    ([l, n]) => Object.values(window.__bim!.model()[l as 'materials']).find((x) => x.name === n),
    [list, name] as const,
  );
const look = (page: Page, name: string) =>
  page.evaluate(
    (n) => Object.values(window.__bim!.model().display.appearances ?? {}).find((a) => a.name === n),
    name,
  );

test(`${M} / 2.8: úprava – druh, zarovnání a výrobce; pole přepíná pohled, díl zvýrazní pole`, async ({
  page,
}) => {
  await open(page, 'coverings', 'Obklad 300 × 600 bílý');
  await section(page, 'kind');
  await id(page, 'covering-kind-plaster').hover();
  await view(page).toHaveAttribute('data-view', 're');
  await expect(page.locator('.ts-stage .hot[data-d~="face"]').first()).toBeAttached();
  await section(page, 'align');
  await id(page, 'covering-align-axis').click();
  await view(page).toHaveAttribute('data-view', 'po');
  expect(await covering(page)).toMatchObject({ align: 'axis' });
  await section(page, 'props');
  await fill(page, 'covering-manufacturer', 'Keramika Vzor');
  expect(await covering(page)).toMatchObject({ manufacturer: 'Keramika Vzor' });
  await undo(page);
  await undo(page);
  expect(await covering(page)).toMatchObject({ align: 'corner' });
});

test(`${M} / 2.8: povrch úpravy podle materiálu nebo z knihovny, vlastní kopie a skok do Povrchů`, async ({
  page,
}) => {
  await open(page, 'coverings', 'Obklad 300 × 600 bílý');
  await section(page, 'look');
  await id(page, 'covering-look-from-material').click();
  expect((await covering(page))?.appearanceId).toBeUndefined();
  await id(page, 'look-card').click();
  await id(page, 'look-search').fill('metro');
  await page.locator('.st-tree').getByText('Obklad metro 150 × 75 bílý').click();
  expect((await covering(page))?.appearanceId).toBe('povrch.obklad-metro');
  await id(page, 'covering-look-own').click();
  const own = (await covering(page))?.appearanceId;
  expect(own).not.toBe('povrch.obklad-metro');
  await id(page, 'covering-look-edit').click();
  await expect(id(page, 'type-kind-appearances')).toHaveAttribute('aria-selected', 'true');
  await section(page, 'fmt');
  await fill(page, 'look-joint', '5');
  await undo(page);
  expect((await covering(page))?.appearanceId).toBe(own);
});

test(`${M} / 2.9: povrch – kóta v náhledu, spára, vazba, barva a natočení, Zpět po kroku`, async ({
  page,
}) => {
  await open(page, 'coverings', 'Obklad 300 × 600 bílý');
  await typeKind(page, 'appearances');
  const brick = () => look(page, 'Cihla lícová červená');
  // Kategorie se rozbalí na místě; ta s vybraným povrchem je otevřená.
  await id(page, 'type-search').fill('lícová červená');
  await pick(page, 'Cihla lícová červená');
  await id(page, 'type-search').fill('');
  await section(page, 'fmt');
  await id(page, 'look-width').hover();
  await expect(page.locator('.ts-stage .hot[data-d~="tw"]').first()).toBeAttached();
  await page.locator('.ts-stage .d[data-d="tw"] text').first().click({ force: true });
  await id(page, 'type-dim-edit').fill('290');
  await id(page, 'type-dim-edit').press('Enter');
  expect(await brick()).toMatchObject({ format: { width: 290, height: 65, joint: 10 } });
  await expect(id(page, 'fp-sec-fmt-sum')).toHaveText('290 × 65 · spára 10 · půl vazby');
  await page.locator('.ts-stage .d[data-d="gap"] text').first().click({ force: true });
  await id(page, 'type-dim-edit').fill('12');
  await id(page, 'type-dim-edit').press('Enter');
  await id(page, 'look-bond-third').click();
  await fill(page, 'look-angle', '45');
  expect(await brick()).toMatchObject({ angle: 45, format: { width: 290, joint: 12, bond: 'third' } });
  await section(page, 'col');
  await id(page, 'look-color').fill('#884433');
  await fill(page, 'look-shade', 'RAL 8004');
  expect(await brick()).toMatchObject({ color: '#884433', colorRef: 'RAL 8004' });
  for (let i = 0; i < 6; i++) await undo(page);
  expect(await brick()).toMatchObject({ color: '#a8573f', angle: 0, format: { width: 250, bond: 'half' } });
});

test(`${M} / 1: kopie úpravy jen vybraným místnostem a kopie materiálu jen jedné skladbě`, async ({
  page,
}) => {
  await open(page, 'coverings', 'Obklad 300 × 600 bílý');
  await expect(id(page, 'type-use')).toContainText('3 místnosti');
  await id(page, 'type-pick').click();
  await id(page, 'type-copy').click();
  await id(page, 'type-copy-assign').click();
  await id(page, 'type-copy-create').click();
  const copy = await byName(page, 'coveringTypes', 'Obklad 300 × 600 bílý – kopie');
  expect(copy).toBeDefined();
  await expect(row(page, 'Obklad 300 × 600 bílý')).toContainText('nepoužitý');
  await undo(page);
  await expect(row(page, 'Obklad 300 × 600 bílý')).toContainText('3×');
  await typeKind(page, 'materials');
  await pick(page, 'Zdivo keramické');
  await expect(id(page, 'type-use')).toContainText('6 skladeb');
  await id(page, 'type-copy').click();
  await id(page, 'type-copy-assign').click();
  await id(page, 'type-copy-create').click();
  await expect(id(page, 'type-name')).toHaveValue('Zdivo keramické – kopie');
  await expect(id(page, 'type-use')).toContainText('1 skladba');
  await undo(page);
  expect(await byName(page, 'materials', 'Zdivo keramické – kopie')).toBeUndefined();
});

test(`${M} / 1: Nový ▾, mazání s náhradou a vyčištění nepoužitých`, async ({ page }) => {
  await open(page, 'coverings', 'Vinyl dub');
  const count = () => page.evaluate(() => Object.keys(window.__bim!.model().coveringTypes).length);
  const before = await count();
  await id(page, 'type-more').click();
  await id(page, 'type-delete-replace').click();
  expect(await covering(page, 'cov-vinyl-oak')).toBeUndefined();
  await undo(page);
  await id(page, 'type-more').click();
  await id(page, 'type-purge').click();
  expect(await count()).toBe(before - 2);
  await undo(page);
  await id(page, 'window-type-new').click();
  await page.locator('.ts-templates .fp-tile').first().click();
  expect(await count()).toBe(before + 1);
  await undo(page);
  expect(await count()).toBe(before);
});

test(`${M} / 2.10: materiál – šrafa, barvy, λ, povrch a knihovna ve stejném okně`, async ({ page }) => {
  await open(page, 'materials', 'Zdivo keramické');
  const m = () => byName(page, 'materials', 'Zdivo keramické');
  await section(page, 'cut');
  await id(page, 'material-pen').selectOption('3');
  await id(page, 'material-lineColor').fill('#112233');
  expect(await m()).toMatchObject({ hatchPen: 3, lineColor: '#112233' });
  await id(page, 'material-lineColor-auto').click();
  expect((await m())?.lineColor ?? null).toBeNull();
  await id(page, 'material-look-edit').click();
  await expect(id(page, 'type-name')).toHaveValue('Cihla lícová červená');
  await typeKind(page, 'materials');
  await pick(page, 'Zdivo keramické');
  await section(page, 'phys');
  await view(page).toHaveAttribute('data-view', 'sk');
  await fill(page, 'material-lambda', '0,2');
  expect(await m()).toMatchObject({ lambda: 0.2 });
  await expect(row(page, 'Zdivo keramické')).toContainText('λ 0,2');
  await id(page, 'window-type-new').click();
  await expect(page.locator('.ts-templates .mat-library')).toBeVisible();
  await id(page, 'mat-tab-new').click();
  await expect(id(page, 'type-name')).toHaveValue(/Nový materiál/);
});

test(`${M} / 2.10: popisky mají stejná pole v nové kostře; Vybrat kusy, kopie a nový typ`, async ({
  page,
}) => {
  await open(page, 'labels', 'Kolečko');
  await expect(id(page, 'type-use')).toContainText('14 popisek');
  for (const [name, field] of [
    ['rows', '.le-rows'],
    ['shape', '.le-shapes'],
    ['text', '.le-field'],
    ['leader', '.le-field'],
  ] as const) {
    await section(page, name);
    await expect(page.locator(`.ts-sections ${field}`).first()).toBeVisible();
  }
  await id(page, 'type-view-vy').click();
  await expect(page.locator('.ts-own .le-paper')).toBeVisible();
  await id(page, 'type-pick').click();
  await id(page, 'type-copy').click();
  await id(page, 'type-copy-assign').click();
  await id(page, 'type-copy-create').click();
  await expect(id(page, 'type-use')).toContainText('14 popisek');
  await undo(page);
  await id(page, 'window-type-new').click();
  await id(page, 'label-type-new-door').click();
  await expect(id(page, 'type-name')).toBeFocused();
  await expect(id(page, 'type-use')).toContainText('Typ zatím nepoužívá žádná popiska');
  await id(page, 'type-more').click();
  await id(page, 'label-type-delete').click();
  await expect(id(page, 'type-name')).toBeVisible();
});

test(`${M} / 3: velikost Velké na 1366 × 768 a úzké okno nic neořízne`, async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'bim-light.ui',
      JSON.stringify({ v: 1, data: { theme: 'dark', paper: 'light', size: 'large' } }),
    ),
  );
  for (const width of [1366, 1024]) {
    await open(page, 'coverings', 'Obklad 300 × 600 bílý', { width, height: 768 });
    // Širší písmo (jako na Linuxu v CI), ať test chytí přetečení i na Windows.
    await page.addStyleTag({ content: '* { font-family: Verdana, "DejaVu Sans" !important }' });
    for (const [kind, names] of [
      ['coverings', ['kind', 'look', 'align', 'props']],
      ['appearances', ['col', 'fmt', 'props']],
      ['materials', ['cut', 'phys', 'use']],
      ['labels', ['rows', 'shape', 'text', 'leader']],
    ] as const) {
      await typeKind(page, kind);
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

test(`${M} / přepínač: vypnutý nechává dnešní editor`, async ({ page }) => {
  await page.goto('./?ukazka=editor-typu-povrchy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-types').click();
  await typeKind(page, 'coverings');
  await expect(id(page, 'type-preview')).toHaveCount(0);
});
