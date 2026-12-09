// Prohlížečové testy vazby desky (základy 14, 16, 24; návrh deska-sleduje-stěny): podlaha klikem do místnosti,
// stav vazby v info boxu, úprava tvaru vazbu nezamkne, Zrušit vazbu odpojí hrany a Obnovit vazbu je naváže.
import { expect, test, type Page } from './base.ts';
import { allSlabs, type Model } from '@bim-light/core';
import { clickAt, clickPx, dragPx, model, open, px, room, selection } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

const slabs = async (page: Page) => allSlabs((await model(page)) as unknown as Model);
const maxX = (o: readonly { x: number }[]) => Math.round(Math.max(...o.map((p) => p.x)));

test.describe('vazba desky v aplikaci', () => {
  test('desky – vazba 7: S → Podle místnosti, klik do místnosti = podlaha vázaná na místnost', async ({
    page,
  }) => {
    await room(page);
    await page.evaluate(() => {
      const h = window.__bim!;
      h.run('room.create', { storeyId: h.storeyId(), point: { x: 2000, y: 1500 } });
    });
    await page.keyboard.press('s');
    await page.getByTestId('new-slab-type').selectOption({ label: 'P1 Podlaha anhydrit 150' });
    await page.getByTestId('slab-method-room').click();
    await clickAt(page, 1000, 1000);
    await expect.poll(async () => (await slabs(page)).length).toBe(1);
    const [s] = await slabs(page);
    expect([s!.slabFunction, s!.link?.kind, maxX(s!.outline)]).toEqual(['floor', 'room', 4000]);
  });

  test('navrh-deska-sleduje-steny / 6: info box – navázané hrany, úprava bodu nezamyká, Zrušit a Obnovit vazbu', async ({
    page,
  }) => {
    const walls = await room(page);
    await page.evaluate((wallIds) => {
      const h = window.__bim!;
      const typeId = Object.values(h.model().slabTypes).find((t) => t.name === 'ŽB strop 250')!.id;
      h.run('slab.create', { storeyId: h.storeyId(), typeId, walls: { wallIds } });
    }, walls);
    await clickAt(page, 2000, 1500);
    expect((await selection(page)).slabs).toHaveLength(1);
    await expect(page.getByTestId('slab-link')).toHaveText('navázáno 4 ze 4 hran na stěny');
    // Tažení rohu ven: šikmá hrana se stěny nedotýká, ostatní zůstanou navázané (bez zámku).
    await dragPx(page, await px(page, 4000, 3000), await px(page, 5000, 3000));
    await expect(page.getByTestId('slab-link')).toHaveText('navázáno 3 ze 4 hran na stěny');
    expect(maxX((await slabs(page))[0]!.outline)).toBe(5000);
    await page.getByTestId('slab-unlink').click();
    await expect(page.getByTestId('slab-link')).toContainText('odpojeno 4');
    await page.getByTestId('slab-restore-link').click();
    await expect(page.getByTestId('slab-link')).toHaveText('navázáno 3 ze 4 hran na stěny');
  });
});

const linked = async (page: Page, i = 0) =>
  ((await slabs(page))[i]!.edges ?? []).filter((e) => e.link).length;

test.describe('desky – ovládání hran (DS2)', () => {
  test('navrh-deska-sleduje-steny / 3.3 bod 1: Podle místnosti dá desku s funkcí podle typu', async ({
    page,
  }) => {
    await room(page);
    await page.evaluate(() => {
      const h = window.__bim!;
      h.run('room.create', { storeyId: h.storeyId(), point: { x: 2000, y: 1500 } });
    });
    await page.keyboard.press('s');
    await page.getByTestId('new-slab-type').selectOption({ label: 'D1 ŽB strop 250' });
    await page.getByTestId('slab-method-room').click();
    await clickAt(page, 1000, 1000);
    await expect.poll(async () => (await slabs(page)).length).toBe(1);
    const [s] = await slabs(page);
    expect([s!.slabFunction, s!.link?.kind]).toEqual(['structure', 'room']);
  });

  test('navrh-deska-sleduje-steny / 3.3 bod 2: Shift+klik na stěnu = deska po celém obvodu, po ose', async ({
    page,
  }) => {
    await room(page);
    await page.keyboard.press('s');
    await page.getByTestId('slab-method-walls').click();
    await page.getByTestId('slab-reference').selectOption('axis');
    await clickAt(page, 4100, 1500, 'Shift');
    await expect.poll(async () => (await slabs(page)).length).toBe(1);
    expect([await linked(page), maxX((await slabs(page))[0]!.outline)]).toEqual([4, 4150]);
  });

  test('navrh-deska-sleduje-steny / 3.3 bod 3: řetízek u hrany odpojí a obnoví, nabídka hrany mění čáru, odsazení a stěnu', async ({
    page,
  }) => {
    const walls = await room(page);
    await page.evaluate(() => {
      const h = window.__bim!;
      const typeId = Object.values(h.model().slabTypes).find((t) => t.name === 'Podlaha anhydrit 150')!.id;
      const outline = [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 3000 },
        { x: 0, y: 3000 },
      ];
      h.run('slab.create', { storeyId: h.storeyId(), typeId, outline });
    });
    await clickAt(page, 2000, 1500);
    // Znak vazby leží 14 px dovnitř od středu pravé hrany.
    const mid = await px(page, 4000, 1500);
    const mark = { x: mid.x - 14, y: mid.y };
    await clickPx(page, mark);
    await expect(page.getByTestId('slab-link')).toContainText('odpojeno 1');
    await clickPx(page, mark);
    await expect(page.getByTestId('slab-link')).toHaveText('navázáno 4 ze 4 hran na stěny');

    const menu = page.getByTestId('context-menu');
    const edge = await px(page, 4000, 1000);
    await clickPx(page, edge, 'right');
    await menu.getByText('Po: osa stěny').click();
    expect(maxX((await slabs(page))[0]!.outline)).toBe(4150);
    await clickPx(page, await px(page, 4150, 1000), 'right');
    await menu.getByText('Odsazení…').click();
    await page.getByTestId('value-edit').fill('50');
    await page.getByTestId('value-edit').press('Enter');
    expect(maxX((await slabs(page))[0]!.outline)).toBe(4100);
    await clickPx(page, await px(page, 4100, 1000), 'right');
    await menu.getByText('Odpojit od stěny').click();
    await expect(page.getByTestId('slab-link')).toContainText('odpojeno 1');
    await clickPx(page, await px(page, 4100, 1000), 'right');
    await menu.getByText('Navázat na stěnu…').click();
    await clickAt(page, 4200, 1000);
    await expect(page.getByTestId('slab-link')).toHaveText('navázáno 4 ze 4 hran na stěny');
    expect((await slabs(page))[0]!.edges?.[1]?.link?.wallIds).toEqual([walls[2]]);
  });
});
