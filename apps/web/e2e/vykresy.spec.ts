// Prohlížečový test: výkresy V2 (návrh výkresových listů 3.3–3.6) za ?flags=vykresy – Obsah › Výkresy,
// okno výkresu (tah kresby s přichycením, Zpět, údaje výkresu) a Organizátor (tažení podlaží → Pohledy →
// Výkresy). Ukázková data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';

const T = 'navrh-vykresove-listy / V2';

interface Model {
  sheets: Record<
    string,
    {
      id: string;
      number?: string;
      data: Record<string, string>;
      drawings: { id: string; at: { x: number; y: number } }[];
    }
  >;
  views: Record<string, { saved: boolean; name: string }>;
}
const model = (page: Page) => page.evaluate(() => window.__bim!.model()) as unknown as Promise<Model>;

async function openSheets(page: Page, query: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./${query}`);
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-sheets').click();
  await expect(page.getByTestId('content-sheets')).toBeVisible();
}

test(`${T}: bez přepínače je záložka Výkresy zašedlá`, async ({ page }) => {
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  await expect(page.getByTestId('ct-sheets')).toBeDisabled();
});

test(`${T}: výkres z ukázky – otevřít, posunout kresbu tahem, Zpět, vypracoval z projektu`, async ({
  page,
}) => {
  await openSheets(page, '?flags=vykresy&ukazka=vykresy');
  await page.getByTestId('sheet-row-D.1.1.01').dblclick();
  await expect(page.getByTestId('sheet-label')).toContainText('D.1.1.01');
  await expect(page.getByTestId('sheet-data-drawnBy')).toHaveAttribute('placeholder', 'J. Vzorný');

  const before = Object.values((await model(page)).sheets).find((s) => s.drawings.length === 2)!;
  const first = before.drawings[0]!;
  // Střed první kresby na obrazovce z výřezu plátna (data-view: s, ox, oy; osa y papíru nahoru).
  const canvas = page.getByTestId('sheet-canvas');
  const box = (await canvas.boundingBox())!;
  const view = JSON.parse((await canvas.getAttribute('data-view'))!) as { s: number; ox: number; oy: number };
  const x = box.x + view.ox + first.at.x * view.s;
  const y = box.y + view.oy - first.at.y * view.s;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 5, { steps: 5 });
  await page.mouse.move(x + 80, y + 10, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByTestId('sheet-props-drawing')).toBeVisible();
  const moved = (await model(page)).sheets[before.id]!.drawings[0]!;
  expect(moved.at.x).toBeGreaterThan(first.at.x + 10);

  await page.keyboard.press('Control+z');
  await expect
    .poll(async () => (await model(page)).sheets[before.id]!.drawings[0]!.at.x)
    .toBeCloseTo(first.at.x, 6);

  // Číslo, které už má jiný výkres (AT.01): hláška, číslo zůstane automatické.
  await page.getByTestId('sheet-number').fill('AT.01');
  await page.getByTestId('sheet-number').press('Tab');
  await expect(page.getByTestId('toast').last()).toContainText('AT.01');
  await expect(page.getByTestId('sheet-number')).toHaveValue('');
  expect((await model(page)).sheets[before.id]!.number).toBeUndefined();

  await page.getByTestId('sheet-data-drawnBy').fill('K. Jiný');
  await page.getByTestId('sheet-data-drawnBy').press('Tab');
  await expect.poll(async () => (await model(page)).sheets[before.id]!.data['drawnBy']).toBe('K. Jiný');
});

test(`${T}: Organizátor – podlaží do Pohledů uloží pohled, pohled do prázdna vytvoří výkres`, async ({
  page,
}) => {
  await openSheets(page, '?flags=vykresy');
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  await expect(org).toBeVisible();
  await page.getByTestId('org-storey-1.NP').dragTo(page.getByTestId('org-views'));
  const view = page.getByTestId('org-views').locator('button').first();
  await expect(view).toBeVisible();
  const saved = Object.values((await model(page)).views).filter((v) => v.saved);
  expect(saved).toHaveLength(1);

  await page.getByTestId('org-new-folder').selectOption('architektura');
  await view.dragTo(org.getByTestId('sheet-folder-D.1.1  Architektonicko-stavební řešení'));
  await expect(org.getByTestId('sheet-row-D.1.1.01')).toBeVisible();
  const sheets = Object.values((await model(page)).sheets);
  expect(sheets).toHaveLength(1);
  expect(sheets[0]!.drawings).toHaveLength(1);

  await org.getByTestId('sheet-row-D.1.1.01').dblclick();
  await expect(page.getByTestId('organizer')).toHaveCount(0);
  await expect(page.getByTestId('sheet-canvas')).toBeVisible();
});
