// Revize 68-1: každá ukázka se otevře v prohlížeči a z Obsahu se v ní přepnou všechna okna – půdorys každého
// podlaží, každý řez a každý pohled (i automatické pohledy kolem budovy). Test nic neměří ani nekliká do
// výkresu; hlídá jen to, že se okno otevře a stránka při tom neohlásí chybu (společný základ base.ts, revize
// 67-1: výjimka, hláška „Nastala chyba“, pád části rozhraní) a že kresba nic nevynechala (revize 34-1).
// Jádro totéž hlídá testem samples/samples-draw-<k>.test.ts (revize 45-1); tady navíc plátno, okna a panely.
// Nepokrývá: 3D okna a výkazy (mají vlastní testy) a pohledy uložené v záložce Pohledy.
import { SAMPLES } from '@bim-light/core';
import { expect, test, type Page } from './base.ts';
import { expandAll } from './contents-helpers.ts';

/** Počká na překreslení plátna (dva snímky po změně stavu). */
const painted = (page: Page) =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));

async function openAll(page: Page, prefix: string): Promise<number> {
  const buttons = page.locator(`[data-testid^="${prefix}"]`);
  const n = await buttons.count();
  for (let i = 0; i < n; i++) {
    const b = buttons.nth(i);
    await b.click();
    await expect(b, `okno „${await b.getAttribute('data-testid')}“ se otevře`).toHaveAttribute(
      'aria-current',
      'true',
    );
    await painted(page);
    await expect(page.getByTestId('guard-error')).toHaveCount(0);
    await expect(page.getByTestId('skipped-notice')).toHaveCount(0);
  }
  return n;
}

for (const sample of SAMPLES)
  test(`revize 68-1: ukázka „${sample.key}“ – půdorysy, řezy a pohledy z Obsahu se otevřou bez chyby`, async ({
    page,
  }) => {
    // Široké okno: Obsah stojí vedle výkresu a otevřením pohledu se nezavře (na malém ho hlídá rozhrani-sekce 3).
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto(`./?ukazka=${sample.key}`);
    await page.waitForFunction(() => !!window.__bim);
    await expect(page.getByTestId('contents')).toBeVisible();
    await expandAll(page);
    await painted(page);
    expect(await openAll(page, 'open-storey-')).toBeGreaterThan(0);
    await openAll(page, 'open-section-');
    // Zpět na půdorys: po řezech a pohledech se musí dát vrátit.
    await page.locator('[data-testid^="open-storey-"]').first().click();
    await painted(page);
    await expect(page.getByTestId('drawing-canvas')).toBeVisible();
    await expect(page.getByTestId('guard-error')).toHaveCount(0);
  });
