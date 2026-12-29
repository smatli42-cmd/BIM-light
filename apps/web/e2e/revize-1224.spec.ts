// Revize 2026-12-24: chování polí v info boxech a oknech (příručka vzhledu 6) – Enter nebo odchod z pole potvrdí,
// Esc vrátí, prázdné číslo nezapíše 0, odmítnutá hodnota v poli nezůstane a rozepsaný text přežije překreslení.
import { expect, test, type Page } from './base.ts';
import { clickAt, model, open, run, typeKind, typeSection, viewMore, wall, walls } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';
import { comboMenu, openSection, openTypeEditor } from './panel-helpers.ts';

const P = 'prirucka-vzhledu 6';

async function oneWall(page: Page) {
  await open(page);
  const [id] = await page.evaluate(() => {
    const h = window.__bim!;
    return h.run('wall.create', {
      storeyId: h.storeyId(),
      typeId: h.typeId('Zdivo 300'),
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 6000, y: 0 } },
    });
  });
  await clickAt(page, 1000, 0);
  await expect(page.getByTestId('sel-thickness')).toBeVisible();
  return id as string;
}

test(`${P}: tloušťku stěny zapíše i odchod z pole (RR-16)`, async ({ page }) => {
  const id = await oneWall(page);
  const before = (await walls(page))[0]!.typeId;
  await page.getByTestId('sel-thickness').fill('450');
  await page.getByTestId('sel-thickness').press('Tab');
  await expect.poll(async () => (await model(page)).elements[id]!.typeId).not.toBe(before);
});

test(`${P}: Esc v čísle vrátí hodnotu, odchod z pole pak nic nezapíše (RR-15, RR-24)`, async ({ page }) => {
  const id = await oneWall(page);
  const field = page.getByTestId('h-base-offset');
  await field.fill('750');
  await field.press('Escape');
  await expect(field).toHaveValue('0');
  await field.blur();
  await field.fill('abc');
  await field.blur();
  await expect(field).toHaveValue('0');
  expect((await model(page)).elements[id]!.height.baseOffset).toBe(0);
});

test(`${P}: vymazané číslo se nezapíše jako 0 a pole ukáže platnou hodnotu (RR-19)`, async ({ page }) => {
  await oneWall(page);
  const cut = async () => Object.values((await model(page)).views)[0]!.cutPlane;
  const before = await cut();
  const field = page.getByTestId('cut-plane');
  await viewMore(page);
  await field.fill('');
  await field.blur();
  expect(await cut()).toBe(before);
  await expect(field).toHaveValue(String(before));
});

test(`${P}: rozepsaný název řezu přežije překreslení, zápis je jednou (RR-40)`, async ({ page }) => {
  await open(page);
  const [id] = await run(page, 'section.create', {
    points: [
      { x: 0, y: 1000 },
      { x: 5000, y: 1000 },
    ],
    direction: 'left',
  });
  await clickAt(page, 2500, 1000);
  const field = page.getByTestId('section-name');
  await field.fill('Řez schodištěm');
  await page.evaluate((x) => {
    const h = window.__bim!;
    h.run('section.update', { sectionId: x, depth: 4321 });
  }, id!);
  await expect(field).toHaveValue('Řez schodištěm');
  await field.press('Enter');
  expect((await model(page)).sections[id!]!.name).toBe('Řez schodištěm');
});

test(`${P}: záporná hloubka řezu se nezmění na neomezenou (RR-25)`, async ({ page }) => {
  await open(page);
  const [id] = await run(page, 'section.create', {
    points: [
      { x: 0, y: 1000 },
      { x: 5000, y: 1000 },
    ],
    direction: 'left',
    depth: 3000,
  });
  await clickAt(page, 2500, 1000);
  const field = page.getByTestId('section-depth');
  await field.fill('-200');
  await field.blur();
  expect((await model(page)).sections[id!]!.depth).toBe(3000);
  await expect(field).toHaveValue('3000');
  await field.fill('');
  await field.blur();
  expect((await model(page)).sections[id!]!.depth).toBeNull();
});

test(`${P}: vlastní měřítko zapíše i odchod z pole, Esc ne (RR-23)`, async ({ page }) => {
  await open(page);
  const scale = async () => Object.values((await model(page)).views)[0]!.scale;
  const select = page.getByTestId('ib-view-scale');
  await select.selectOption('custom');
  await page.getByTestId('ib-view-scale-custom').fill('35');
  await page.getByTestId('ib-view-scale-custom').press('Escape');
  expect(await scale()).not.toBe(35);
  await select.selectOption('custom');
  await page.getByTestId('ib-view-scale-custom').fill('35');
  await page.getByTestId('ib-view-scale-custom').blur();
  expect(await scale()).toBe(35);
});

test('navrh-hladiny-kategorie H1b: rozepsané přejmenování platí kombinaci, u které začalo (RR-14)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=hladiny-sede');
  await page.waitForFunction(() => !!window.__bim);
  await openSection(page, 'layers');
  const combos = await page.evaluate(() =>
    Object.values(window.__bim!.model().display.layerCombinations).map((c) => ({ id: c.id, name: c.name })),
  );
  const [a, b] = combos;
  await page.getByTestId('layer-combo-select').selectOption(a!.id);
  await comboMenu(page, 'layer-combo-rename');
  await page.getByTestId('layer-combo-name').fill('Moje kombinace');
  await page.getByTestId('layer-combo-select').selectOption(b!.id);
  await page.getByTestId('layer-combo-ok').click();
  const names = await page.evaluate(() =>
    Object.fromEntries(
      Object.values(window.__bim!.model().display.layerCombinations).map((c) => [c.id, c.name]),
    ),
  );
  expect(names[a!.id]).toBe('Moje kombinace');
  expect(names[b!.id]).toBe(b!.name);
});

const wallCount = async (page: Page) => (await walls(page)).length;

test('základ 6 / okna: Delete a Esc patří otevřenému oknu, i když v něm nic nemá fokus (RR-34, RR-61, RR-62)', async ({
  page,
}) => {
  await oneWall(page);
  for (const [button, dialog] of [
    ['storeys', 'storey-settings'],
    ['priorities', 'priorities-dialog'],
    ['dimensions', 'dim-settings-dialog'],
  ] as const) {
    await page.getByTestId('settings-open').click();
    await page.getByTestId(`settings-${button}`).click();
    await expect(page.getByTestId(dialog)).toBeVisible();
    // Zaostřený prvek zmizel nebo okno fokus nemá: klávesa míří na stránku.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Delete');
    expect(await wallCount(page)).toBe(1);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId(dialog)).toHaveCount(0);
    expect((await page.evaluate(() => window.__bim!.selection())).walls).toHaveLength(1);
  }
});

test('základ 6 / okna: Ctrl+Z v Nastavení podlaží vrátí změnu, jak okno slibuje (RR-63)', async ({
  page,
}) => {
  await oneWall(page);
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-storeys').click();
  const count = async () => Object.keys((await model(page)).storeys).length;
  const before = await count();
  await page.getByTestId('storey-insert-above').click();
  expect(await count()).toBe(before + 1);
  await page.keyboard.press('Control+z');
  expect(await count()).toBe(before);
  await page.keyboard.press('Control+y');
  expect(await count()).toBe(before + 1);
});

test('pravidla-interakce / Esc: otevřená nabídka se zavře a výběr zůstane (RR-69)', async ({ page }) => {
  await oneWall(page);
  for (const [button, menu] of [
    ['view-more', 'view-more-menu'],
    ['phase-menu', 'phase-menu-menu'],
    ['project-menu', 'project-new'],
  ] as const) {
    if (button === 'phase-menu' && !(await page.getByTestId(button).isVisible())) continue;
    await page.getByTestId(button).click();
    await expect(page.getByTestId(menu)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId(menu)).toBeHidden();
    expect((await page.evaluate(() => window.__bim!.selection())).walls).toHaveLength(1);
  }
});

const labelRows = (page: Page) =>
  page.evaluate(() => JSON.stringify(Object.values(window.__bim!.model().display.labelTypes ?? {})));

async function openRows(page: Page) {
  await openFlag(page, '&ukazka=popisky');
  await openTypeEditor(page);
  await typeKind(page, 'labels');
  await page.getByTestId('window-type-new').click();
  await page.getByTestId('label-type-new-furniture').click();
  await typeSection(page, 'rows');
  await page.getByTestId('label-row-new').click();
}

test(`${P}: pevný text popisky se zapíše i klikem na jiný řádek (RR-29)`, async ({ page }) => {
  await openRows(page);
  const field = page.getByTestId('label-row-1-text-0');
  await field.click();
  await field.fill('dub masiv');
  await page.getByTestId('label-row-0-frame').click({ position: { x: 3, y: 3 } });
  await expect.poll(() => labelRows(page)).toContain('dub masiv');
});

test('prirucka-vzhledu 6: rozepsaná tloušťka platí stěně, u které se psala, ne té, na kterou se kliklo (RR-113)', async ({
  page,
}) => {
  await open(page);
  const a = await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
  const b = await wall(page, { x: 0, y: 2000 }, { x: 4000, y: 2000 });
  const c = await wall(page, { x: 0, y: 3500 }, { x: 4000, y: 3500 });
  const thick = async (id: string) => {
    const m = await model(page);
    const type = m.wallTypes[m.elements[id]!.typeId]!;
    const comp = m.compositions[type.bands[0]!.compositionId!]!;
    return comp.layers.reduce((sum, l) => sum + (l.thickness ?? 0), 0);
  };
  await page.keyboard.press('Escape');
  await clickAt(page, 2000, 0);
  const field = page.getByTestId('sel-thickness');
  const [old, next] = [await thick(b), (await thick(a)) + 65];
  await field.fill(String(next));
  await clickAt(page, 700, 2000); // mimo dočasnou kótu uprostřed
  await expect.poll(() => thick(a)).toBe(next);
  expect([await thick(b), await thick(c)]).toEqual([old, old]);
  await expect(field).toHaveValue(String(old));
});

test('prirucka-vzhledu 6: Esc v zadané mezi základů vrátí číslo a odchod z pole nic nezapíše (RR-114)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=zaklady-kontrola');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByRole('tab', { name: 'Pohledy' }).click();
  await page.locator('[data-testid="saved-view"][data-name="Základy"]').click();
  await page.getByTestId('ib-group-zaklady-meze-head').click();
  const field = page.getByTestId('foundation-rule-depthOuter');
  const old = await field.inputValue();
  const before = await page.evaluate(() => JSON.stringify(window.__bim!.model()));
  await field.fill('555');
  await field.press('Escape');
  await expect(field).toHaveValue(old);
  await field.blur();
  expect(await page.evaluate(() => JSON.stringify(window.__bim!.model()))).toBe(before);
});

test('koncepce-rozhrani D: různé tloušťky stěn ukážou „různé“, Enter nic nezapíše a napsané číslo je sjednotí (RR-16)', async ({
  page,
}) => {
  await open(page);
  const a = await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
  const b = await wall(page, { x: 0, y: 2000 }, { x: 4000, y: 2000 });
  await run(page, 'wall.setThickness', { wallIds: [b], thickness: 365 });
  const types = async () => {
    const m = await model(page);
    return [a, b].map((id) => m.elements[id]!.typeId);
  };
  expect(new Set(await types()).size).toBe(2);
  await page.keyboard.press('Escape');
  await clickAt(page, 700, 0);
  await clickAt(page, 700, 2000, 'Shift');
  const field = page.getByTestId('sel-thickness');
  await expect(field).toHaveValue('');
  await expect(field).toHaveAttribute('placeholder', 'různé');
  await field.press('Enter');
  expect(new Set(await types()).size).toBe(2);
  await field.fill('365');
  await field.press('Enter');
  await expect.poll(async () => new Set(await types()).size).toBe(1);
});

test('základ 6: 3D vedle výkazu vrátí na Ctrl+Z jeden krok, ne dva (dodatek k RR-31 a RR-88)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-schedule-Výkaz stěn').click();
  await expect(page.getByTestId('schedule-dialog')).toBeVisible();
  await viewMore(page);
  await page.getByTestId('show-3d-all').click();
  await page.waitForFunction(() => !!window.__bim3d?.drawn(), undefined, { timeout: 30_000 });
  const names = () => page.evaluate(() => Object.values(window.__bim!.model().storeys).map((x) => x.name));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'storey.update', { storeyId, name: 'První' });
  await run(page, 'storey.update', { storeyId, name: 'Druhý' });
  const box = (await page.getByTestId('window-3d').locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + 20, box.y + box.height - 20);
  await page.keyboard.press('Control+z');
  await expect.poll(names).toContain('První');
  await page.waitForTimeout(100);
  expect(await names()).toContain('První');
});
