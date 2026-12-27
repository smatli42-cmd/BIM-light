// Prohlížečový test: 3D pohled na výkrese (akceptační list 2026-12-22) – kamera v liště 3D okna, vložení
// z Organizátoru, kresba počítaná mimo hlavní vlákno, měřítko a šířka v panelu kresby. Ukázková data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { newView } from './contents-helpers.ts';

const T = '3D pohled na výkrese';
const SAMPLE = '?ukazka=3d-na-vykrese';

interface Camera {
  readonly position: { x: number; y: number; z: number };
  readonly target: { x: number; y: number; z: number };
  readonly height: number;
}
interface Drawing {
  readonly source: { kind: string; id: string };
  readonly at: { x: number; y: number };
}
interface Model {
  views: Record<string, unknown>;
  sheets: Record<string, { name: string; drawings: Drawing[] }>;
  views3d: Record<string, { id: string; name: string; projection: string; camera?: Camera; scale?: number }>;
}
const model = (page: Page) => page.evaluate(() => window.__bim!.model()) as unknown as Promise<Model>;
const view = async (page: Page, name: string) =>
  Object.values((await model(page)).views3d).find((v) => v.name === name)!;

async function start(page: Page, query: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./${query}`);
  await page.waitForFunction(() => !!window.__bim, undefined, { timeout: 30_000 });
}

/** Otevře 3D pohled z Obsahu a počká na první obraz. */
async function open3d(page: Page, name: string) {
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-3d-${name}`).click();
  await page.waitForFunction(() => !!window.__bim3d?.drawn(), undefined, { timeout: 30_000 });
}

const eye = (page: Page) => page.evaluate(() => window.__bim3d!.camera().position);

async function orbit(page: Page) {
  const box = (await page.getByTestId('window-3d').locator('canvas').first().boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 160, y + 20, { steps: 6 });
  await page.mouse.up();
}

test(`${T} 1: otáčení uložený pohled nezmění, Uložit pohled kamery ano, otevření kameru obnoví`, async ({
  page,
}) => {
  await start(page, '?ukazka=dum');
  await open3d(page, '3D');
  await page.getByTestId('view3d-camera').click();
  await page.getByTestId('view3d-from-south-west').click();
  // Směr z rohu je axonometrie, ale jen v okně; pohled (a výkres) ji dostane až uložením.
  await expect(page.getByTestId('view3d-axon')).toHaveClass(/active/);
  expect(await view(page, '3D')).toMatchObject({ projection: 'perspective' });
  expect((await view(page, '3D')).camera).toBeUndefined();
  await page.getByTestId('view3d-save-camera').click();
  expect((await view(page, '3D')).projection).toBe('axonometric');
  const saved = (await view(page, '3D')).camera!;
  const from = await eye(page);
  expect(from.x).toBeCloseTo(saved.position.x, 0);

  await orbit(page);
  await expect.poll(async () => Math.abs((await eye(page)).x - from.x)).toBeGreaterThan(500);
  expect((await view(page, '3D')).camera).toEqual(saved);
  await page.getByTestId('open-storey-1.NP').click();
  await open3d(page, '3D');
  await expect
    .poll(async () => page.evaluate(() => window.__bim3d!.camera().height))
    .toBeCloseTo(saved.height, 0);
});

/** Otevře ukázkový výkres a počká, až se dopočítají všechny kresby. */
async function openSheet(page: Page) {
  await page.getByTestId('ct-sheets').click();
  await page.getByText('3D pohledy domu').first().dblclick();
  await expect(page.getByTestId('sheet-canvas')).toHaveAttribute('data-pending', '0', { timeout: 60_000 });
}

async function clickDrawing(page: Page, name: string) {
  const id = (await view(page, name)).id;
  const sheet = Object.values((await model(page)).sheets).find((x) => x.name === '3D pohledy domu')!;
  const { at } = sheet.drawings.find((d) => d.source.id === id)!;
  const canvas = page.getByTestId('sheet-canvas');
  const box = (await canvas.boundingBox())!;
  const v = JSON.parse((await canvas.getAttribute('data-view'))!) as { s: number; ox: number; oy: number };
  await page.mouse.click(box.x + v.ox + at.x * v.s, box.y + v.oy - at.y * v.s);
  await expect(page.getByTestId('sheet-props-drawing')).toBeVisible();
}

test(`${T} 1: kamera uložená během procházky se dívá, kam se díval uživatel`, async ({ page }) => {
  await start(page, '?ukazka=dum');
  await open3d(page, '3D');
  await page.getByTestId('view3d-walk').click();
  await page.getByTestId('view3d-save-camera').click();
  const { position, target } = (await view(page, '3D')).camera!;
  expect(target.z).toBeCloseTo(position.z, 0);
  expect(Math.hypot(target.x - position.x, target.y - position.y)).toBeCloseTo(5000, 0);
});

test(`připomínka uživatele 2026-12-13: + Nový pohled z okna ze 3D okna je 3D pohled s kamerou a jde na výkres`, async ({
  page,
}) => {
  await start(page, '?ukazka=vykresy');
  await open3d(page, '3D');
  const before = await model(page);
  await orbit(page);
  const from = await eye(page);
  await page.getByTestId('ct-views').click();
  await newView(page, 'from-window');
  await expect.poll(async () => Object.keys((await model(page)).views3d).length).toBe(2);
  const after = await model(page);
  const made = Object.values(after.views3d).find((v) => !before.views3d[v.id])!;
  expect(made.camera!.position.x).toBeCloseTo(from.x, 0);
  expect(Object.keys(after.views)).toEqual(Object.keys(before.views));
  await expect(page.locator(`[data-testid="view-source"][data-name="${made.name}"]`)).toBeVisible();

  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  await org.getByTestId(`org-view-${made.name}`).dragTo(org.getByTestId('sheet-row-D.1.1.01'));
  const placed = async () => Object.values((await model(page)).sheets).flatMap((x) => x.drawings);
  await expect.poll(async () => (await placed()).some((d) => d.source.id === made.id)).toBe(true);
});

test(`${T} 2, 3, 10: výkres z ukázky – axonometrie má měřítko, perspektiva šířku, kresby se dopočítají`, async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await start(page, SAMPLE);
  await openSheet(page);
  await expect(page.getByTestId('sheet-canvas')).toHaveAttribute('data-drawings', '5');

  await clickDrawing(page, 'Pohled od zahrady');
  await page.getByTestId('sheet-drawing-width').fill('160');
  await page.getByTestId('sheet-drawing-width').press('Tab');
  await expect
    .poll(async () => (await view(page, 'Pohled od zahrady')) as { paperWidth?: number })
    .toMatchObject({ paperWidth: 160 });
  await expect(page.getByTestId('sheet-canvas')).toHaveAttribute('data-pending', '0', { timeout: 60_000 });

  await clickDrawing(page, 'Axonometrie domu');
  await expect(page.getByTestId('sheet-drawing-width')).toHaveCount(0);
  await page.getByTestId('sheet-drawing-open-3d').click();
  await expect(page.getByTestId('window-3d')).toBeVisible();
  expect(errors).toEqual([]);
});

test(`${T} 2: 3D pohled z Organizátoru tažením na výkres`, async ({ page }) => {
  await start(page, '?ukazka=vykresy');
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  const row = org.getByTestId('sheet-row-D.1.1.01');
  const before = Object.values((await model(page)).sheets).flatMap((x) => x.drawings).length;
  await org.getByTestId('org-3d-3D').dragTo(row);
  const all = () => model(page).then((m) => Object.values(m.sheets).flatMap((x) => x.drawings));
  await expect.poll(async () => (await all()).length).toBe(before + 1);
  expect((await all()).some((d) => d.source.kind === 'view3d')).toBe(true);
});
