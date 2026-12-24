// Prohlížečové testy: nevykreslené prvky (revize 34-1). Vadný prvek kresbu podlaží nezruší – přeskočí se,
// okno ukáže hlášku „Nevykresleno“ a prvek jde vybrat a smazat. Vadný model vzniká jen ze souboru (příkazy
// odkazy uklízejí), proto se tu otevírá soubor s porušením. Ukázková data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { model, open, room, selection } from './helpers.ts';

const T = 'revize 34-1 / nevykreslené prvky';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w['showOpenFilePicker'];
    delete w['showSaveFilePicker'];
  });
  page.on('dialog', (d) => void d.accept());
  await open(page);
});

/** Otevře v programu soubor s daným obsahem (náhradní cesta bez systémového dialogu). */
async function openFile(page: Page, name: string, data: unknown) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('project-menu').click();
  await page.getByTestId('project-open').click();
  const buffer = Buffer.from(JSON.stringify(data));
  await (await chooser).setFiles({ name, mimeType: 'application/json', buffer });
  // Projekt má v prohlížeči neuloženou práci, program se proto zeptá, co otevřít (RD-27).
  await page.getByTestId('choice-file').click();
}

test(`${T}: stěna bez typu – podlaží se nakreslí bez ní, hláška ji nabídne k výběru, Delete ji smaže`, async ({
  page,
}) => {
  const [wallId] = await room(page);
  const data = { format: 'bim-light-project', ...(await model(page)) };
  const wall = data.elements[wallId]!;
  await openFile(page, 'stena-bez-typu.bim', {
    ...data,
    elements: { ...data.elements, [wallId]: { ...wall, typeId: 'neni' } },
  });
  await expect(page.getByTestId('integrity-banner')).toContainText('Kontrola modelu');
  // Okno není v chybě: plátno je na místě a hláška říká, co chybí.
  await expect(page.getByTestId('drawing-canvas')).toBeVisible();
  const notice = page.getByTestId('skipped-notice');
  await expect(notice).toContainText('Nevykresleno: 1 prvek');
  await expect(page.getByTestId('skipped-list')).toHaveCount(0);
  await page.getByTestId('skipped-toggle').click();
  await expect(page.getByTestId('skipped-item')).toContainText('Stěna – Typ stěny neni neexistuje');
  await page.getByTestId('skipped-pick').click();
  expect((await selection(page)).walls).toEqual([wallId]);
  // Info box na vadné stěně nespadne (revize 67-1): řekne důvod a nabídne smazání.
  await expect(page.getByTestId('broken-walls')).toContainText('Typ stěny neni neexistuje');
  await expect(page.getByTestId('guard-error')).toHaveCount(0);
  // Vybraný vadný prvek jde smazat; hláška zmizí a zbylé tři stěny zůstanou.
  await page.getByTestId('drawing-canvas').hover();
  await page.keyboard.press('Delete');
  await expect(notice).toHaveCount(0);
  expect(Object.keys((await model(page)).elements)).toHaveLength(3);
});

test(`revize 48-1 / export IFC: hláška řekne počet zapsaných prvků a vynechané s důvodem`, async ({
  page,
}) => {
  const [wallId] = await room(page);
  const exportIfc = async () => {
    await page.getByTestId('project-menu').click();
    await Promise.all([page.waitForEvent('download'), page.getByTestId('export-ifc').click()]);
  };
  await exportIfc();
  await expect(page.getByTestId('toast').last()).toHaveText('Exportováno 4 prvky: Nový projekt.ifc');
  const data = { format: 'bim-light-project', ...(await model(page)) };
  const wall = data.elements[wallId]!;
  await openFile(page, 'stena-bez-typu.bim', {
    ...data,
    elements: { ...data.elements, [wallId]: { ...wall, typeId: 'neni' } },
  });
  await expect(page.getByTestId('skipped-notice')).toBeVisible();
  await exportIfc();
  const toast = page.getByTestId('toast').last();
  await expect(toast).toContainText('Exportováno 3 prvky, 1 vynechán: Stěna – Typ stěny neni neexistuje');
  // Vynechaný prvek jde z hlášky rovnou vybrat.
  await toast.getByTestId('toast-action').click();
  expect((await selection(page)).walls).toEqual([wallId]);
  // Smazat jde i tlačítkem v Info boxu; další export už nic nevynechá.
  await page.getByTestId('broken-walls-delete').click();
  await expect(page.getByTestId('skipped-notice')).toHaveCount(0);
  await exportIfc();
  await expect(
    page.getByTestId('toast').filter({ hasText: /^Exportováno 3 prvky: Nový projekt\.ifc$/ }),
  ).toBeVisible();
});
