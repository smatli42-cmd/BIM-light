// Doplňky stolu jako předměty (navrh-jednotny-predmet J3, akceptační list v docs/STAV-predmet.md, bod 6):
// v editoru stolu ze scény atyp-stoly obrázek Kabelová průchodka ve skupině Doplňky desky čeká na klik do desky v půdorysu
// (item.place na desce, u / v v soustavě desky), × v seznamu Doplňky desky kus smaže (item.delete).
import { expect, test } from './base.ts';
import { addGroup, openFlag } from './nabytek-helpers.ts';

interface Acc {
  id: string;
  mount?: { u?: number; v?: number };
}

test('navrh-jednotny-predmet J3 6: editor stolu – průchodka klikem do desky, × ji smaže', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=atyp-stoly');
  const at = await page.evaluate(() => {
    const c = Object.values(window.__bim!.model().cabinets ?? {}).find((x) => x.table?.shape === 'rect')!;
    const a = (c.angle * Math.PI) / 180;
    const p = {
      x: c.position.x + 300 * Math.cos(a) - 200 * Math.sin(a),
      y: c.position.y + 300 * Math.sin(a) + 200 * Math.cos(a),
    };
    return { id: c.id, page: window.__bim!.toPage(p.x, p.y) };
  });
  await page.mouse.click(at.page.x, at.page.y);
  await page.getByTestId('cabinet-open-editor').click();
  await addGroup(page, 'doplnky');
  const list = page.locator('.table-acc li');
  await expect(list).toHaveCount(3);
  const items = () =>
    page.evaluate(
      (cid) =>
        (window.__bim!.query('cabinet.table', { cabinetId: cid }) as { tables: { items: Acc[] }[] })
          .tables[0]!.items,
      at.id,
    );
  const before = (await items()).map((x) => x.id);

  await page.getByTestId('cm-page').getByTestId('cm-fn-pruchodka').click();
  await expect(page.getByTestId('cm-fn-pruchodka')).toHaveAttribute('aria-pressed', 'true');
  // Velký pohled se přepne na půdorys (rovina desky); vstup plátna se napojí až po překreslení.
  await expect(page.locator('strong', { hasText: /^Půdorys$/ })).toBeVisible();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  // Editor stolu ukazuje celou desku přes střed plátna; klik kousek vedle středu padne do desky.
  const box = (await page.getByTestId('cab-editor-main').boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.42, box.y + box.height * 0.5);
  await addGroup(page, 'doplnky');
  await expect(list).toHaveCount(4);
  const added = (await items()).find((x) => !before.includes(x.id))!;
  expect(added.mount?.u).toBeGreaterThan(0);

  await page.getByTestId(`table-acc-${added.id}`).getByRole('button', { name: 'Odebrat doplněk' }).click();
  await expect(list).toHaveCount(3);
  expect((await items()).map((x) => x.id)).toEqual(before);
});
