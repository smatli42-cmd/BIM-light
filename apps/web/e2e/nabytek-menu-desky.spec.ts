// Prohlížečový test etapy 3 menu nábytku (docs/maketa-menu-nabytku.md 3.4–3.6 a 4; přepínač nabytek-menu): klik rovnou na
// desku – čalounění, háčky na boku, výřez s mírami, podpěra a kolečka; Nastavit desku se zámkem. Skutečnou myší.
import { expect, test, type Page } from './base.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

const T = 'maketa-menu-nabytku';
interface Fit {
  readonly id: string;
  readonly kind: string;
  readonly host: string;
  readonly side?: string;
}
interface Cab {
  readonly id: string;
  readonly mark: string;
  readonly elevation: number;
  readonly boards: readonly {
    readonly id: string;
    readonly name: string;
    readonly gen?: string;
    readonly locked?: boolean;
    readonly cutouts?: readonly { readonly width: number }[];
  }[];
  readonly fittings?: readonly Fit[];
}

const cab = (page: Page, mark: string) =>
  page.evaluate(
    (m) =>
      Object.values((window.__bim!.model() as unknown as { cabinets: Record<string, Cab> }).cabinets).find(
        (c) => c.mark === m,
      )!,
    mark,
  );

/** Snímek k porovnání s maketou: jen se zadanou složkou SNIMKY. */
async function shot(page: Page, name: string) {
  const dir = process.env['SNIMKY'];
  if (!dir) return;
  // Prostorový náhled se dokresluje až po otevření.
  if (name.endsWith('3d')) await page.waitForTimeout(2500);
  await page.screenshot({ path: `${dir}/${name}.png` });
}
const tap = (page: Page, testid: string) => page.getByTestId(testid).click();

async function openEditor(page: Page, mark: string) {
  await openFlag(page, '&flags=nabytek-menu&ukazka=menu-desky');
  await page.setViewportSize({ width: 1366, height: 768 });
  const { id } = await cab(page, mark);
  await page.evaluate((x) => window.__bim!.pickCabinets([x]), id);
  await page.evaluate(() => window.__bim!.setView(0.1, 200, 500));
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
}

/** Bod rozvinuté desky v mm od levého spodního rohu plochy. */
async function onFace(page: Page, x: number, y: number) {
  const el = page.getByTestId('cab-face-stage');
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

test(`${T} 3.5: vzor bez výběru, náhled pod kurzorem a klik na dvířka je očalouní; Zpět to vrátí`, async ({
  page,
}) => {
  await openEditor(page, 'E1');
  const before = (await cab(page, 'E1')).fittings!.length;
  await tap(page, 'cm-group-calouneni');
  await shot(page, 'calouneni');
  await tap(page, 'cm-fn-ca_kosoctverce');
  await expect(page.getByTestId('cm-tool')).toContainText('klikněte na desku');
  const p = await frontPoint(page, 1000, 1200);
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await expect(page.getByTestId('cab-editor-main')).toHaveAttribute('data-place', /upholstery-diamonds/);
  await shot(page, 'calouneni-nahled');
  await click(page, p);
  await expect(page.getByTestId('cm-title')).toHaveText('Čalounění');
  await expect(page.getByTestId('cm-tab-nastavit')).toHaveAttribute('aria-pressed', 'true');
  expect((await cab(page, 'E1')).fittings!.length).toBe(before + 1);
  await shot(page, 'calouneni-nastavit');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await cab(page, 'E1')).fittings!.length).toBe(before);
});

test(`${T} 3.6: vybraný bok, háčky na zvolenou stranu s mírami od hran; jsou v řezu, půdorysu i 3D`, async ({
  page,
}) => {
  await openEditor(page, 'E1');
  const p = await frontPoint(page, 9, 1300);
  await click(page, p);
  await expect(page.getByTestId('cm-title')).toHaveText('Bok levý');
  await shot(page, 'bok-pridat');
  await tap(page, 'cm-tab-nastavit');
  await shot(page, 'bok-nastavit');
  await tap(page, 'cm-tab-pridat');
  await tap(page, 'cm-group-kovani');
  await shot(page, 'doplnky');
  await tap(page, 'cm-fn-hacky');
  await expect(page.getByTestId('cab-face-stage')).toBeVisible();
  await page.getByTestId('cm-job-side').selectOption('right');
  const at = await onFace(page, 220, 1300);
  await page.mouse.move(at.x, at.y, { steps: 4 });
  await expect(page.getByTestId('cab-face-stage')).toHaveAttribute('data-place', /"side":"right"/);
  await shot(page, 'hacky-nahled');
  await click(page, at);
  await expect(page.getByTestId('cm-title')).toHaveText('Háček');
  const c = await cab(page, 'E1');
  const f = c.fittings!.at(-1)!;
  expect(f).toMatchObject({ kind: 'hook', side: 'right' });
  expect(c.boards.find((b) => b.id === f.host)?.name).toBe('bok levý');
  await shot(page, 'hacky-nastavit');
  await page.getByTestId('cab-editor-small-3d').click();
  await shot(page, 'hacky-3d');
});

test(`${T} 3.4: výřez do vybrané police s psanými mírami, úprava a smazání; vlastní obrys tam a zpět`, async ({
  page,
}) => {
  await openEditor(page, 'E1');
  const shelf = (await cab(page, 'E1')).boards.find((b) => b.cutouts?.length)!;
  await click(page, await frontPoint(page, 200, 1700));
  await expect(page.getByTestId('cm-title')).toHaveText('Police pevná');
  await tap(page, 'cm-tab-pridat');
  await tap(page, 'cm-fn-vyrez');
  await page.getByTestId('cm-job-width').fill('200');
  await page.getByTestId('cm-job-width').press('Enter');
  const at = await onFace(page, 500, 200);
  await page.mouse.move(at.x, at.y, { steps: 4 });
  await expect(page.getByTestId('cab-face-stage')).toHaveAttribute('data-place', /cutout.add/);
  await page.keyboard.type('300');
  await shot(page, 'vyrez-nahled');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('cm-back')).toContainText('Výřezy desky');
  const cuts = async () =>
    (await cab(page, 'E1')).boards.find((b) => b.id === shelf.id)!.cutouts!.map((x) => x.width);
  expect(await cuts()).toEqual([60, 200]);
  // Stránka výřezů ukáže desku čelem i s hotovými výřezy.
  await expect(page.getByTestId('cab-face-stage')).toBeVisible();
  await expect(page.getByTestId('face-mark')).toHaveCount(2);
  await shot(page, 'vyrezy');
  await page.locator('[data-testid^="cutout-remove-"]').last().click();
  await expect.poll(cuts).toEqual([60]);
  await tap(page, 'cm-back');
  await shot(page, 'police-nastavit');
  await tap(page, 'cm-board-hrany');
  await tap(page, 'board-outline-edit');
  await expect(page.getByTestId('cabinet-menu')).toBeHidden();
  await shot(page, 'obrys-editor');
  await page.getByRole('button', { name: 'Zahodit' }).click();
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
  await expect(page.getByTestId('cm-back')).toContainText('Tvar a hrany');
});

test(`${T} 4: změna rozměru zamkne, smazaný dílec jde obnovit; podpěra a kolečka obrázkem`, async ({
  page,
}) => {
  await openEditor(page, 'E1');
  const n = (await cab(page, 'E1')).boards.length;
  await click(page, await frontPoint(page, 9, 1500));
  await page.getByTestId('cm-tab-nastavit').click();
  await page.getByTestId('cabinet-board-length').fill('400');
  await page.getByTestId('cabinet-board-length').press('Enter');
  await expect(page.getByTestId('cm-lock')).toHaveText('Odemknout');
  await tap(page, 'cm-delete');
  await expect.poll(async () => (await cab(page, 'E1')).boards.length).toBeLessThan(n);
  await tap(page, 'cm-tab-nastavit');
  await tap(page, 'cm-set-zamky');
  await shot(page, 'zamky');
  await tap(page, 'cm-restore');
  await tap(page, 'cm-back');
  await tap(page, 'cm-tab-pridat');
  await tap(page, 'cm-group-desky');
  await shot(page, 'desky');
  await tap(page, 'cm-fn-trojuh');
  const p = await frontPoint(page, 200, 1700);
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await expect(page.getByTestId('cab-editor-main')).toHaveAttribute('data-place', /top-right/);
  await shot(page, 'podpera-nahled');
  await click(page, p);
  await expect(page.getByTestId('cm-title')).toHaveText('Podpěra');
  await tap(page, 'cm-unpick');
  await tap(page, 'cm-tab-pridat');
  await tap(page, 'cm-group-sokl');
  await tap(page, 'cm-fn-kolecka');
  await expect(page.getByTestId('cm-under-height')).toHaveValue('75');
  expect((await cab(page, 'E1')).elevation).toBe(75);
  await shot(page, 'sokl-kolecka');
});
