// Prohlížečový test etapy 5 menu nábytku (docs/maketa-menu-nabytku.md: čela, vzhled, úchytky, tyč, sokl, výkres)
// na ukázce menu-cela: výběr skutečnou myší v kresbě, změna obrázkem. Model jen čteme.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';
import { frontPoint } from './nabytek-helpers.ts';

const T = 'maketa-menu-nabytku 5';

const tap = (page: Page, ...ids: string[]) =>
  ids.reduce(async (p, id) => (await p, page.getByTestId(id).first().click()), Promise.resolve());
async function put(page: Page, id: string, value: string) {
  await page.getByTestId(id).fill(value);
  await page.getByTestId(id).press('Enter');
}
/** Snímek k porovnání s maketou: jen se zadanou složkou SNIMKY. */
async function shot(page: Page, name: string) {
  const dir = process.env['SNIMKY'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}
async function clickFront(page: Page, x: number, z: number) {
  const p = await frontPoint(page, x, z);
  await page.mouse.move(p.x, p.y, { steps: 3 });
  await page.mouse.down();
  await page.mouse.up();
}

/** Ukázka s otevřeným editorem kusu daného označení. */
async function open(page: Page, mark: string) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=menu-cela');
  await page.waitForFunction(() => !!window.__bim);
  const id = await page.evaluate(
    (m) => Object.values(window.__bim!.model().cabinets).find((q) => q.mark === m && !q.shared)!.id,
    mark,
  );
  // Dokončené načtení ukázky výběr jednou zruší, proto se vybírá, dokud nedrží.
  await expect(async () => {
    await page.evaluate((x) => window.__bim!.pickCabinets([x]), id);
    await page.evaluate(() => window.__bim!.setView(0.1, 120, 620));
    await expect(page.getByTestId('cabinet-open-editor')).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
  return id;
}

/** Styly čel, počet nožek pod dnem, listy výkresu a šablony profilu tyče. */
const facts = (page: Page, id: string) =>
  page.evaluate((cid) => {
    const m = window.__bim!.model();
    const c = m.cabinets[cid]!;
    const text = JSON.stringify(c.spaces);
    return {
      styled: text.match(/"styleId":"/g)?.length ?? 0,
      styles: new Set(text.match(/"styleId":"[^"]+"/g) ?? []).size,
      heights: text.match(/"drawerHeights":\[[^\]]+\]/)?.[0] ?? '',
      rails: text.match(/"profile":\{"id":"[^"]+","name":"([^"]+)"/)?.[1] ?? '',
      fittings: JSON.stringify(c.fittings ?? []),
      sheets: Object.keys((m as unknown as { sheets: object }).sheets).length,
    };
  }, id);

test(`${T}: zásuvky různých výšek, styl celé skříni i jednomu čelu, úchytka obrázkem`, async ({ page }) => {
  const id = await open(page, 'A1');
  await clickFront(page, 1200, 300);
  await tap(page, 'cm-group-cela');
  await shot(page, 'cela');
  await put(page, 'cm-drawer-2', '260');
  expect((await facts(page, id)).heights).toContain('260');
  await shot(page, 'cela-vysky');
  await page.keyboard.press('Control+z');
  await tap(page, 'cm-back');
  // První klik přihrádka, druhý její dvířka.
  await clickFront(page, 300, 1500);
  await clickFront(page, 300, 1500);
  await expect(page.getByTestId('cm-title')).toHaveText(/dvířka/i);
  await tap(page, 'cm-group-vzhled');
  await shot(page, 'vzhled');
  const before = await facts(page, id);
  await tap(page, 'cm-fn-st_hladke');
  expect((await facts(page, id)).styled).toBe(before.styled - 1);
  await tap(page, 'cm-scope-all', 'cm-fn-st_sklo');
  const glass = await facts(page, id);
  expect([glass.styled, glass.styles]).toEqual([before.styled, 1]);
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await facts(page, id)).styled).toBe(before.styled);

  await tap(page, 'cm-back', 'cm-group-uchytky', 'cm-fn-uchNah', 'cm-handle-length-192');
  await shot(page, 'uchytky');
});

test(`${T}: tyč s řezy profilů, viditelné nožky, výkres na list`, async ({ page }) => {
  const id = await open(page, 'A1');
  await clickFront(page, 2000, 1900);
  await expect(page.getByTestId('cm-set-rail')).toBeVisible();
  await shot(page, 'tyc');
  await tap(page, 'cm-rail-tube-25');
  expect((await facts(page, id)).rails).toContain('25');

  await tap(page, 'cm-unpick', 'cm-tab-pridat', 'cm-group-sokl');
  await shot(page, 'sokl');
  await tap(page, 'cm-fn-nozky', 'cm-under-count-6');
  await put(page, 'cm-under-front', '90');
  await shot(page, 'sokl-nozky');
  expect((await facts(page, id)).fittings).toContain('90');
  await tap(page, 'cm-back', 'cm-group-listy');
  await shot(page, 'listy');
  await tap(page, 'cm-back', 'cm-group-desky');
  await shot(page, 'desky');
  await tap(page, 'cm-back', 'cm-group-cela', 'cm-fn-posuvne');
  await shot(page, 'posuvne');

  await tap(page, 'cm-unpick', 'cm-tab-nastavit');
  await shot(page, 'nastavit');
  await tap(page, 'cm-set-materialy');
  await shot(page, 'materialy');
  await tap(page, 'cm-back', 'cm-set-vykres');
  await shot(page, 'vykres');
  // Výkres skříně na list a kóty po dílcích uživatel zrušil (STAV-nabytek bod 82).
  await expect(page.getByTestId('cm-legend')).toBeVisible();
  await expect(page.getByTestId('cm-sheet')).toHaveCount(0);
  await expect(page.getByTestId('cm-dims-chains')).toHaveCount(0);
});

test(`${T}: sestava – vzhled čel celé lince, jen vybranému kusu a zpět`, async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=menu-cela');
  await page.waitForFunction(() => !!window.__bim);
  // Střed prvního kusu linky v půdorysu.
  const at = await page.evaluate(() => {
    const m = window.__bim!.model();
    const c = m.cabinets[Object.values(m.furnitureAssemblies)[0]!.memberIds[0]!]!;
    const [w, d, a] = [c.corpus!.width / 2, c.corpus!.depth / 2, c.angle * (Math.PI / 180)];
    return {
      x: c.position.x + w * Math.cos(a) - d * Math.sin(a),
      y: c.position.y + w * Math.sin(a) + d * Math.cos(a),
    };
  });
  await expect(async () => {
    await page.evaluate(() => window.__bim!.setView(0.1, 120, 620));
    await clickAt(page, at.x, at.y);
    await expect(page.getByTestId('assembly-editor-open')).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByTestId('assembly-editor-open').click();
  await tap(page, 'cm-group-vzhled');
  const styled = () =>
    page.evaluate(() => {
      const m = window.__bim!.model();
      const ids = Object.values(m.furnitureAssemblies)[0]!.memberIds;
      return ids.map((id) => /"styleId":"/.test(JSON.stringify(m.cabinets[id]!.spaces ?? {})));
    });
  await tap(page, 'cm-fn-st_ramova');
  const all = (await styled()).filter(Boolean).length;
  expect(all).toBeGreaterThan(1);
  await shot(page, 'sestava-vzhled');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await styled()).filter(Boolean).length).toBe(0);
  await tap(page, 'asm-look-1', 'cm-fn-st_ramova');
  expect((await styled()).filter(Boolean).length).toBe(1);
  await shot(page, 'sestava-vzhled-kus');
  await tap(page, 'cm-back', 'cm-group-uchytky');
  await shot(page, 'sestava-uchytky');
  await tap(page, 'cm-back', 'cm-group-aidily');
  await shot(page, 'sestava-dily');
  // Etapa 7: nohy pod všemi kusy na podlaze.
  await tap(page, 'cm-unpick', 'cm-back', 'cm-group-sokl', 'cm-fn-nohySoustr');
  const legs = () =>
    page.evaluate(() => {
      const m = window.__bim!.model();
      const ids = Object.values(m.furnitureAssemblies)[0]!.memberIds;
      return ids.filter((id) => m.cabinets[id]!.fittings?.some((f) => f.kind === 'foot')).length;
    });
  expect(await legs()).toBeGreaterThan(1);
  await shot(page, 'sestava-sokl');
  await page.keyboard.press('Control+z');
  await expect.poll(legs).toBe(0);
});
