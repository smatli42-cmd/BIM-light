// Atyp A3c (navrh-atyp-nabytek-2 kap. 5 A3 bod 5, přepínač a3c, ukázka a3c): styl čela v panelu přihrádky –
// přiřazení stylu projektu dvířkům a úprava stylu, která změní všechna čela se stylem.
import { expect, test, type Page } from './base.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

/** Otevře editor skříně `mark` ze scény a3c a vybere přihrádku uprostřed čela. */
async function open(page: Page, mark: string) {
  await openFlag(page, '&flags=a3c&ukazka=a3c');
  const at = await page.evaluate((m) => {
    const c = Object.values(window.__bim!.model().cabinets ?? {}).find((x) => x.mark === m)!;
    const p = { x: c.position.x + 300, y: c.position.y + 280 };
    return { id: c.id, page: window.__bim!.toPage(p.x, p.y) };
  }, mark);
  await page.mouse.click(at.page.x, at.page.y);
  await page.getByTestId('cabinet-open-editor').click();
  const main = page.getByTestId('cab-editor-main');
  await expect.poll(async () => Number(await main.getAttribute('data-primitives'))).toBeGreaterThan(10);
  const mid = await frontPoint(page, 300, 450);
  await page.mouse.click(mid.x, mid.y);
  await page.keyboard.press('Tab');
  return at.id;
}

const stile = (page: Page, name: string) =>
  page.evaluate(
    (n) => Object.values(window.__bim!.model().frontStyles).find((s) => s.name === n) as { stile?: number },
    name,
  );

test('navrh-atyp-nabytek-2 / A3 5: dvířka K2 dostanou styl Rámová – dub; vlysy 80 změní i K1', async ({
  page,
}) => {
  const id = await open(page, 'K2');
  const pick = page.getByTestId('front-style-pick');
  await expect(pick).toBeVisible();
  await expect(page.getByTestId('glazing-props')).toHaveCount(0);
  await pick.selectOption({ label: 'Rámová – dub' });
  await expect
    .poll(() =>
      page.evaluate((cid) => {
        const m = window.__bim!.model();
        const s = m.cabinets[cid]!.spaces as { styleId?: string };
        return s.styleId && m.frontStyles[s.styleId]!.name;
      }, id),
    )
    .toBe('Rámová – dub');
  await page.getByTestId('front-style-stile').fill('80');
  await page.getByTestId('front-style-stile').press('Enter');
  await expect.poll(async () => (await stile(page, 'Rámová – dub')).stile).toBe(80);
  // Bez stylu: hladké čelo, panel prosklení se vrátí.
  await pick.selectOption('');
  await expect(page.getByTestId('glazing-props')).toBeVisible();
});
