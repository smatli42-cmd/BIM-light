// Revize 2026-12-24, třetí část: výkaz, profily, výkres obkladu, Editor typů a 3D vedle výkresu
// (docs/revize/2026-12-24-rozhrani.md, RR-19, 28, 31, 43, 48, 55, 56, 67, 70, 88, 112).
import { expect, test, type Page } from './base.ts';
import { model, open, run, typeKind } from './helpers.ts';
import { settingsPick } from './rozhrani-helpers.ts';
import { newView, viewGroup } from './contents-helpers.ts';
import { openTile, openTypeEditor } from './panel-helpers.ts';

const P = 'prirucka-vzhledu 6';
const Z = 'základ 6';

async function scene(page: Page, query: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./${query}`);
  await page.waitForFunction(() => !!window.__bim, undefined, { timeout: 30_000 });
}

/** Počítadlo překreslení pláten (každé kreslení nastaví měřítko plátna). */
async function countPaints(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { paints: number };
    w.paints = 0;
    const proto = CanvasRenderingContext2D.prototype;
    const before = proto.setTransform;
    proto.setTransform = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
      w.paints++;
      return (before as (...x: unknown[]) => void).apply(this, a);
    } as typeof proto.setTransform;
  });
  return () => page.evaluate(() => (window as unknown as { paints: number }).paints);
}

test(`${Z}: v okně výkazu jde Ctrl+Z a Ctrl+Y (RR-31)`, async ({ page }) => {
  await open(page);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-schedule-Výkaz stěn').click();
  await page.getByTestId('schedule-settings-toggle').click();
  const byItem = async () => (await model(page)).schedules['schedule-walls']!.itemize;
  const before = await byItem();
  await page.getByTestId('schedule-itemize').click();
  await expect.poll(byItem).toBe(!before);
  await page.keyboard.press('Control+z');
  await expect.poll(byItem).toBe(before);
  await page.keyboard.press('Control+y');
  await expect.poll(byItem).toBe(!before);
});

test('navrh-editor-2d ED5: dvojklik do rozměru profilu označí číslo, profil neotevře (RR-28)', async ({
  page,
}) => {
  await scene(page, '?ukazka=ed5');
  await openTile(page, 'library2d');
  await page.locator('[data-testid^="profile-item-"]').filter({ hasText: 'Trubka' }).click();
  const field = page.locator('[data-testid^="profile-dim-"]').first();
  await field.dblclick();
  await page.waitForTimeout(200);
  await expect(page.getByTestId('editor2d')).toHaveCount(0);
  await expect(field).toBeFocused();
});

async function openElevation(page: Page) {
  await scene(page, '?ukazka=deleni-steny');
  const name = await page.evaluate(() => {
    const all = window.__bim!.query('roomElevation.list', {}) as { name: string; face: string | null }[];
    return all.find((e) => e.face === null)!.name;
  });
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-elevation-${name}`).click();
  const canvas = page.getByTestId('elevation-canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(200);
  return { name, canvas };
}

test('navrh-pohled-steny-edit: štětec obkladu skončí se zavřením výkresu (RR-43)', async ({ page }) => {
  const { name, canvas } = await openElevation(page);
  const brush = page.getByTestId('elevation-tool-brush');
  await brush.click();
  await expect(brush).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-testid^="open-plan"], [data-testid^="open-storey"]').first().click();
  await expect(canvas).toHaveCount(0);
  await page.getByTestId(`open-elevation-${name}`).click();
  await expect(canvas).toBeVisible();
  await expect(brush).toHaveAttribute('aria-pressed', 'false');
});

test('základy 58-1: pohyb myši nad panely výkres obkladu nepřekresluje (RR-48)', async ({ page }) => {
  const { canvas } = await openElevation(page);
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.move(60, 500);
  await page.waitForTimeout(300);
  const paints = await countPaints(page);
  for (let i = 0; i < 20; i++) {
    await page.mouse.move(60 + i * 3, 500 + i);
    await page.waitForTimeout(20);
  }
  expect(await paints()).toBeLessThan(3);
});

test(`${P}: „Jiný kód…“ jde vzít zpět klávesou Esc i odchodem z pole (RR-56)`, async ({ page }) => {
  await scene(page, '?ukazka=editor-typu-okna');
  await openTypeEditor(page);
  await typeKind(page, 'openings');
  await page.getByTestId('window-type-O9').click();
  const head = page.getByTestId('fp-sec-dims-head');
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
  const pick = page.getByTestId('tf-code');
  const text = page.getByTestId('tf-code-text');
  await pick.selectOption({ label: 'Jiný kód…' });
  await text.press('Escape');
  await expect(pick).toBeVisible();
  await expect(page.getByTestId('type-hint')).toBeAttached();
  await pick.selectOption({ label: 'Jiný kód…' });
  await text.fill('78/98');
  await text.press('Escape');
  await expect(pick).toBeVisible();
  await pick.selectOption({ label: 'Jiný kód…' });
  await text.click();
  await page.getByTestId('type-name').click();
  await expect(pick).toBeVisible();
});

test('navrh-panel-tramu: věta pod náhledem popisuje vrstvu, jaká je teď (RR-55)', async ({ page }) => {
  await scene(page, '?ukazka=editor-typu-skladby');
  await openTypeEditor(page);
  await typeKind(page, 'walls');
  await page.getByTestId('window-type-S1').or(page.locator('.fp-type')).first().click();
  const hint = page.getByTestId('type-hint');
  const say = async () => {
    await page.getByTestId('type-name').hover();
    await page.getByTestId('layer-row-1').hover();
    await expect(hint).not.toBeEmpty();
    return (await hint.textContent())!;
  };
  const before = await say();
  await page.evaluate(() => {
    const m = window.__bim!.model();
    for (const c of Object.values(m.compositions))
      window.__bim!.run('composition.splitLayer', { compositionId: c.id, layerIndex: c.layers.length - 1 });
  });
  await expect.poll(say).not.toBe(before);
});

test(`${P}: název uloženého pohledu po Zpět ukáže platný název a znovu ho nezapíše (RR-67)`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('ct-views').click();
  await newView(page, 'from-window');
  await page.getByTestId('cl-rename-input').press('Enter');
  await viewGroup(page, 'Nastavení pohledu');
  const name = page.getByTestId('vs-name');
  const old = await name.inputValue();
  await name.fill('DSP půdorys');
  await name.press('Enter');
  await page.getByTestId('undo').click();
  await expect(name).toHaveValue(old);
  await name.click();
  await page.getByTestId('vs-folder').click();
  expect(Object.values((await model(page)).views).find((v) => v.saved)!.name).toBe(old);
});

test(`${Z}: nová sada je jeden krok Zpět (RR-70)`, async ({ page }) => {
  await open(page);
  const styles = async () => Object.keys((await model(page)).display.styles).length;
  const before = await styles();
  page.on('dialog', (d) => void d.accept('Moje sada'));
  await page.getByTestId('set-open').click();
  await page.getByTestId('set-new').click();
  await expect.poll(styles).toBe(before + 1);
  await page.getByTestId('undo').click();
  await expect.poll(styles).toBe(before);
});

test(`${P}: vymazaná výška řezu půdorysu nezapíše 0 (RR-19)`, async ({ page }) => {
  await open(page);
  const cut = () => page.evaluate(() => window.__bim!.model().views[window.__bim!.viewId()]!.cutPlane);
  const before = await cut();
  const field = page.getByTestId('ib-cut-plane');
  await field.fill('');
  await field.press('Enter');
  expect(await cut()).toBe(before);
});

test('pravidla-interakce / 3D: Delete ve 3D vedle výkresu smaže prvek, ne pohled z výkresu (RR-88)', async ({
  page,
}) => {
  await scene(page, '?ukazka=3d-na-vykrese&3d');
  await page.getByTestId('ct-sheets').click();
  await page.locator('[data-testid^="sheet-row-"]').first().dblclick();
  await expect(page.getByTestId('sheet-canvas')).toBeVisible();
  const sheets = () => page.evaluate(() => JSON.stringify(window.__bim!.model().sheets));
  const canvas = (await page.getByTestId('sheet-canvas').boundingBox())!;
  await page.mouse.click(canvas.x + canvas.width / 3, canvas.y + canvas.height / 2);
  await page.waitForFunction(() => !!window.__bim3d?.drawn(), undefined, { timeout: 30_000 });
  const at = await page.evaluate(() => {
    for (const id of Object.keys(window.__bim!.model().elements)) {
      const p = window.__bim3d!.hitOf(id);
      if (p) return p;
    }
    throw new Error('nic není ve 3D vidět');
  });
  const before = await sheets();
  await page.mouse.click(at.x, at.y);
  const picked = await page.evaluate(() => Object.values(window.__bim!.selection().kinds).flat()[0]!);
  await page.keyboard.press('Delete');
  await expect.poll(() => page.evaluate((id) => id in window.__bim!.model().elements, picked)).toBe(false);
  expect(await sheets()).toBe(before);
});

test(`${P}: Esc v zásadách řazení vrátí text a okno nechá otevřené (RR-112)`, async ({ page }) => {
  await open(page);
  await run(page, 'material.setJoinPolicy', { policy: 'Beton má přednost.' });
  await settingsPick(page, 'settings-priorities');
  const field = page.getByTestId('jp-policy');
  await field.fill('rozepsané');
  await field.press('Escape');
  await expect(field).toHaveValue('Beton má přednost.');
  await field.fill('Zdivo má přednost.');
  await page.getByTestId('undo').isVisible();
  await field.blur();
  await expect.poll(async () => (await model(page)).joinPriorities.policy).toBe('Zdivo má přednost.');
});
