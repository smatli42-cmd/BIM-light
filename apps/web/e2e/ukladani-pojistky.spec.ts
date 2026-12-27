// Prohlížečové testy: pojistky ukládání z revize kódu (docs/revize/05-sandbox-start-ukladani.md).
import { expect, test } from './base.ts';
import { model, open, room } from './helpers.ts';

type Flag = { failIdb?: boolean };

test('revize 05-3: návrat k verzi neproběhne, když uložení do prohlížeče selže a uživatel zvolí Zrušit', async ({
  page,
}) => {
  // Zápis do úložiště prohlížeče jde na povel vypnout (jako plné úložiště).
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
      if ((window as unknown as Flag).failIdb) throw new Error('úložiště je plné');
      return put.apply(this, args);
    };
  });
  let asked = 0;
  page.on('dialog', (d) => {
    asked++;
    void d.dismiss();
  });
  await open(page);
  await room(page);
  await expect(page.getByTestId('project-title')).toHaveAttribute('title', /v prohlížeči uloženo/);
  const offset = (distance: number) =>
    page.evaluate((d) => {
      const h = window.__bim!;
      h.run('wall.offset', { wallId: Object.keys(h.model().elements)[0], distance: d });
    }, distance);
  await offset(500);
  await page.getByTestId('project-menu').click();
  await page.getByTestId('project-backups').click();
  await page.getByTestId('backups-auto').click();
  await expect(page.getByTestId('backup-item')).toHaveCount(2);
  await page.evaluate(() => ((window as unknown as Flag).failIdb = true));
  await offset(300);
  // Krátký otisk modelu: součet souřadnic začátků stěn (po posunu stěny se změní).
  const print = async () =>
    Object.values((await model(page)).elements).reduce((a, w) => a + w.path.start.x + w.path.start.y, 0);
  const changed = await print();
  await page.getByTestId('backup-restore').click();
  await expect.poll(() => asked).toBe(1);
  await expect(page.getByTestId('toast').first()).toBeVisible();
  expect(await print()).toBe(changed);
});
