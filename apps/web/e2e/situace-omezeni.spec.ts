// Prohlížečové testy okna Ochrany a omezení v místě (navrh-situace kap. 8, etapa S4) s falešnými odpověďmi služeb.
import { LIMIT_HOSTS, limitAnswer } from '../src/ui/site/fake-limits.ts';
import { expect, test, type Page } from './base.ts';

/** Falešná síť; `down` = služba, která neodpovídá. Vrací adresy, které program volal. */
async function fakeNet(page: Page, state: { down?: string }) {
  const asked: string[] = [];
  await page.route(LIMIT_HOSTS, (route) => {
    const url = route.request().url();
    asked.push(url);
    if (state.down && url.includes(state.down)) return route.abort();
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, body: limitAnswer(url) });
  });
  return asked;
}

async function openLimits(page: Page) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=situace-omezeni');
  await page.getByTestId('ct-views').click();
  await page.getByTestId('saved-view').filter({ hasText: 'Koordinační situace' }).click();
  await page.getByTestId('ib-group-sit-ochrany-head').click();
  await page.getByTestId('limits-open').click();
  await expect(page.getByTestId('limits-dialog')).toBeVisible();
}

test('navrh-situace S4 1, 2: seznam z projektu bez dotazu, po Zjistit znovu mlčící služba nechá starší údaj', async ({
  page,
}) => {
  const asked = await fakeNet(page, { down: 'geoportal.npu.cz' });
  await openLimits(page);
  await expect(page.getByTestId('limit-zone')).toHaveAttribute('data-state', 'yes');
  await expect(page.getByTestId('limit-zone')).toContainText('Vinohrady, Žižkov, Vršovice');
  await expect(page.getByTestId('limit-flood')).toHaveAttribute('data-state', 'no');
  await expect(page.getByTestId('limit-plan-link')).toHaveAttribute(
    'href',
    'https://uzemniplanovani.gov.cz/',
  );
  await expect(page.getByTestId('limits-dialog')).toContainText('nenahrazuje vyjádření úřadů');
  expect(asked).toEqual([]);

  await page.getByTestId('limits-find').click();
  await expect(page.getByTestId('limits-find')).toHaveText('Zjistit znovu');
  await expect(page.getByTestId('limit-tree')).toHaveAttribute('data-state', 'no');
  await expect(page.getByTestId('limit-zone')).toContainText('údaj z 25. 12. 2026');
  expect(asked.length).toBeGreaterThan(20);
});

test('navrh-situace S4 3: seznam vložím na výkres, je tam zdroj i den', async ({ page }) => {
  const asked = await fakeNet(page, {});
  await openLimits(page);
  await page.getByTestId('limits-place').click();
  await expect(page.getByTestId('limits-place-sheet').filter({ hasText: 'už tam je' })).toHaveCount(1);
  await page.getByTestId('limits-place-new').click();
  await expect(page.getByTestId('limits-dialog')).toHaveCount(0);
  await expect(page.getByTestId('infobox')).toContainText('Ochrany a omezení');
  expect(asked).toEqual([]);
});
