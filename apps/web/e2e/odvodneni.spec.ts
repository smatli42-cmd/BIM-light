// Plochá střecha P3 (STAV-plocha-strecha, za přepínačem ?flags=odvodneni): klikem jako uživatel – sekce Spád
// s typy vpustí a varováním kontroly, typ vpusti výběrem, přepad klikem k atice, úžlabí dvěma kliky.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';

const P = 'STAV-plocha-strecha P3';

const drainage = (page: Page) =>
  page.evaluate(() => {
    const h = window.__bim!;
    const slab = Object.values(h.model().elements).find(
      (e) => e.category === 'slab' && (e as { slabFunction?: string }).slabFunction === 'roof',
    );
    return h.query('slab.drainage', { slabId: slab!.id }) as {
      drains: { label: string; typeId: string | null }[];
      lines: { kind: string }[];
      scuppers: unknown[];
    };
  });

async function openRoof(page: Page) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?flags=odvodneni&ukazka=odvodneni');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-storey-Střecha').click();
  await page.evaluate(() => window.__bim!.setView(0.05, 200, 700));
  await clickAt(page, 6000, 1500);
  await expect(page.getByTestId('slab-drainage')).toBeVisible();
}

test(`${P} 1, 4: sekce Spád – typy V1 / V2, varování vpusti u atiky; typ vpusti výběrem`, async ({
  page,
}) => {
  await openRoof(page);
  await expect(page.getByTestId('drain-types').locator('li')).toHaveCount(2);
  await expect(page.getByTestId('drainage-issues')).toContainText('Vpusť V2 je 700 mm od atiky');
  await page.getByTestId('drain-type').nth(1).selectOption({ label: 'V1' });
  await expect.poll(async () => (await drainage(page)).drains.map((d) => d.label)).toEqual(['V1', 'V1']);
});

test(`${P} 2, 8: Osadit přepad… klikem k atice, úžlabí dvěma kliky`, async ({ page }) => {
  await openRoof(page);
  await expect(page.getByTestId('scupper-count')).toHaveText('1');
  await page.getByTestId('scupper-tool').click();
  await clickAt(page, 6000, 8100);
  await expect.poll(async () => (await drainage(page)).scuppers.length).toBe(2);
  await page.keyboard.press('Escape');
  await clickAt(page, 6000, 1500);
  await page.getByTestId('drainage-line-valley').click();
  await clickAt(page, 9000, 1500);
  await clickAt(page, 9000, 3000);
  await expect
    .poll(async () => (await drainage(page)).lines.map((l) => l.kind))
    .toEqual(['valley', 'ridge', 'valley']);
});
