// Prohlížečové testy popisky nábytku v kolečku (zadání uživatele 2026-12-22, STAV-interier „Popiska nábytku
// v kolečku“; scéna popiska-nabytku): tažení kolečka ven a zpět, odkazová čára v info boxu i pro víc popisek,
// nástroj Popiska hrotem do kusu, tažení v pohledu a Popsat všechen nábytek v pohledu.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, px, run } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

const P = 'STAV-interier Popiska nábytku v kolečku';

interface Tag {
  id: string;
  shape: { elbow: { x: number; y: number }; leader?: boolean };
  tag: { mark: string; outside: boolean; leader: boolean };
}
const tags = (page: Page, owner: Record<string, string>) =>
  page
    .evaluate((o) => window.__bim!.query('draft.list', o), owner)
    .then((all) => (all as Tag[]).filter((d) => d.tag));
const plan = async (page: Page) =>
  tags(page, { storeyId: await page.evaluate(() => window.__bim!.storeyId()) });

async function start(page: Page) {
  await openFlag(page, '&ukazka=popiska-nabytku');
  await expect.poll(async () => (await plan(page)).length).toBe(7);
  await page.evaluate(() => window.__bim!.setView(0.12, 60, 640));
}

test(`${P} 3 / tažení kolečka ven ze skříně: čára se objeví, po návratu zmizí`, async ({ page }) => {
  await start(page);
  const [first] = await plan(page);
  const { x, y } = first!.shape.elbow;
  const drag = async (a: [number, number], b: [number, number]) =>
    dragPx(page, await px(page, ...a), await px(page, ...b));
  // Chytí se kdekoli v kolečku, ne jen za střed.
  await drag([x + 120, y], [x + 120, y - 1000]);
  await expect.poll(async () => (await plan(page))[0]!.tag).toMatchObject({ outside: true, leader: true });
  await drag([x + 120, y - 1000], [x + 120, y]);
  await expect.poll(async () => (await plan(page))[0]!.tag).toMatchObject({ outside: false, leader: false });
});

test(`${P} 4 / Odkazová čára v info boxu pro víc popisek najednou`, async ({ page }) => {
  await start(page);
  const all = await plan(page);
  const [on, off] = [all[1]!, all[2]!];
  await clickAt(page, on.shape.elbow.x, on.shape.elbow.y);
  await expect(page.getByTestId('draft-leader')).toBeChecked();
  await expect(page.getByTestId('draft-link-mark')).toBeDisabled();
  await clickAt(page, off.shape.elbow.x, off.shape.elbow.y, 'Shift');
  const box = page.getByTestId('draft-leader');
  await expect(box).not.toBeChecked();
  await box.click();
  await expect
    .poll(async () => (await plan(page)).slice(1, 3).map((t) => t.tag.leader))
    .toEqual([true, true]);
  await box.click();
  await expect
    .poll(async () => (await plan(page)).slice(1, 3).map((t) => t.tag.leader))
    .toEqual([false, false]);
});

test(`${P} 1 / nástroj Popiska: hrot i druhý klik do kusu = kolečko na středu, mimo kus = s čárou`, async ({
  page,
}) => {
  await start(page);
  const all = await plan(page);
  const c = all[0]!.shape.elbow;
  await run(page, 'draft.delete', { draftIds: all.map((t) => t.id) });
  const place = async (to: [number, number]) => {
    await palTool(page, 'draftLabel');
    await clickAt(page, c.x + 150, c.y + 100);
    await clickAt(page, ...to);
    await page.keyboard.press('Enter');
  };
  await place([c.x - 200, c.y - 50]);
  await expect.poll(async () => (await plan(page)).map((t) => t.shape.elbow)).toEqual([c]);
  await place([c.x, c.y - 1200]);
  await expect
    .poll(async () => (await plan(page)).map((t) => [t.tag.mark, t.tag.leader]))
    .toEqual([
      ['A01', false],
      ['A01', true],
    ]);
});

test(`${P} 3 / pohled: tažení kolečka a Popsat všechen nábytek v pohledu`, async ({ page }) => {
  await start(page);
  const sectionId = await page.evaluate(
    () => Object.values(window.__bim!.model().sections).find((s) => s.name === 'Pohled na skříně')!.id,
  );
  await page.getByText('Pohled na skříně', { exact: false }).first().dblclick();
  const canvas = page.getByTestId('section-canvas');
  await expect(canvas).toBeVisible();
  const at = async (u: number, z: number) => {
    const box = (await canvas.boundingBox())!;
    const v = JSON.parse((await canvas.getAttribute('data-view')) ?? '{}') as {
      s: number;
      ox: number;
      oy: number;
    };
    return { x: box.x + v.ox + u * v.s, y: box.y + v.oy - z * v.s };
  };
  const inView = () => tags(page, { sectionId });
  const { x, y } = (await inView())[0]!.shape.elbow;
  await dragPx(page, await at(x + 100, y), await at(x + 100, y + 1500));
  await expect.poll(async () => (await inView())[0]!.tag).toMatchObject({ outside: true, leader: true });
  // Klik bez tažení popisku jen vybere.
  const before = (await inView())[1]!.shape.elbow;
  const p = await at(before.x + 80, before.y);
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId('draft-leader')).toBeVisible();
  expect((await inView())[1]!.shape.elbow).toEqual(before);
  await page.keyboard.press('Escape');
  await page.getByTestId('ib-group-popis-head').click();
  await page.getByTestId('section-furniture-labels').click();
  await expect.poll(async () => (await inView()).length).toBeGreaterThan(3);
});
