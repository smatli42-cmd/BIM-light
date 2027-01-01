// Editor typů – Stěny, Desky a Střechy (docs/maketa-editor-typu-ostatni.md, scéna
// editor-typu-skladby): společný seznam vrstev, náhled a sekce. Změny jdou příkazy jádra.
import { expect, test, type Page } from './base.ts';
import { openTypeEditor } from './panel-helpers.ts';

const M = 'maketa-editor-typu-ostatni';
type Kind = 'wallTypes' | 'slabTypes' | 'roofTypes';
interface T {
  id: string;
  mark: string;
  name: string;
  compositionId: string;
  bands?: { compositionId: string }[];
  upturn?: number;
  walkable?: boolean;
  overhang?: { eave: { placement: string } | null };
  edgeProfiles?: { fascia: { height: number; edges: string } | null; gutter: { size: number } | null };
}
const type = (page: Page, kind: Kind, mark: string) =>
  page.evaluate(
    ([k, mk]) => Object.values(window.__bim!.model()[k as 'wallTypes']).find((t) => t.mark === mk),
    [kind, mark] as const,
  ) as unknown as Promise<T | undefined>;
/** Vrstvy typu ve výpisu (vně → uvnitř): tloušťky. */
const rows = (page: Page, kind: Kind, mark: string) =>
  page.evaluate(
    ([k, mk]) => {
      const m = window.__bim!.model();
      const t = Object.values(m[k as 'slabTypes']).find((x) => x.mark === mk) as unknown as T;
      const c = m.compositions[t.bands?.at(-1)?.compositionId ?? t.compositionId];
      return [...(c?.layers ?? [])].reverse().map((l) => l.thickness);
    },
    [kind, mark] as const,
  );

async function open(page: Page, kind: string, mark: string, size = { width: 1600, height: 1000 }) {
  await page.setViewportSize(size);
  await page.goto('./?ukazka=editor-typu-skladby');
  await page.waitForFunction(() => !!window.__bim);
  await openTypeEditor(page);
  await page.getByTestId(`type-kind-${kind}`).click();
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

test(`${M} / 1: najetí na vrstvu ji zvýrazní v řezu a naopak, kóta jde přepsat`, async ({ page }) => {
  await open(page, 'walls', 'S1');
  await id(page, 'tl-l1').hover();
  await expect(page.locator('.ts-stage .hot[data-d~="l3"]').first()).toBeAttached();
  await expect(id(page, 'type-hint')).toContainText('3. Zdivo keramické – jádro');
  await page.locator('.ts-stage [data-d~="l2"]').first().hover({ force: true });
  await expect(id(page, 'layer-row-2')).toHaveAttribute('data-back', /.*/);
  await page.locator('.ts-stage .d[data-d="l2"] text').first().click({ force: true });
  await id(page, 'type-dim-edit').fill('200');
  await id(page, 'type-dim-edit').press('Enter');
  expect(await rows(page, 'wallTypes', 'S1')).toEqual([10, 200, 300, 10]);
  await undo(page);
  expect(await rows(page, 'wallTypes', 'S1')).toEqual([10, 160, 300, 10]);
});

test(`${M} / 1: vrstvu jde přidat, rozdělit, kopírovat, posunout, přetáhnout a smazat, Zpět po kroku`, async ({
  page,
}) => {
  await open(page, 'walls', 'S1');
  const now = () => rows(page, 'wallTypes', 'S1');
  await id(page, 'layer-split').click();
  expect(await now()).toEqual([10, 80, 80, 300, 10]);
  await undo(page);
  await id(page, 'layer-no-2').click();
  if (!(await id(page, 'layer-detail').count())) await id(page, 'layer-no-2').click();
  await id(page, 'layer-copy').click();
  expect(await now()).toEqual([10, 160, 160, 300, 10]);
  await id(page, 'layer-remove').click();
  expect(await now()).toEqual([10, 160, 300, 10]);
  await id(page, 'layer-add').click();
  expect(await now()).toHaveLength(5);
  await undo(page);
  // Tažení za číslo: první řádek pod druhý.
  await id(page, 'layer-no-1').dragTo(id(page, 'layer-row-2'), { targetPosition: { x: 60, y: 28 } });
  expect(await now()).toEqual([160, 10, 300, 10]);
  await undo(page);
  expect(await now()).toEqual([10, 160, 300, 10]);
  // Výběr zůstal u přetažené vrstvy i po Zpět.
  await expect(id(page, 'layer-no-1')).toHaveAttribute('aria-pressed', 'true');
  await id(page, 'layer-down').click();
  expect(await now()).toEqual([160, 10, 300, 10]);
  await undo(page);
  await expect(id(page, 'type-editor-dialog')).toBeVisible();
});

test(`${M} / 2.1: referenční čára, vlastnosti a U stěny`, async ({ page }) => {
  await open(page, 'walls', 'S1');
  await section(page, 'ref');
  await id(page, 'type-refline-axis').click();
  await expect(id(page, 'fp-sec-ref-sum')).toHaveText('osa');
  await section(page, 'heat');
  await expect(id(page, 'heat-u')).toHaveText('0,20');
  await expect(id(page, 'heat-table')).toContainText('0,039');
  await section(page, 'props');
  await fill(page, 'type-prop-acousticRating', '52 dB');
  await id(page, 'type-prop-loadBearing-no').click();
  await expect(id(page, 'fp-sec-props-sum')).toHaveText('obvodová · nenosná · REI 180 DP1');
  await undo(page);
  await expect(id(page, 'fp-sec-props-sum')).toHaveText('obvodová · nosná · REI 180 DP1');
});

test(`${M} / 2.2: plochá střecha – spádová vrstva, okraj, druh desky`, async ({ page }) => {
  await open(page, 'slabs', 'PS1');
  await section(page, 'slope');
  await expect(id(page, 'type-preview')).toHaveAttribute('data-view', 'ed');
  await fill(page, 'tl-min', '40');
  expect((await rows(page, 'slabTypes', 'PS1'))[1]).toBe(40);
  await id(page, 'slope-kind-none').click();
  await expect(id(page, 'fp-sec-slope-sum')).toHaveText('bez spádové vrstvy');
  await undo(page);
  await section(page, 'edge');
  await fill(page, 'tl-upturn', '200');
  await id(page, 'slab-walkable-yes').click();
  expect(await type(page, 'slabTypes', 'PS1')).toMatchObject({ upturn: 200, walkable: true });
  await section(page, 'kind');
  await id(page, 'slab-kind-floor').click();
  await expect(id(page, 'fp-sec-slope-head')).toHaveCount(0);
  await expect(id(page, 'type-view-ed')).toHaveCount(0);
});

test(`${M} / 2.3: střecha – podbití, čelní prkno, žlab a přesah`, async ({ page }) => {
  await open(page, 'roofs', 'R1');
  const roof = () => type(page, 'roofTypes', 'R1');
  await section(page, 'soffit');
  await id(page, 'soffit-eave-parallel').click();
  expect((await roof())?.overhang?.eave?.placement).toBe('parallel');
  await section(page, 'edge');
  await fill(page, 'tl-fascia-height', '240');
  await id(page, 'roof-fascia-eave-gable').click();
  await id(page, 'roof-gutter-size-150').click();
  expect((await roof())?.edgeProfiles).toMatchObject({
    fascia: { height: 240, edges: 'eave-gable' },
    gutter: { size: 150 },
  });
  await section(page, 'over');
  await id(page, 'tl-rafter').hover();
  await expect(id(page, 'type-preview')).toHaveAttribute('data-view', 'st');
});

test(`${M} / 1: Nový ▾, náhrada při mazání a vyčištění nepoužitých`, async ({ page }) => {
  await open(page, 'slabs', 'P1');
  await id(page, 'window-type-new').click();
  await id(page, 'type-template-blank').click();
  await expect(id(page, 'type-name')).toHaveValue('Nový typ');
  await undo(page);
  await expect(id(page, 'type-shell-empty')).toHaveCount(0);
  await id(page, 'window-type-P1').click();
  await id(page, 'type-more').click();
  await id(page, 'type-delete-replace').click();
  expect(await type(page, 'slabTypes', 'P1')).toBeUndefined();
  await undo(page);
  expect(await type(page, 'slabTypes', 'P1')).toBeDefined();
  await id(page, 'type-more').click();
  await id(page, 'type-purge').click();
  expect(await type(page, 'slabTypes', 'PS3')).toBeUndefined();
  await undo(page);
  expect(await type(page, 'slabTypes', 'PS3')).toBeDefined();
});

test(`${M} / 1: kopie mají volné jméno a slíbenou značku; po smazání posledního typu zůstane jeho záložka`, async ({
  page,
}) => {
  await open(page, 'slabs', 'P1');
  await id(page, 'window-type-duplicate').click();
  await id(page, 'window-type-P1').click();
  await id(page, 'window-type-duplicate').click();
  await expect(id(page, 'type-name')).toHaveValue('Podlaha s topením – kopie (2)');
  await id(page, 'type-kind-walls').click();
  await id(page, 'window-type-S5').click();
  await fill(page, 'type-mark', 'OB1');
  await id(page, 'window-type-duplicate').click();
  await expect(id(page, 'type-mark')).toHaveValue('OB2');
  // Střechy: vyčistit nepoužité, smazat střechu v modelu a poslední typ.
  await id(page, 'type-kind-roofs').click();
  await page.evaluate(() => {
    const m = window.__bim!.model();
    const roofIds = Object.values(m.elements).flatMap((e) =>
      'typeId' in e && m.roofTypes[String(e.typeId)] ? [e.id] : [],
    );
    window.__bim!.run('selection.delete', { roofIds });
  });
  for (const mark of ['R2', 'R3', 'R1']) {
    await id(page, `window-type-${mark}`).click();
    await id(page, 'type-delete-unused').click();
  }
  await expect(id(page, 'type-kind-roofs')).toHaveAttribute('aria-selected', 'true');
  await expect(id(page, 'type-editor-dialog')).toContainText('nemá typy střech');
  await id(page, 'window-type-new').click();
  await id(page, 'type-template-tiles-240').click();
  await expect(id(page, 'type-mark')).toHaveValue(/^R/);
});

test(`${M} / 3: velikost Velké na 1366 × 768 a úzké okno nic neořízne`, async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'bim-light.ui',
      JSON.stringify({ v: 1, data: { theme: 'dark', paper: 'light', size: 'large' } }),
    ),
  );
  for (const size of [
    { width: 1366, height: 768 },
    { width: 1024, height: 768 },
  ]) {
    await open(page, 'roofs', 'R1', size);
    // Širší písmo (jako na Linuxu v CI), ať test chytí přetečení i na Windows.
    await page.addStyleTag({ content: '* { font-family: Verdana, "DejaVu Sans" !important }' });
    const wide = await page.evaluate(() => {
      const box = document.querySelector('.ts-sections')!;
      return box.scrollWidth - box.clientWidth;
    });
    expect(wide).toBeLessThanOrEqual(0);
    expect((await id(page, 'layer-material-1').boundingBox())!.width).toBeGreaterThan(110);
  }
});

for (const [kind, mark, name] of [
  ['walls', 'S1', 'stěny'],
  ['slabs', 'P1', 'desky'],
  ['roofs', 'R1', 'střechy'],
] as const)
  test(`STAV-materialy / ${name}: „Materiály…“ u vrstvy vymění materiál, jeden krok Zpět ho vrátí`, async ({
    page,
  }) => {
    await open(page, kind, mark);
    const materials = () =>
      page.evaluate(
        ([k, mk]) => {
          const m = window.__bim!.model();
          const t = Object.values(m[k.replace(/s$/, 'Types') as 'slabTypes']).find(
            (x) => x.mark === mk,
          ) as unknown as T;
          const c = m.compositions[t.bands?.at(-1)?.compositionId ?? t.compositionId];
          return (c?.layers ?? []).map((l) => m.materials[l.materialId]!.name);
        },
        [kind, mark] as const,
      );
    const before = await materials();
    const target = before.at(-1) === 'Železobeton' ? 'Beton prostý' : 'Železobeton';
    // První řádek seznamu = poslední vrstva v datech (vně / nahoře).
    await id(page, 'layer-material-1').selectOption('#materialy');
    await expect(id(page, 'type-kind-materials')).toHaveAttribute('aria-selected', 'true');
    await page
      .locator('.fp-type')
      .filter({ has: page.locator(`b:text-is("${target}")`) })
      .click();
    await id(page, 'mat-pick-use').click();
    await expect(id(page, `type-kind-${kind}`)).toHaveAttribute('aria-selected', 'true');
    await expect(id(page, 'type-mark')).toHaveValue(mark);
    expect(await materials()).toEqual([...before.slice(0, -1), target]);
    await undo(page);
    expect(await materials()).toEqual(before);
  });

test('editor-typu-skladby / čára vrstvy: fólie má ano / ne, tlustá vrstva nahoře / dole; značka v seznamu, čára v náhledu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?ukazka=cara-vrstvy');
  await page.waitForFunction(() => !!window.__bim);
  await openTypeEditor(page);
  await id(page, 'type-kind-roofs').click();
  await id(page, 'window-type-R1').click();
  const edges = () =>
    page.evaluate(() => {
      const m = window.__bim!.model();
      const t = Object.values(m.roofTypes).find((x) => x.mark === 'R1')!;
      return m.compositions[t.compositionId]!.layers.map((l) => l.line ?? '-').join(' ');
    });
  await expect(page.locator('.ts-stage .lml')).toHaveCount(1);
  const before = await edges();
  expect(before.split(' ').filter((x) => x === 'inner')).toHaveLength(1);
  const row = before.split(' ').length - before.split(' ').indexOf('inner');
  await id(page, `layer-no-${row}`).click();
  const pick = id(page, 'layer-line');
  await expect(pick.getByRole('button')).toHaveText(['ne', 'ano']);
  await pick.getByRole('button', { name: 'ne', exact: true }).click();
  await expect(page.locator('.ts-stage .lml')).toHaveCount(0);
  expect(await edges()).not.toContain('inner');
  await undo(page);
  await expect.poll(edges).toBe(before);
  await id(page, `layer-no-${row + 1}`).click();
  await expect(pick.getByRole('button')).toHaveText(['ne', 'nahoře', 'dole']);
  await pick.getByRole('button', { name: 'dole' }).click();
  await expect(page.locator('.ts-stage .lml')).toHaveCount(2);
  await expect(id(page, `layer-row-${row + 1}`)).toContainText('čára');
});
