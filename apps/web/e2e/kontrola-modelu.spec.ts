// Prohlížečové testy: kontrola celistvosti modelu (revize 41-1, 02-1; vzor Revit Audit). Soubor s porušením
// se otevře a pruh nahoře řekne, co je poškozené – nic se nemaže. Poškozený tvar části se neotevře.
// Ukázková data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { model, open, room } from './helpers.ts';
import { openGroup } from './rozhrani-helpers.ts';

const T = 'revize 02-1 / kontrola modelu při otevření';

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
}

/** Místnost s oknem jako data souboru. */
async function projectData(page: Page) {
  const [wallId] = await room(page);
  await page.evaluate(
    (id) => window.__bim!.run('opening.create', { wallId: id, offset: 1000, width: 900 }),
    wallId,
  );
  return { wallId: wallId as string, data: { format: 'bim-light-project', ...(await model(page)) } };
}

/** Soubor téhož projektu, který má v prohlížeči neuloženou práci: program se zeptá, co otevřít (RD-27). */
const chooseFile = (page: Page) => page.getByTestId('choice-file').click();

test(`${T}: soubor s otvorem bez stěny se otevře a pruh řekne, co je poškozené`, async ({ page }) => {
  const { wallId, data } = await projectData(page);
  const elements = Object.fromEntries(Object.entries(data.elements).filter(([id]) => id !== wallId));
  await openFile(page, 'poskozeny.bim', { ...data, elements });
  await chooseFile(page);
  const banner = page.getByTestId('integrity-banner');
  await expect(banner).toContainText('Kontrola modelu: v souboru je');
  await expect(banner).toContainText('nic se nesmazalo');
  await expect(page.getByTestId('integrity-banner-list')).toContainText('neexistuje');
  // Nic se nesmazalo: osiřelý otvor v modelu zůstal, zbylé tři stěny také.
  const m = await model(page);
  expect(Object.keys(m.openings)).toHaveLength(1);
  expect(Object.keys(m.elements)).toHaveLength(3);
  // Stejný seznam dá kontrola v info boxu (skupina Kontrola).
  await openGroup(page, 'kontr');
  await page.getByTestId('integrity-run').click();
  await expect(page.getByTestId('integrity-count')).toContainText('Porušení:');
  await expect(page.getByTestId('integrity-issue').first()).toContainText('neexistuje');
  await banner.getByTestId('integrity-banner-close').click();
  await expect(banner).toHaveCount(0);
});

test(`${T}: zdravý soubor se otevře bez pruhu a kontrola hlásí model v pořádku`, async ({ page }) => {
  const { data } = await projectData(page);
  await openFile(page, 'zdravy.bim', data);
  await chooseFile(page);
  await expect(page.getByTestId('toast').filter({ hasText: 'Otevřeno: zdravy.bim' })).toHaveCount(1);
  await expect(page.getByTestId('integrity-banner')).toHaveCount(0);
  await openGroup(page, 'kontr');
  await page.getByTestId('integrity-run').click();
  await expect(page.getByTestId('integrity-count')).toHaveText('Model je v pořádku.');
});

test(`${T}: soubor s poškozeným tvarem části se neotevře, rozdělaný model zůstane`, async ({ page }) => {
  const { data } = await projectData(page);
  await openFile(page, 'rozbity.bim', { ...data, materials: 5 });
  await expect(page.getByTestId('toast').last()).toContainText(
    'rozbity.bim: Soubor je poškozený (poškozená část „materials“)',
  );
  expect(Object.keys((await model(page)).elements)).toHaveLength(4);
});
