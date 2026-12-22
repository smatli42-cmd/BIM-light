// Ruční editor vlastních šablon (PS6 a PS7 v docs/navrh-p2b-sablony.md, maketa docs/maketa-editor-sablon.md):
// stolek z kap. 4.3 postavený jen myší, čísly a vzorci; kóta šířky zkusí jinou míru; obrys dílu se nakreslí
// v Editoru 2D a s mírou se natáhne.
import { expect, test, type Page } from './base.ts';

const P = 'navrh-p2b-sablony';

const t = (page: Page, id: string) => page.getByTestId(id);

async function openScene(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?flags=editor-sablon&ukazka=editor-sablon');
  await page.waitForFunction(() => !!window.__bim);
}

/** Poslední šablona projektu (nová se přidá na konec). */
const template = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().itemTemplates!).at(-1)! as never as Template);

interface Template {
  readonly name: string;
  readonly params: readonly { readonly key: string; readonly default: unknown }[];
  readonly parts: readonly Record<string, unknown>[];
}

/** Pole potvrzené Enterem. */
async function fill(page: Page, id: string, value: string) {
  await t(page, id).click();
  await t(page, id).fill(value);
  await page.keyboard.press('Enter');
}

/** Editor stolku ze scény: výběr kusu v půdorysu a Upravit šablonu. */
async function openTable(page: Page) {
  await openScene(page);
  const at = await page.evaluate(() => {
    const it = Object.values(window.__bim!.model().items!)[0]!;
    return window.__bim!.toPage(it.point.x + 100, it.point.y - 250);
  });
  await page.mouse.click(at.x, at.y);
  await t(page, 'item-template-edit').click();
  await expect(t(page, 'tpl-title')).toContainText('Konferenční stolek');
}

async function newTemplate(page: Page) {
  await openScene(page);
  await t(page, 'pal-tool-item').click();
  await t(page, 'item-template-new').click();
  await expect(t(page, 'tpl-empty')).toBeVisible();
}

/** Míry stolku: tři výchozí přepíše, tloušťku desky, nohu a ano / ne police přidá. */
async function measures(page: Page) {
  await t(page, 'tpl-sec-measures-row').click();
  for (const [key, v] of [
    ['šířka', '1200'],
    ['hloubka', '600'],
    ['výška', '420'],
  ] as const) {
    await t(page, `tpl-measure-open-${key}`).click();
    await fill(page, 'tpl-m-default', v);
  }
  for (const [key, v] of [
    ['deska', '40'],
    ['noha', '50'],
  ] as const) {
    await t(page, 'tpl-add-measure').click();
    await fill(page, 'tpl-m-key', key);
    await expect(t(page, `tpl-measure-card-${key}`)).toBeVisible();
    await fill(page, 'tpl-m-default', v);
  }
  await t(page, 'tpl-add-measure').click();
  await fill(page, 'tpl-m-key', 'police');
  await expect(t(page, 'tpl-measure-card-police')).toBeVisible();
  await t(page, 'tpl-m-unit').selectOption('ano/ne');
}

/** Deska: zaoblený kvádr přes celou šířku a hloubku, nahoře. */
async function top(page: Page) {
  await t(page, 'tpl-add-roundedBox').click();
  for (const axis of ['x', 'y']) {
    await t(page, `tpl-place-${axis}`).click();
    await t(page, 'tpl-pl-fill').click();
  }
  await fill(page, 'tpl-f-dz', 'deska');
  await fill(page, 'tpl-f-z', 'výška - deska');
}

/** Čtyři nohy: jedna noha, kopie dozadu a zrcadlo do šířky. */
async function legs(page: Page) {
  await t(page, 'tpl-add-box').click();
  await t(page, 'tpl-f-dx-menu').click();
  await t(page, 'tpl-fm-measure').click();
  await t(page, 'tpl-fm-measure-noha').click();
  await t(page, 'tpl-f-dy-menu').click();
  await t(page, 'tpl-fm-twin').click();
  await fill(page, 'tpl-f-x', '30');
  await fill(page, 'tpl-f-y', '0');
  await t(page, 'tpl-place-z').click();
  await t(page, 'tpl-pl-stretchTo').click();
  await t(page, 'tpl-pl-stretchTo-p1').click();
  await t(page, 'tpl-ps-rep-row').click();
  await t(page, 'tpl-count-plus').click();
  await t(page, 'tpl-mirror-x').click();
  await expect(t(page, 'tpl-together')).toContainText('Dohromady 4 kusy');
}

async function shelf(page: Page) {
  await t(page, 'tpl-add-box').click();
  for (const [id, v] of [
    ['x', '30 + noha'],
    ['dx', 'šířka - 2*(30 + noha)'],
    ['y', 'noha'],
    ['dy', 'hloubka - 2*noha'],
    ['z', '150'],
    ['dz', 'deska/2'],
  ] as const)
    await fill(page, `tpl-f-${id}`, v);
  await t(page, 'tpl-ps-when-row').click();
  await t(page, 'tpl-when-when').click();
}

test(`${P} PS6: stolek z 4.3 jde postavit jen myší, čísly a vzorci; Zpět vrací po krocích`, async ({
  page,
}) => {
  await newTemplate(page);
  await measures(page);
  await top(page);
  await legs(page);
  await shelf(page);
  const done = await template(page);
  expect(done.params.map((m) => [m.key, m.default])).toEqual([
    ['šířka', 1200],
    ['hloubka', 600],
    ['výška', 420],
    ['deska', 40],
    ['noha', 50],
    ['police', 1],
  ]);
  expect(done.parts).toMatchObject([
    { x: '0', dx: 'šířka', y: '0', dy: 'hloubka', z: 'výška - deska', dz: 'deska' },
    { dx: 'noha', dy: 'noha', z: '0', dz: 'výška - deska', mirror: 'x', repeat: { dy: 'hloubka - noha' } },
    { x: '30 + noha', dx: 'šířka - 2*(30 + noha)', dz: 'deska/2', when: 'police' },
  ]);
  await expect(t(page, 'tpl-dim-šířka')).toContainText('1200');
  // Zpět po krocích: podmínka, výška police, její poloha.
  const last = async () => (await template(page)).parts[2]!;
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await last())['when']).toBeUndefined();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await last())['dz']).not.toBe('deska/2');
  expect((await last())['z']).toBe('150');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await last())['z']).toBe('0');
});

test(`${P} PS6: chybný vzorec zůstane v poli s nabídkou opravy, šablona se nezmění`, async ({ page }) => {
  await openTable(page);
  await t(page, 'tpl-sec-parts-row').click();
  await t(page, 'tpl-part-p').click();
  await fill(page, 'tpl-f-dx', 'šířkaa - 2*(30 + noha)');
  await expect(t(page, 'tpl-error')).toContainText('Neznámá míra „šířkaa“');
  await expect(t(page, 'tpl-note')).toContainText('podle posledního platného vzorce');
  expect((await template(page)).parts[2]).toMatchObject({ dx: 'šířka - 2*(30 + noha)' });
  await t(page, 'tpl-fix').click();
  await expect(t(page, 'tpl-error')).toHaveCount(0);
});

test(`${P} PS6: zkouška rozsahů ukáže nález a nabídnutá mez ho opraví`, async ({ page }) => {
  await openTable(page);
  await t(page, 'tpl-flex').click();
  await t(page, 'tpl-flex-výška-min').click();
  await expect(t(page, 'tpl-finding')).toContainText('Mezi díly Police a Deska zbývá 90 mm');
  await t(page, 'tpl-finding-fix').click();
  await expect(t(page, 'tpl-flex-výška-min')).toHaveText('310');
  await expect(t(page, 'tpl-finding')).toHaveCount(0);
});

test(`${P} PS7: klik na kótu šířky → 1400 překreslí náhled i kóty, výchozí míra zůstane`, async ({
  page,
}) => {
  await openTable(page);
  const stage = t(page, 'tpl-stage-front');
  const before = await stage.innerHTML();
  await t(page, 'tpl-dim-šířka').click();
  await t(page, 'tpl-dim-input-šířka').fill('1400');
  await page.keyboard.press('Enter');
  await expect(t(page, 'tpl-dim-šířka')).toContainText('1400');
  await expect(t(page, 'tpl-trial')).toContainText('šířka 1400');
  expect(await stage.innerHTML()).not.toBe(before);
  expect((await template(page)).params[0]).toMatchObject({ default: 1200 });
});

/** Bod kresby obrysu (mm od levého dolního rohu rámu) na stránce, až se plátno po změně okna ustálí. */
async function drawPoint(page: Page) {
  const canvas = t(page, 'editor2d-canvas');
  const place = async () =>
    JSON.stringify([await canvas.boundingBox(), JSON.parse((await canvas.getAttribute('data-view')) ?? '0')]);
  let last = '';
  await expect.poll(async () => last === (last = await place()), { intervals: [150] }).toBe(true);
  const [box, v] = JSON.parse(last) as [{ x: number; y: number }, { s: number; ox: number; oy: number }];
  return (x: number, y: number) => [box.x + v.ox + x * v.s, box.y + v.oy - y * v.s] as const;
}

const CORNERS = [
  [300, 0],
  [1200, 0],
  [1200, 600],
  [0, 600],
  [0, 200],
] as const;

test(`${P} PS7: obrys boku nakreslený v Editoru 2D se po návratu natáhne s mírou, jeden krok Zpět`, async ({
  page,
}) => {
  await openTable(page);
  await t(page, 'tpl-sec-parts-row').click();
  await t(page, 'tpl-part-d').click();
  await t(page, 'tpl-part-kind').selectOption('extrusion');
  const before = await template(page);
  await t(page, 'tpl-shape-draw').click();
  await expect(t(page, 'editor2d-title')).toHaveText('Editor 2D · Obrys dílu Deska');
  await expect(t(page, 'part-outline-check')).toContainText('Uzavřený obrys 1200 × 600 mm');
  // Dosavadní obdélník pryč, nový obrys se zkoseným rohem vpředu vlevo; rohy chytá rám dílu.
  await page.mouse.click(...(await drawPoint(page))(600, 600));
  await page.keyboard.press('Delete');
  await expect(t(page, 'part-outline-check')).not.toContainText('Uzavřený obrys');
  await page.keyboard.type('PL');
  await page.keyboard.press('Enter');
  // Nápověda příkazu se v užším okně zalomí a plátno se posune: poloha se měří u každého bodu.
  for (const [x, y] of [...CORNERS, CORNERS[0]!]) await page.mouse.click(...(await drawPoint(page))(x, y));
  await expect(t(page, 'part-outline-check')).toContainText('Uzavřený obrys 1200 × 600 mm');
  await t(page, 'editor2d-done').click();
  await expect(t(page, 'tpl-part-panel')).toBeVisible();
  const shape = (await template(page)).parts[0]!['shape'] as { contour: { points: number[][] } };
  // V kusu jde hloubka od zad k čelu: roh vpředu = největší y.
  const near = (x: number, y: number) =>
    shape.contour.points.some((q) => Math.abs(q[0]! - x) < 6 && Math.abs(q[1]! - y) < 6);
  expect(shape.contour.points).toEqual(
    expect.arrayContaining([
      [1200, 0],
      [0, 0],
      [1200, 600],
    ]),
  );
  expect(near(300, 600) && near(0, 400)).toBe(true);
  await t(page, 'tpl-dim-šířka').click();
  await t(page, 'tpl-dim-input-šířka').fill('1800');
  await page.keyboard.press('Enter');
  await expect(t(page, 'tpl-trial')).toContainText('šířka 1800');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await template(page)).parts[0]).toEqual(before.parts[0]);
});
