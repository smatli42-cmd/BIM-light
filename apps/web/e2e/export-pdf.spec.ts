// Prohlížečový test: export výkresů do PDF (zadání 2026-12-22) – okno ze Souboru, tlačítko na výkresu, Obsah
// a Organizátor, průběh a zrušení, zapamatované volby. Stažené PDF se čte zpět. Ukázková data jsou vymyšlená.
import { readFileSync } from 'node:fs';
import { openPdf, readLayers } from '../../../packages/mcp/src/pdf/read.ts';
import { expect, test, type Page } from './base.ts';

const T = 'export PDF';
const FLAG = 'flags=export-pdf';

async function start(page: Page, query: string) {
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.goto(`./?${query}`);
  await page.waitForFunction(() => !!window.__bim, undefined, { timeout: 30_000 });
}

async function openDialog(page: Page) {
  await page.getByTestId('project-menu').click();
  await page.getByTestId('export-pdf').click();
  await expect(page.getByTestId('pdf-dialog')).toBeVisible();
}

/** Spustí export a přečte stažené soubory (název → PDF). */
async function run(page: Page, count = 1) {
  const got: { name: string; path: Promise<string> }[] = [];
  page.on('download', (d) => got.push({ name: d.suggestedFilename(), path: d.path() }));
  await page.getByTestId('pdf-run').first().click();
  await expect.poll(() => got.length, { timeout: 90_000 }).toBe(count);
  return Promise.all(
    got.map(async (g) => {
      const bytes = readFileSync(await g.path);
      const doc = await openPdf(new Uint8Array(bytes));
      return { name: g.name, doc, layers: [...(await readLayers(doc)).values()].map((l) => l.name) };
    }),
  );
}

test(`${T} 1, 5, 9: Soubor › Exportovat PDF… uloží všechny výkresy v pořadí složek a volby si pamatuje`, async ({
  page,
}) => {
  await start(page, `ukazka=vykresy&${FLAG}`);
  await openDialog(page);
  await expect(page.getByTestId('pdf-run')).toHaveText('Exportovat 5 výkresů do PDF');
  const [file] = await run(page);
  expect(file!.name).toMatch(/ – výkresy\.pdf$/);
  expect(file!.doc.numPages).toBe(5);
  expect(file!.layers).toEqual(expect.arrayContaining(['Stěny a sloupy', 'Kóty', 'Rámeček a razítko']));
  expect(new Set(file!.layers).size).toBe(file!.layers.length);
  await expect(page.getByTestId('pdf-outcome')).toContainText('Uloženo: ');
  // Logo s textem převede stránka na obrázek; nic se nevynechalo.
  await expect(page.getByTestId('pdf-outcome').locator('li')).toHaveCount(0);

  await page.getByTestId('pdf-mono').click();
  await page.getByTestId('pdf-layers').uncheck();
  await page.reload();
  await page.waitForFunction(() => !!window.__bim);
  await openDialog(page);
  await expect(page.getByTestId('pdf-mono')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('pdf-layers')).not.toBeChecked();
});

test(`${T} 1, 2: tlačítko na otevřeném výkresu vybere jen jeho; stránka má skutečnou velikost listu`, async ({
  page,
}) => {
  await start(page, `ukazka=vykresy&${FLAG}`);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('sheet-row-D.1.1.01').dblclick();
  await page.getByTestId('sheet-export-pdf').click();
  await expect(page.getByTestId('pdf-run')).toHaveText('Exportovat 1 výkres do PDF');
  const [file] = await run(page);
  expect(file!.name).toBe('D.1.1.01 Půdorys 1.NP.pdf');
  const [x0, y0, x1, y1] = (await file!.doc.getPage(1)).view as [number, number, number, number];
  expect(((x1 - x0) / 72) * 25.4).toBeCloseTo(420, 1);
  expect(((y1 - y0) / 72) * 25.4).toBeCloseTo(297, 1);
});

test(`${T} 1: Obsah › Export a Organizátor mají stejný výběr; složka zvlášť po výkresech`, async ({
  page,
}) => {
  await start(page, `ukazka=vykresy&${FLAG}`);
  await page.getByTestId('ct-export').click();
  const panel = page.getByTestId('contents').getByTestId('pdf-export');
  await panel.getByTestId('pdf-all').uncheck();
  await expect(panel.getByTestId('pdf-run')).toBeDisabled();
  await panel.locator('[data-testid^="pdf-folder-AT"]').check();
  await panel.getByTestId('pdf-each').click();
  const files = await run(page, 2);
  expect(files.map((f) => f.name.slice(0, 5))).toEqual(['AT.01', 'AT.02']);
  expect(files.every((f) => f.doc.numPages === 1)).toBe(true);

  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  await expect(org.getByTestId('pdf-run')).toHaveText('Exportovat 2 výkresy do PDF');
});

test(`${T} 8: 3D kresby se dopočítají, okno se nezasekne, export jde zrušit a pustit znovu`, async ({
  page,
}) => {
  test.setTimeout(150_000);
  await start(page, `ukazka=export-pdf&${FLAG}`);
  await openDialog(page);
  await page.getByTestId('pdf-run').click();
  await expect(page.getByTestId('pdf-running')).toContainText('z 5');
  // Nejdelší pauza mezi snímky, když vlákno počítá.
  const pause = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        const from = performance.now();
        let [last, worst] = [from, 0];
        const tick = (t: number) => {
          worst = Math.max(worst, t - last);
          last = t;
          if (t - from < 1500) requestAnimationFrame(tick);
          else done(worst);
        };
        requestAnimationFrame(tick);
      }),
  );
  expect(pause).toBeLessThan(500);
  await page.getByTestId('pdf-cancel').click();
  await expect(page.getByTestId('pdf-run')).toBeVisible();
  await expect(page.getByTestId('pdf-outcome')).toHaveCount(0);

  const [file] = await run(page);
  expect(file!.doc.numPages).toBe(5);
  expect(file!.layers).toEqual(expect.arrayContaining(['Střechy', 'Elektro', 'Výkazy', 'Nábytek']));
  await expect(page.getByTestId('pdf-outcome').locator('li')).toHaveCount(0);
});

test(`${T}: bez přepínače se nic nového neukáže`, async ({ page }) => {
  await start(page, 'ukazka=vykresy');
  await expect(page.getByTestId('ct-export')).toBeDisabled();
  await page.getByTestId('project-menu').click();
  await expect(page.getByTestId('export-ifc')).toBeVisible();
  await expect(page.getByTestId('export-pdf')).toHaveCount(0);
});
