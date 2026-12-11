// Prohlížečový test: sekce ⌂ Informace o projektu (návrh výkresových listů 3.2, etapa V1) za ?flags=vykresy.
// Ukázková data jsou vymyšlená.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './base.ts';

const T = 'navrh-vykresove-listy / 3.2 informace o projektu';

interface Info {
  project: {
    name: string;
    info?: { values: Record<string, string>; custom: { key: string; label: string }[] };
  };
}
const info = (page: Page) => page.evaluate(() => window.__bim!.model()) as unknown as Promise<Info>;

async function openPanel(page: Page, query: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./${query}`);
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-info').click();
  await expect(page.getByTestId('project-info')).toBeVisible();
}

test(`${T}: bez přepínače sekce není`, async ({ page }) => {
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  await expect(page.getByTestId('tab-contents')).toBeVisible();
  await expect(page.getByTestId('tab-info')).toHaveCount(0);
});

test(`${T}: vyplnění polí, stupeň, datum, víc řádků a Zpět`, async ({ page }) => {
  await openPanel(page, '?flags=vykresy');
  await page.getByTestId('pi-projectName').fill('Dům Vzor');
  await page.getByTestId('pi-projectName').press('Tab');
  await page.getByTestId('pi-stage').selectOption('DPS');
  await page.getByTestId('pi-date').fill('2026-12-11');
  await page.getByTestId('pi-date').blur();
  await page.getByTestId('pi-parcels').fill('12/3\n12/4');
  await page.getByTestId('pi-parcels').blur();
  const m = await info(page);
  expect(m.project.name).toBe('Dům Vzor');
  expect(m.project.info?.values).toMatchObject({ stage: 'DPS', date: '2026-12-11', parcels: '12/3\n12/4' });

  await page.getByTestId('pi-stage').selectOption('__vlastni');
  await page.getByTestId('pi-stage-own').fill('Pasport');
  await page.getByTestId('pi-stage-own').blur();
  expect((await info(page)).project.info?.values['stage']).toBe('Pasport');

  await page.keyboard.press('Control+z');
  expect((await info(page)).project.info?.values['stage']).toBe('DPS');
});

test(`${T}: + Přidat pole, přejmenovat, smazat`, async ({ page }) => {
  await openPanel(page, '?flags=vykresy');
  await page.getByTestId('pi-add-project').click();
  const label = page.getByTestId('pi-label-custom1');
  await expect(label).toHaveValue('Nové pole');
  await label.fill('Číslo smlouvy');
  await label.blur();
  await page.getByTestId('pi-custom1').fill('S-1');
  await page.getByTestId('pi-custom1').blur();
  expect((await info(page)).project.info).toMatchObject({
    values: { custom1: 'S-1' },
    custom: [{ key: 'custom1', label: 'Číslo smlouvy' }],
  });
  await page.getByTestId('pi-delete-custom1').click();
  await expect(page.getByTestId('pi-row-custom1')).toHaveCount(0);
});

test(`${T}: kancelářský standard – uložit a načíst v jiném projektu`, async ({ page }) => {
  await openPanel(page, '?flags=vykresy&ukazka=informace-o-projektu');
  await expect(page.getByTestId('pi-officeName')).toHaveValue('Ateliér Vzor');
  const download = page.waitForEvent('download');
  await page.getByTestId('pi-standard-save').click();
  const file = await (await download).path();
  const text = readFileSync(file, 'utf8');
  expect(JSON.parse(text)).toMatchObject({
    format: 'bim-light-project-info',
    values: { officeName: 'Ateliér Vzor' },
  });

  await openPanel(page, '?flags=vykresy');
  await expect(page.getByTestId('pi-officeName')).toHaveValue('');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('pi-standard-load').click();
  await (
    await chooser
  ).setFiles({ name: 'kancelar.biminfo.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.getByTestId('pi-officeName')).toHaveValue('Ateliér Vzor');
  await expect(page.getByTestId('pi-clientName')).toHaveValue('');
});
