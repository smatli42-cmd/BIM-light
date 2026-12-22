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
  tag: { rows: string[]; outside: boolean; leader: boolean };
}
const tags = (page: Page, owner: Record<string, string>) =>
  page
    .evaluate((o) => window.__bim!.query('draft.list', o), owner)
    .then((all) => (all as Tag[]).filter((d) => d.tag));
/** Popisky půdorysu: nejdřív tři stejné skříně A01 zleva (uvnitř, s čárou, bez čáry), pak ostatní. */
const plan = async (page: Page) => {
  const all = await tags(page, { storeyId: await page.evaluate(() => window.__bim!.storeyId()) });
  const key = (t: Tag) => (t.tag.rows[0] === 'A01' ? t.shape.elbow.x : 1e6);
  return all.sort((a, b) => key(a) - key(b));
};

async function start(page: Page) {
  await openFlag(page, '&ukazka=popiska-nabytku');
  await expect.poll(async () => (await plan(page)).length).toBe(8);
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
  const own = page.getByTestId('label-own-leader');
  await expect(own).toHaveValue('type');
  // Písmo a výplň má typ, pole 2D kresby tu nejsou.
  await expect(page.getByTestId('draft-height')).toHaveCount(0);
  await clickAt(page, off.shape.elbow.x, off.shape.elbow.y, 'Shift');
  await expect(own).toHaveValue('');
  await own.selectOption('auto');
  await expect
    .poll(async () => (await plan(page)).slice(1, 3).map((t) => t.tag.leader))
    .toEqual([true, true]);
  await own.selectOption('off');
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
    .poll(async () => (await plan(page)).map((t) => [t.tag.rows[0], t.tag.leader]).sort())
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
  await expect(page.getByTestId('label-own-leader')).toBeVisible();
  expect((await inView())[1]!.shape.elbow).toEqual(before);
  await page.keyboard.press('Escape');
  await page.getByTestId('ib-group-popis-head').click();
  await page.getByTestId('section-furniture-labels').click();
  await expect.poll(async () => (await inView()).length).toBeGreaterThan(3);
});

test('STAV-interier Čísla za sebou 1, 4 / Popsat dá nové skříni volné číslo, Přečíslovat srovná řadu, jedno Zpět', async ({
  page,
}) => {
  await start(page);
  const marks = () =>
    page.evaluate(() => {
      const b = window.__bim!;
      const list = b.query('furniture.list', { storeyId: b.storeyId() }) as {
        name: string;
        mark: string;
        center: { x: number };
      }[];
      const row = list.filter((p) => /Šatní|Mělčí|Nová/.test(p.name));
      return row.sort((x, y) => x.center.x - y.center.x).map((p) => p.mark);
    });
  await expect.poll(marks).toEqual(['A01', 'A01', 'A01', 'A02']);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'cabinet.create', {
    ...{ storeyId, point: { x: 350, y: 3700 }, name: 'Nová', width: 140, height: 2000, depth: 600 },
  });
  await page.keyboard.press('Escape');
  const head = page.getByTestId('ib-group-popis-head');
  await head.click();
  await page.getByTestId('storey-furniture-labels').click();
  await expect(page.getByTestId('toast').last()).toHaveText('Přidána 1 popiska');
  await expect.poll(marks).toEqual(['A05', 'A01', 'A01', 'A01', 'A02']);
  await page.getByTestId('furniture-renumber').click();
  await expect(page.getByTestId('toast').last()).toHaveText('Nábytek je přečíslovaný za sebou');
  await expect.poll(marks).toEqual(['A01', 'A02', 'A02', 'A02', 'A03']);
  await expect.poll(async () => (await plan(page)).filter((t) => t.tag.rows[0] === 'A02').length).toBe(3);
  await page.keyboard.press('Control+z');
  await expect.poll(marks).toEqual(['A05', 'A01', 'A01', 'A01', 'A02']);
});
