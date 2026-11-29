// Prohlížečové testy K3 – ruční kreslení krovu (zadání koordinátora 2026-11-29): schéma krovu v info boxu
// přepne roli, metody podle okna (v půdorysu zašedlé metody řezu a naopak), v okně řezu vaznice klikem jako
// průřez a sloupek dvěma kliky od stropu k vaznici – připojený k oběma; zvednutí vaznice ho protáhne; Undo.
import { expect, test, type Page } from '@playwright/test';

interface BeamRow {
  id: string;
  role: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
  startCut: { kind: string; elementId?: string };
  endCut: { kind: string; elementId?: string };
}
interface End {
  point: { z: number };
}

const beams = (page: Page) => page.evaluate(() => window.__bim!.query('beam.list', {})) as Promise<BeamRow[]>;
const ends = (page: Page, beamId: string) =>
  page.evaluate((id) => window.__bim!.query('beam.ends', { beamId: id }), beamId) as Promise<End[]>;

async function at(page: Page, u: number, z: number) {
  const c = page.getByTestId('section-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + u * v.s, y: box.y + v.oy - z * v.s };
}

async function clickSection(page: Page, u: number, z: number) {
  const p = await at(page, u, z);
  await page.mouse.move(p.x, p.y, { steps: 2 });
  await page.mouse.down();
  await page.mouse.up();
}

const disabled = (page: Page, value: string) =>
  page
    .getByTestId('beam-method')
    .locator(`option[value="${value}"]`)
    .evaluate((o) => (o as HTMLOptionElement).disabled);

test('K3 / klik ve schématu přepne nástroj; metody podle okna; sloupek v řezu připojený k vaznici a stropu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov-stolice');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tool-beam').click();
  await page.getByTestId('beam-schema-post').first().dispatchEvent('click');
  await expect(page.getByTestId('new-beam-role')).toHaveValue('post');
  await page.getByTestId('beam-schema-purlin').first().dispatchEvent('click');
  await expect(page.getByTestId('new-beam-role')).toHaveValue('purlin');
  // Půdorys: průřez kliknutím (jen řez) je zašedlý, na zeď jde.
  expect(await disabled(page, 'cross')).toBe(true);
  expect(await disabled(page, 'wall')).toBe(false);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
  await page.getByTestId('tool-beam').click();
  await expect.poll(() => disabled(page, 'wall')).toBe(true);
  expect(await disabled(page, 'cross')).toBe(false);
  // Vaznice v řezu = průřez kliknutím (výchozí metoda role v okně řezu), mimo vazby (u = 1000).
  const before = (await beams(page)).length;
  await clickSection(page, 1000, 2600);
  await expect.poll(async () => (await beams(page)).length).toBe(before + 1);
  const purlin = (await beams(page)).at(-1)!;
  expect(purlin.role).toBe('purlin');
  expect(Math.abs(purlin.end.y - purlin.start.y)).toBe(4200);
  // Sloupek: dva kliky od stropu ke spodnímu líci vaznice.
  await page.getByTestId('beam-schema-post').first().dispatchEvent('click');
  await clickSection(page, 1000, 0);
  await clickSection(page, 1000, 2400);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await beams(page)).length).toBe(before + 2);
  const post = (await beams(page)).at(-1)!;
  expect(post.role).toBe('post');
  expect(post.endCut.elementId).toBe(purlin.id);
  expect(post.startCut.kind).toBe('element');
  // Zvednutí vaznice protáhne sloupek; Undo vrátí.
  const top0 = Math.round((await ends(page, post.id))[1]!.point.z);
  await page.evaluate(
    (id) => window.__bim!.run('beam.move', { beamIds: [id], vector: { x: 0, y: 0, z: 300 } }),
    purlin.id,
  );
  await expect.poll(async () => Math.round((await ends(page, post.id))[1]!.point.z)).toBe(top0 + 300);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => Math.round((await ends(page, post.id))[1]!.point.z)).toBe(top0);
});

test('K3 / editor typů Trámy: tvar profilu IPE s tloušťkami, náhled průřezu', async ({ page }) => {
  await page.goto('./?ukazka=krov-stolice');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tool-beam').click();
  await page.getByTestId('new-beam-types').click();
  await page.getByTestId('beam-type-profile').selectOption('ipe');
  await expect(page.getByTestId('beam-type-profile-tw')).toBeVisible();
  await expect(page.getByTestId('beam-type-preview')).toContainText('I ');
});

test('pokyn uživatele 2026-11-29 / schéma krovu: scéna krov-schema, schéma přepne na Hambalek a Vzpěru', async ({
  page,
}) => {
  await page.goto('./?ukazka=krov-schema');
  await page.waitForFunction(() => !!window.__bim);
  const roles = (await beams(page)).map((b) => b.role);
  expect(roles).toEqual(expect.arrayContaining(['collarBeam', 'strut', 'post', 'purlin', 'collar']));
  await page.getByTestId('tool-beam').click();
  await page.getByTestId('beam-schema-collarBeam').first().dispatchEvent('click');
  await expect(page.getByTestId('new-beam-role')).toHaveValue('collarBeam');
  await page.getByTestId('beam-schema-strut').first().dispatchEvent('click');
  await expect(page.getByTestId('new-beam-role')).toHaveValue('strut');
});
