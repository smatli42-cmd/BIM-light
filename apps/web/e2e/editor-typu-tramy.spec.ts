// Editor typů – Trámy a Zábradlí (docs/maketa-editor-typu-ostatni.md 2.4 a 2.5, ?flags=editor-typu-tramy, scéna
// editor-typu-tramy): náhled, sekce, kóty a kopie. Změny jdou příkazy jádra.
import { expect, test, type Page } from './base.ts';
import { typeKind } from './helpers.ts';

const M = 'maketa-editor-typu-ostatni';
interface T {
  id: string;
  mark: string;
  name: string;
  width: number;
  height: number;
  role?: string;
  profile: Record<string, unknown>;
  endCut?: { kind: string; angle?: number };
  topRail: { profile: string; width: number; depth: number };
  posts: { mount: string; anchor: number; onTread: string; width: number };
  infill: { kind: string; spacing: number };
  end: string;
}
const type = (page: Page, kind: 'beamTypes' | 'railingTypes', mark: string) =>
  page.evaluate(
    ([k, mk]) => Object.values(window.__bim!.model()[k as 'beamTypes']).find((t) => t.mark === mk),
    [kind, mark] as const,
  ) as unknown as Promise<T | undefined>;

async function open(page: Page, kind: string, mark: string, size = { width: 1600, height: 1000 }) {
  await page.setViewportSize(size);
  await page.goto('./?flags=editor-typu-tramy&ukazka=editor-typu-tramy');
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

test(`${M} / 2.4: průřez trámu – kóta v náhledu, tvar a tloušťky, Zpět po kroku`, async ({ page }) => {
  await open(page, 'beams', 'T1');
  const beam = () => type(page, 'beamTypes', 'T1');
  await section(page, 'sec');
  await id(page, 'beam-type-height').hover();
  await expect(page.locator('.ts-stage .hot[data-d~="h"]').first()).toBeAttached();
  await page.locator('.ts-stage .d[data-d="h"] text').first().click({ force: true });
  await id(page, 'type-dim-edit').fill('180');
  await id(page, 'type-dim-edit').press('Enter');
  expect(await beam()).toMatchObject({ width: 80, height: 180 });
  await expect(id(page, 'fp-sec-sec-sum')).toHaveText('obdélník 80 × 180 · 144 cm²');
  await id(page, 'beam-type-profile-ipe').click();
  await fill(page, 'beam-type-profile-tf', '12');
  expect((await beam())?.profile).toMatchObject({ kind: 'ipe', tf: 12 });
  for (let i = 0; i < 3; i++) await undo(page);
  expect(await beam()).toMatchObject({ height: 160, profile: { kind: 'rect' } });
});

test(`${M} / 2.4: výchozí zakončení a prvek krovu; nakreslené trámy se nezmění`, async ({ page }) => {
  await open(page, 'beams', 'T8');
  const drawn = () =>
    page.evaluate(() =>
      JSON.stringify(Object.values(window.__bim!.model().elements).filter((e) => e.category === 'beam')),
    );
  const before = await drawn();
  await section(page, 'ends');
  await id(page, 'beam-type-endCut-angle').click();
  await view(page).toHaveAttribute('data-view', 'zb');
  await fill(page, 'beam-type-endCut-deg', '20');
  await section(page, 'role');
  await id(page, 'beam-type-role-purlin').click();
  await view(page).toHaveAttribute('data-view', 'kr');
  expect(await type(page, 'beamTypes', 'T8')).toMatchObject({
    role: 'purlin',
    endCut: { kind: 'angle', angle: 20 },
  });
  await id(page, 'beam-type-role-none').click();
  expect((await type(page, 'beamTypes', 'T8'))?.role).toBeUndefined();
  expect(await drawn()).toBe(before);
});

test(`${M} / 2.5: zábradlí – výplň, kotvení, místo na stupni, madlo a konce`, async ({ page }) => {
  await open(page, 'railings', 'Z1');
  const z = () => type(page, 'railingTypes', 'Z1');
  await section(page, 'fill');
  await expect(id(page, 'railing-type-gap-note')).toContainText('nejvýš 80 mm, jinde 120 mm');
  await fill(page, 'railing-type-gap', '100');
  await id(page, 'railing-type-infill-glass').click();
  expect((await z())?.infill).toMatchObject({ kind: 'glass', spacing: 100 });
  await expect(id(page, 'railing-type-gap')).toHaveCount(0);
  await undo(page);
  await undo(page);
  expect((await z())?.infill).toMatchObject({ kind: 'bars', spacing: 80 });
  await section(page, 'post');
  await id(page, 'railing-type-anchor').hover();
  await view(page).toHaveAttribute('data-view', 're');
  await id(page, 'type-view-re').click();
  await page.locator('.ts-stage .d[data-d="anc"] text').first().click({ force: true });
  await id(page, 'type-dim-edit').fill('200');
  await id(page, 'type-dim-edit').press('Enter');
  await id(page, 'railing-type-on-tread-back').click();
  await view(page).toHaveAttribute('data-view', 'sch');
  expect((await z())?.posts).toMatchObject({ mount: 'side', anchor: 200, onTread: 'back' });
  await id(page, 'railing-type-mount-top').click();
  await expect(id(page, 'railing-type-anchor')).toHaveCount(0);
  await section(page, 'rail');
  await fill(page, 'railing-type-rail-w', '50');
  expect((await z())?.topRail).toMatchObject({ width: 50, depth: 50 });
  await id(page, 'railing-type-profile-wood-rect').click();
  await expect(id(page, 'railing-type-rail-d')).toBeVisible();
  await section(page, 'ends');
  await id(page, 'railing-type-end-down').click();
  expect((await z())?.end).toBe('down');
});

test(`${M} / 1: Nový ▾, kopie jen pro vybrané kusy, náhrada při mazání a úklid`, async ({ page }) => {
  await open(page, 'railings', 'Z1');
  await id(page, 'window-type-new').click();
  await id(page, 'type-template-sklo').click();
  await expect(id(page, 'type-mark')).toHaveValue('Z4');
  await undo(page);
  await typeKind(page, 'beams');
  await id(page, 'window-type-new').click();
  await id(page, 'type-template-ipe-160').click();
  await expect(id(page, 'type-name')).toHaveValue('IPE 160');
  await undo(page);
  await id(page, 'window-type-T9').click();
  await id(page, 'type-more').click();
  await id(page, 'type-delete-replace').click();
  expect(await type(page, 'beamTypes', 'T9')).toBeUndefined();
  await undo(page);
  expect(await type(page, 'beamTypes', 'T9')).toBeDefined();
  await typeKind(page, 'railings');
  await id(page, 'type-more').click();
  await id(page, 'type-purge').click();
  expect(await type(page, 'railingTypes', 'Z2')).toBeUndefined();
  await undo(page);
  expect(await type(page, 'railingTypes', 'Z2')).toBeDefined();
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
      ['beams', 'T9', ['sec', 'mat', 'ends', 'role', 'props']],
      ['railings', 'Z1', ['rail', 'post', 'fill', 'ends', 'props']],
    ] as const) {
      await open(page, kind, mark, { width, height: 768 });
      // Širší písmo (jako na Linuxu v CI), ať test chytí přetečení i na Windows.
      await page.addStyleTag({ content: '* { font-family: Verdana, "DejaVu Sans" !important }' });
      for (const name of names) await section(page, name);
      const over = await page.evaluate(() => {
        const box = document.querySelector('.ts-sections')!;
        const right = box.getBoundingClientRect().right;
        const wide = [...box.querySelectorAll('button, input, select, p')].filter(
          (e) => e.getBoundingClientRect().right > right + 1,
        );
        return [box.scrollWidth - box.clientWidth, ...wide.map((e) => e.outerHTML.slice(0, 90))];
      });
      expect(over, `${kind} ${width}`).toEqual([0]);
    }
  }
});

test(`${M}: bez přepínače zůstává dnešní editor trámů a zábradlí`, async ({ page }) => {
  await page.goto('./?ukazka=editor-typu-tramy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-types').click();
  await typeKind(page, 'railings');
  await expect(id(page, 'type-editor-dialog')).toBeVisible();
  await expect(page.locator('.ts-stage')).toHaveCount(0);
});
