// Prohlížečový test ručního umístění v editoru skříně (docs/maketa-menu-nabytku.md, etapa 2; přepínač nabytek-menu):
// čalouněný panel a díl z knihovny skutečnou myší – na bok, do mezery mezi skříně, čísly z klávesnice, ve 3D, Esc a Zpět.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

const T = 'maketa-menu-nabytku';
const N = 'STAV-nabytek-menu / Čalounění v editoru';
type Mount = Record<string, unknown> & { kind: string };
type It = { id: string; mount?: Mount; params: Record<string, unknown> };

const items = (page: Page) =>
  page.evaluate(() =>
    Object.values((window.__bim!.model() as unknown as { items: Record<string, It> }).items),
  );

/** Snímek k porovnání s maketou: jen se zadanou složkou SNIMKY. */
async function shot(page: Page, name: string) {
  const dir = process.env['SNIMKY'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

/** Ukázka se dvěma moduly v sestavě s mezerou 900 mm, otevřený editor sestavy. */
async function openAssembly(page: Page) {
  await openFlag(page, '&flags=nabytek-menu&ukazka=calouneny-panel');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.__bim!.setView(0.15, 100, 600));
  await clickAt(page, 1500, 2700);
  await page.getByTestId('assembly-editor-open').click();
  await expect(page.getByTestId('assembly-menu')).toBeVisible();
}

/** Editor levého modulu té sestavy. */
async function openEditor(page: Page) {
  await openAssembly(page);
  await tap(page, 'cm-group-kusy');
  await page.locator('[data-testid^="asm-row-"]').first().click();
  await page.getByTestId('asm-open-piece').click();
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
}

const tap = (page: Page, testid: string) => page.getByTestId(testid).click();

/** Bod plochy (mm) na plátně rozvinuté desky nebo řady skříní. */
async function onSurface(page: Page, stage: string, x: number, y: number) {
  const el = page.getByTestId(stage);
  await expect(el).toHaveAttribute('data-local', /\[/);
  const box = (await el.boundingBox())!;
  const [x0, y0, x1, y1] = JSON.parse((await el.getAttribute('data-local'))!) as number[];
  return { x: box.x + x0! + ((x1! - x0!) * x) / 1000, y: box.y + y0! + ((y1! - y0!) * y) / 1000 };
}

async function click(page: Page, p: { x: number; y: number }) {
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await page.mouse.down();
  await page.mouse.up();
}

test(`${T} 1.9: panel na čelo myší – náhled, přichycení na osu, čísla z klávesnice, výběr a Zpět`, async ({
  page,
}) => {
  await openEditor(page);
  const before = (await items(page)).length;
  await tap(page, 'cm-group-calouneni');
  await shot(page, 'cal-deska');
  await tap(page, 'cm-fn-calPanel');
  await expect(page.getByTestId('cm-tool')).toContainText('Čalouněný panel');
  await page.getByTestId('cm-panel-width').fill('200');
  await page.getByTestId('cm-panel-width').press('Enter');
  await page.getByTestId('cm-panel-height').fill('300');
  await page.getByTestId('cm-panel-height').press('Enter');
  const main = page.getByTestId('cab-editor-main');
  const p = await frontPoint(page, 211, 500);
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await expect(main).toHaveAttribute('data-place', /"face"/);
  await shot(page, 'panel-celo-nahled');
  await page.keyboard.type('60');
  await page.keyboard.press('Tab');
  await page.keyboard.type('90');
  await expect(main).toHaveAttribute('data-place', /"u":/);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('cm-title')).toHaveText('Čalouněný panel');
  expect((await items(page)).length).toBe(before + 1);
  await expect(page.getByTestId('cm-item-left')).toHaveValue('60');
  await expect(page.getByTestId('cm-item-top')).toHaveValue('90');
  await shot(page, 'panel-nastavit');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await items(page)).length).toBe(before);
});

test(`${T} 5.1: panel na vnitřní stranu boku přes rozvinutou desku, přesun na druhou skříň a Esc`, async ({
  page,
}) => {
  await openEditor(page);
  await tap(page, 'cm-group-calouneni');
  await tap(page, 'cm-fn-calPanel');
  await page.getByTestId('cm-hold-piece').selectOption({ index: 1 });
  await page.getByTestId('cm-hold-board').selectOption({ label: 'Bok pravý' });
  await page.getByTestId('cm-hold-side').selectOption({ label: 'Vnější' });
  const face = page.getByTestId('cab-face-stage');
  await expect(face).toBeVisible();
  const p = await onSurface(page, 'cab-face-stage', 222, 520);
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await expect(face).toHaveAttribute('data-place', /"side":"right"/);
  await shot(page, 'panel-na-boku-nahled');
  await click(page, p);
  await expect(page.getByTestId('cm-title')).toHaveText('Čalouněný panel');
  await expect(page.getByTestId('cm-hold-side')).toHaveValue('right');
  await shot(page, 'panel-na-boku');
  // Esc při přesunu vrátí panel na místo a zase ho vybere.
  const was = JSON.stringify(await items(page));
  await tap(page, 'cm-item-move');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('cm-title')).toHaveText('Čalouněný panel');
  expect(JSON.stringify(await items(page))).toBe(was);
  // Jiná skříň výběrem; kresba ukáže její desku.
  await page.getByTestId('cm-hold-piece').selectOption({ label: 'Modul s dvířky' });
  await expect(page.getByTestId('cab-face-stage')).toBeVisible();
  await expect(page.getByTestId('cab-editor-title')).toContainText('Modul s dvířky');
});

test(`${T} 6.4: sedák klikem do mezery převezme šířku, výška sedu je pole`, async ({ page }) => {
  await openEditor(page);
  await tap(page, 'cm-group-calouneni');
  await tap(page, 'cm-fn-sedakMezi');
  const row = page.getByTestId('cab-row-stage');
  await expect(row).toBeVisible();
  const p = await onSurface(page, 'cab-row-stage', 1250, 400);
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await expect(row).toHaveAttribute('data-place', /"between"/);
  await shot(page, 'sedak-nahled');
  // Sedák patří sestavě: dlaždice otevřela její editor.
  await expect(page.getByTestId('assembly-menu')).toBeVisible();
  await click(page, p);
  await expect(page.getByTestId('cm-title')).toHaveText('Sedák mezi skříněmi');
  await expect(page.getByTestId('cm-item-width')).toHaveValue('896');
  await expect(page.getByTestId('cm-item-level')).toHaveValue('420');
  await shot(page, 'sedak-mezi');
  await page.getByTestId('cm-item-level').fill('400');
  await page.getByTestId('cm-item-level').press('Enter');
  const seat = async () =>
    (await items(page)).find((x) => x.mount?.kind === 'between' && x.mount['pose'] === 'seat')?.mount?.[
      'level'
    ];
  await expect.poll(seat).toBe(400);
});

test(`${T} 5.2: díl z knihovny na čelo, otočení mezerníkem, počet pod sebou`, async ({ page }) => {
  await openEditor(page);
  await tap(page, 'cm-group-aidily');
  await shot(page, 'dily');
  await tap(page, 'cm-dil-handleBar');
  await tap(page, 'cab-editor-small-section');
  await shot(page, 'dil-rez');
  await tap(page, 'cab-editor-small-front');
  const p = await frontPoint(page, 211, 600);
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await page.keyboard.press('Space');
  await click(page, p);
  await expect(page.getByTestId('cm-item-angle')).toHaveValue('90');
  const n = (await items(page)).length;
  await tap(page, 'cm-item-rows-plus');
  await expect.poll(async () => (await items(page)).length).toBe(n + 1);
  await shot(page, 'dil-nastavit');
  await tap(page, 'cm-unpick');
  await tap(page, 'cm-group-aidily');
  await tap(page, 'cm-ai-new');
  await page.getByTestId('cm-ai-text').fill('Kulatá řezaná rozeta s osmi lístky, na střed dvířek.');
  await expect(page.getByTestId('cm-ai-brief')).toContainText('rozeta s osmi lístky');
  await shot(page, 'dil-ai');
});

test(`${T} 1.9: panel ve 3D – náhled na ploše pod kurzorem a klik`, async ({ page }) => {
  await openEditor(page);
  await tap(page, 'cab-editor-small-3d');
  await tap(page, 'cm-group-calouneni');
  await tap(page, 'cm-fn-calPanel');
  const over = page.getByTestId('cab-place-3d');
  const box = (await over.boundingBox())!;
  const p = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await expect(async () => {
    await page.mouse.move(p.x + 5, p.y);
    await page.mouse.move(p.x, p.y, { steps: 3 });
    expect(await over.getAttribute('data-place')).toMatch(/"face"/);
  }).toPass();
  await shot(page, 'panel-3d-nahled');
  const n = (await items(page)).length;
  await click(page, p);
  await expect.poll(async () => (await items(page)).length).toBe(n + 1);
  await shot(page, 'panel-3d');
});

test(`${T} 1.9: panel v Řezu na bok a v Půdorysu na horní desku, tah ho posune po ploše`, async ({
  page,
}) => {
  await openEditor(page);
  await tap(page, 'cm-group-calouneni');
  for (const [kind, x, y, side] of [
    ['section', 225, 500, /"side":"(left|right)"/],
    ['plan', 400, 225, /"side":"top"/],
  ] as const) {
    await tap(page, `cab-editor-small-${kind}`);
    await tap(page, 'cm-fn-calPanel');
    const main = page.getByTestId('cab-editor-main');
    const p = await frontPoint(page, x, y);
    await page.mouse.move(p.x, p.y, { steps: 4 });
    await expect(main, kind).toHaveAttribute('data-place', side);
    const n = (await items(page)).length;
    await click(page, p);
    await expect.poll(async () => (await items(page)).length).toBe(n + 1);
    await shot(page, `panel-${kind}`);
    const mount = async () => JSON.stringify((await items(page)).at(-1)?.mount);
    const was = await mount();
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 20, p.y + 12, { steps: 4 });
    await page.mouse.move(p.x + 34, p.y + 20, { steps: 4 });
    await page.mouse.up();
    await expect.poll(mount, kind).not.toBe(was);
    await tap(page, 'cm-unpick');
    await tap(page, 'cm-group-calouneni');
  }
});

test(`${N} 1, 5: editor sestavy – výběr polštáře klikem, panel na stěnu za kusem a smazání`, async ({
  page,
}) => {
  await openAssembly(page);
  await shot(page, 'sestava');
  // Klik na polštář na dvířkách pravého modulu.
  await page.getByTestId('asm-stage-front').getByTestId('asm-soft-pic').nth(5).click();
  await expect(page.getByTestId('cm-item-pattern')).toBeVisible();
  await shot(page, 'sestava-panel');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('cm-unpick')).toHaveCount(0);
  await tap(page, 'cm-group-calouneni');
  await tap(page, 'asm-soft-panelZed');
  const face = page.getByTestId('cab-face-stage');
  await expect(face).toBeVisible();
  const p = await onSurface(page, 'cab-face-stage', 400, 2000);
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await expect(face).toHaveAttribute('data-place', /"behind"/);
  await shot(page, 'sestava-stena-nahled');
  const n = (await items(page)).length;
  await click(page, p);
  await expect.poll(async () => (await items(page)).length).toBe(n + 1);
  await expect(page.getByTestId('cm-title')).toHaveText('Čalouněný panel');
  await shot(page, 'sestava-stena');
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await items(page)).length).toBe(n);
  await tap(page, 'asm-small-3d');
  await expect(page.getByTestId('asm-stage').locator('canvas').first()).toBeVisible();
  await tap(page, 'cm-group-calouneni');
  await tap(page, 'asm-soft-calPanel');
  await shot(page, 'sestava-3d');
});

test(`${N} 2: v projektu má polštář jen souhrn, Upravit v editoru a Smazat`, async ({ page }) => {
  await openFlag(page, '&flags=nabytek-menu&ukazka=calouneny-panel');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.__bim!.setView(0.3, 200, 1000));
  await clickAt(page, 765, 2775);
  await expect(page.getByTestId('item-part-summary')).toContainText(
    'bok levý, vnější strana · 300 × 300 × 60 mm, 2 pole',
  );
  await expect(page.getByTestId('item-param-width')).toHaveCount(0);
  await shot(page, 'projekt-souhrn');
  await tap(page, 'item-editor-open');
  await expect(page.getByTestId('cm-title')).toHaveText('Čalouněný panel');
});
