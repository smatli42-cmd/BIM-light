// Prohlížečové testy: odolnost a bezpečný start (pokyn uživatele 2026-11-29, základ 35).
import { expect, test, type Page } from './base.ts';
import { model } from './helpers.ts';
import { settingsPick } from './rozhrani-helpers.ts';

const T = 'pokyn uživatele 2026-11-29 / odolnost';

/** Jméno v úložišti prohlížeče; pracovní verze (…/prace/) má vlastní (platform/channel.ts). */
const keyOn = (page: Page, key: string) =>
  page.url().includes('/BIM-light/prace/') ? key.replace(/^bim-light/, 'bim-light-prace') : key;
const stored = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), keyOn(page, key));
const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset['theme']);

/** Uloží hodnoty do localStorage a znovu načte stránku na adrese `url`. */
async function withStored(page: Page, values: Record<string, string>, url = './') {
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  const named = Object.entries(values).map(([k, x]) => [keyOn(page, k), x] as const);
  await page.evaluate((v) => {
    for (const [k, x] of v) localStorage.setItem(k, x);
  }, named);
  await page.goto(url);
}

test(`${T}: poškozená uložená data – aplikace naběhne s výchozím rozhraním`, async ({ page }) => {
  await withStored(page, {
    'bim-light.ui': '{{{nesmysl',
    'bim-light.panels': JSON.stringify({ v: 99, data: 1 }),
    'bim-light.windows-split': '"abc"',
  });
  await page.waitForFunction(() => !!window.__bim);
  await expect(page.getByTestId('appbar')).toBeVisible();
  await expect(page.getByTestId('infobox')).toBeVisible();
  await expect(page.getByTestId('safe-banner')).toHaveCount(0);
  expect(await theme(page)).toBe('light');
  expect(await stored(page, 'bim-light.ui')).toBeNull();
  expect(await stored(page, 'bim-light.panels')).toBeNull();
});

test(`${T}: ?bezpecne – bez uloženého nastavení, Pokračovat nechá uložené netknuté`, async ({ page }) => {
  const dark = JSON.stringify({ v: 1, data: { theme: 'dark', paper: 'dark', size: 'medium' } });
  await withStored(page, { 'bim-light.ui': dark }, './?bezpecne');
  await expect(page.getByTestId('safe-banner')).toHaveAttribute('data-reason', 'adresa');
  expect(await theme(page)).toBe('light');
  await page.getByTestId('safe-continue').click();
  await expect(page.getByTestId('safe-banner')).toHaveCount(0);
  expect(await stored(page, 'bim-light.ui')).toBe(dark);
});

test(`${T}: ?bezpecne – Obnovit výchozí rozhraní smaže nastavení a ukončí bezpečný režim`, async ({
  page,
}) => {
  const dark = JSON.stringify({ v: 1, data: { theme: 'dark', paper: 'dark', size: 'large' } });
  await withStored(page, { 'bim-light.ui': dark }, './?bezpecne');
  await page.getByTestId('safe-reset').click();
  await expect(page.getByTestId('safe-banner')).toHaveCount(0);
  await expect(page).not.toHaveURL(/bezpecne/);
  expect(JSON.parse((await stored(page, 'bim-light.ui'))!).data).toEqual({
    theme: 'light',
    paper: 'light',
    size: 'medium',
  });
});

test(`${T}: dvakrát nedokončený start → bezpečný režim, ukázka z adresy se neotevře`, async ({ page }) => {
  await withStored(page, { 'bim-light.start': '2' }, './?ukazka=dum');
  await expect(page.getByTestId('safe-banner')).toHaveAttribute('data-reason', 'pady');
  await expect(page.getByTestId('safe-banner')).toContainText('ukázka „dum“');
  await expect(page.getByTestId('appbar')).not.toContainText('Rodinný dům');
  // Start doběhl: značka je pryč a další start je běžný.
  await expect.poll(() => stored(page, 'bim-light.start')).toBeNull();
  await page.reload();
  await expect(page.getByTestId('appbar')).toContainText('Rodinný dům');
  await expect(page.getByTestId('safe-banner')).toHaveCount(0);
});

test(`${T}: záchranné stažení projektu funguje v bezpečném režimu`, async ({ page }) => {
  await page.goto('./?bezpecne');
  const download = page.waitForEvent('download');
  await page.getByTestId('safe-download').click();
  expect((await download).suggestedFilename()).toMatch(/_zachrana_\d{4}-\d\d-\d\d_\d{4}\.bim$/);
});

test(`${T}: chyba v panelu – hláška se Zkusit znovu, zbytek aplikace funguje`, async ({
  page,
  pageErrors,
}) => {
  pageErrors.allow(/Info box/, 'test shazuje panel schválně (crashPart), ověřuje hranici chyb');
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.crashPart('Info box'));
  const err = page.getByTestId('guard-error');
  await expect(err).toHaveAttribute('data-part', 'Info box');
  await expect(page.getByTestId('infobox')).toHaveCount(0);
  // Zbytek běží: lišty jsou vidět a příkaz do modelu projde.
  await expect(page.getByTestId('appbar')).toBeVisible();
  await expect(page.getByTestId('bottombar')).toBeVisible();
  await settingsPick(page, 'theme-toggle');
  expect(await theme(page)).toBe('dark');
  await page.getByTestId('guard-retry').click();
  await expect(page.getByTestId('infobox')).toBeVisible();
  await expect(err).toHaveCount(0);
});

test(`${T}: chyba mimo vykreslování → nenápadná hláška, aplikace běží`, async ({ page, pageErrors }) => {
  pageErrors.allow(
    /zkušební (chyba časovače|odmítnutý slib)/,
    'test chyby vyvolává schválně, ověřuje hlášku',
  );
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error('zkušební chyba časovače');
    });
    void Promise.reject(new Error('zkušební odmítnutý slib'));
  });
  await expect(page.getByTestId('toast').filter({ hasText: 'zkušební chyba časovače' })).toBeVisible();
  await expect(page.getByTestId('toast').filter({ hasText: 'zkušební odmítnutý slib' })).toBeVisible();
  await expect(page.getByTestId('appbar')).toBeVisible();
});

test(`${T}: Nastavení › Obnovit rozhraní vrátí výchozí vzhled a model nechá`, async ({ page }) => {
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => !!window.__bim);
  await settingsPick(page, 'theme-toggle');
  expect(await theme(page)).toBe('dark');
  const count = Object.keys((await model(page)).elements).length;
  page.once('dialog', (d) => void d.accept());
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-reset-ui').click();
  expect(await theme(page)).toBe('light');
  expect(Object.keys((await model(page)).elements)).toHaveLength(count);
});

test(`${T}: neznámá ukázka v adrese → hláška a prázdný projekt`, async ({ page }) => {
  await page.goto('./?ukazka=neexistuje');
  await expect(page.getByTestId('toast').filter({ hasText: 'neexistuje' })).toBeVisible();
  expect(Object.keys((await model(page)).elements)).toHaveLength(0);
});
