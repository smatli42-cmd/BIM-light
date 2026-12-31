// Prohlížečové testy situace (navrh-situace kap. 8, etapy S1 až S3) s falešnými odpověďmi ČÚZK: okno pohledu, posun čísla,
// Přidat podklady, výpadek snímku a tisk bez internetu. Skutečné služby se nevolají.
import { readFileSync } from 'node:fs';
import { areasAnswer } from '../src/ui/terrain/fake-cuzk-map.ts';
import { answer } from '../src/ui/terrain/fake-cuzk.ts';
import { expect, test, type Locator, type Page } from './base.ts';
import { newView } from './contents-helpers.ts';
import { openSection, panelClosed } from './panel-helpers.ts';

const CUZK = /(ags|services|dmvs)\.cuzk\.gov\.cz/;

/** Falešná síť; `noPhoto` = snímek neodpovídá, `noMap` = území bez digitální mapy. Vrací adresy, které program volal. */
async function fakeNet(page: Page, state: { noPhoto?: boolean; noMap?: boolean; noInfo?: boolean } = {}) {
  const asked: string[] = [];
  await page.route(CUZK, async (route) => {
    const url = route.request().url();
    asked.push(url);
    if (state.noInfo && url.includes('GetFeatureInfo')) return route.abort();
    if (state.noPhoto && url.includes('ORTOFOTO')) return route.abort();
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      body: Buffer.from(state.noMap && url.includes('MapServer/7') ? areasAnswer(false) : answer(url)),
    });
  });
  return asked;
}

/** Počet čar hotové kresby: plátno je vidět dřív, než se poprvé vykreslí, a po přiblížení na výřez se kreslí znovu. */
async function settledCount(canvas: Locator): Promise<number> {
  let last = -1;
  await expect
    .poll(
      async () => {
        const n = Number(await canvas.getAttribute('data-primitives'));
        const same = n > 0 && n === last;
        last = n;
        return same;
      },
      { intervals: [250] },
    )
    .toBe(true);
  return last;
}

async function openSite(page: Page) {
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.goto('./?ukazka=situace');
  await page.getByTestId('ct-views').click();
  await page.getByTestId('saved-view').click();
  await expect(page.getByTestId('site-label')).toContainText('Situace · 1 : 200');
}

test('navrh-situace S1 3, 5, 8: číslo táhnu a vrátím, snímek zeslabím, pozemek označím', async ({ page }) => {
  await openSite(page);
  await expect(page.getByTestId('hint')).toHaveText(/^Zdroj: ČÚZK, 2026, CC BY 4\.0/);
  // Vypnutý snímek změní kresbu, zapnutý ji vrátí.
  const canvas = page.getByTestId('site-canvas');
  const all = await settledCount(canvas);
  await page.getByTestId('backdrop-on-photo').uncheck();
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeLessThan(all);
  await page.getByTestId('backdrop-on-photo').check();
  await page.getByTestId('backdrop-strength-30').click();
  await expect(page.getByTestId('backdrop-photo')).toContainText('30 %');

  // Klik do velké parcely vpravo dole ji vybere; její číslo je v kresbě v rámečku.
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.72, box.y + box.height * 0.8);
  await expect(page.getByText('Číslo parcely 2281/1')).toBeVisible();
  await page.getByTestId('number-place-ruční').click();
  await expect(page.getByTestId('number-place-ruční')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('number-place-původní').click();
  await expect(page.getByTestId('number-place-původní')).toHaveAttribute('aria-checked', 'true');

  await expect(page.getByTestId('site-suggested')).toContainText('2281/1, 4117');
  await page.getByTestId('site-suggested-mark').click();
  await expect(page.getByTestId('site-suggested')).toHaveCount(0);
  await expect(page.getByTestId('parcel-role')).toHaveValue('neighbour');
});

test('navrh-situace S1 1, 2, 7, 9: nová situace, výřez bez dotazu, výpadek snímku a Zkusit znovu', async ({
  page,
}) => {
  const state = { noPhoto: true };
  const asked = await fakeNet(page, state);
  await openSite(page);
  await newView(page, 'site');
  await expect(page.getByTestId('site-label')).toContainText('Situace (2) · 1 : 200');
  await page.getByTestId('site-add').click();
  await page.getByTestId('add-sheet-c2').click();
  const frame = (await page.getByTestId('add-frame').boundingBox())!;
  await page.mouse.move(frame.x + 20, frame.y + 20);
  await page.mouse.down();
  await page.mouse.move(frame.x + 60, frame.y + 50, { steps: 4 });
  await page.mouse.up();
  expect((await page.getByTestId('add-frame').boundingBox())!.x).toBeCloseTo(frame.x + 40, 0);
  expect(asked).toEqual([]);

  await page.getByTestId('add-download').click();
  await expect(page.getByTestId('add-job-parcels')).toContainText('staženo');
  await expect(page.getByTestId('add-job-photo')).toContainText('Zkusit znovu');
  state.noPhoto = false;
  await page.getByTestId('add-retry-photo').click();
  await expect(page.getByTestId('add-dialog')).toHaveCount(0);
  await expect(page.getByTestId('site-label')).toContainText('Situace (2) · 1 : 500');
});

test('navrh-situace S1 6: bez internetu se situace vytiskne do PDF i se snímkem', async ({
  page,
  context,
}) => {
  // Okno situace si připraví knihovny tisku předem; vlákno je pak má v paměti.
  const ready = page.waitForEvent('worker');
  await openSite(page);
  await ready;
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  await page.getByTestId('ct-export').click();
  await context.setOffline(true);
  const file = page.waitForEvent('download');
  await page.getByTestId('pdf-run').first().click();
  // Snímek je v souboru jako obrázek JPEG, zdroj je v kresbě (hlídá site-plan.test.ts).
  const pdf = readFileSync(await (await file).path()).toString('latin1');
  expect(pdf).toContain('/DCTDecode');
});

/** Ukázka S2 s otevřeným pohledem podle názvu. */
async function openSheets(page: Page, view: string) {
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.goto('./?ukazka=situace-vykresy');
  await page.getByTestId('ct-views').click();
  await page.getByTestId('saved-view').filter({ hasText: view }).click();
  await expect(page.getByTestId('site-canvas')).toBeVisible();
}

test('navrh-situace S2 1, 5: výkres C.3 – vypnuté vrstevnice zmizí i z legendy, předvolba přestaví list', async ({
  page,
}) => {
  const asked = await fakeNet(page);
  await openSheets(page, 'Koordinační situace');
  await page.getByTestId('ib-group-sit-pohled-head').click();
  await page.getByTestId('site-sheet').click();
  await expect(page.getByTestId('infobox-sub')).toHaveText('pohled na výkrese C.3');
  await page.getByTestId('ib-group-sit-legenda-head').click();
  await expect(page.getByTestId('site-legend')).toContainText('vrstevnice po 0,5 m');
  await page.getByLabel('Vrstevnice').uncheck();
  await expect(page.getByTestId('site-legend')).not.toContainText('vrstevnice');
  await page.getByTestId('ib-group-sit-zdroj-head').click();
  await expect(page.getByTestId('site-credit')).toContainText('ČÚZK, 2026, CC BY 4.0');
  // Číslo C.2 už jiný výkres má, zůstane tedy název a měřítko nové předvolby.
  await page.getByTestId('site-preset').selectOption('c2');
  await expect(page.getByTestId('ib-group-sit-predvolba-sum')).toHaveText('C.2, 1 : 500');
  await expect(page.getByTestId('site-legend')).toContainText('dotčený pozemek');
  // Předvolby, přepínače ani výkres se na nic neptají.
  expect(asked).toEqual([]);
});

test('navrh-situace S2 4: tabulka pozemků – klik na řádek, vlastník jen ručně, odkaz do katastru', async ({
  page,
}) => {
  await openSheets(page, 'Koordinační situace');
  await page.getByTestId('ib-group-sit-pozemky-head').click();
  await page.getByTestId('plot-table-open').click();
  await expect(page.getByTestId('site-label')).toContainText('Koordinační situace · Pozemky');
  const table = page.getByTestId('plot-table');
  await expect(table).toContainText('stavba SO 01');
  await expect(table).not.toContainText('Vlastník');
  await page.getByTestId('plot-column-owner').check();
  await expect(table.getByRole('columnheader').last()).toHaveText('Vlastník');
  const row = page.getByTestId('plot-row').filter({ hasText: '2281/1' }).first();
  await row.click();
  await expect(row.getByRole('cell').last()).toHaveText('');
  await page.getByTestId('parcel-owner').fill('Obec Vzorov');
  await page.getByTestId('parcel-owner').press('Enter');
  await expect(row.getByRole('cell').last()).toHaveText('Obec Vzorov');
  await expect(page.getByTestId('parcel-cadastre-page')).toHaveAttribute(
    'href',
    /^https:\/\/nahlizenidokn\.cuzk\.gov\.cz\/MapaIdentifikace\.aspx\?l=KN&x=-\d+&y=-\d+$/,
  );
  await page.getByTestId('plot-table-close').click();
  await expect(table).toHaveCount(0);
});

test('navrh-situace S2 6: území bez digitální mapy řekne důvod a stáhne obrázek mapy', async ({ page }) => {
  const asked = await fakeNet(page, { noMap: true });
  await openSite(page);
  await newView(page, 'site');
  await page.getByTestId('site-add').click();
  await page.getByTestId('add-sheet-c2').click();
  await expect(page.getByTestId('add-want-cadastre')).toBeChecked();
  expect(asked).toEqual([]);
  await page.getByTestId('add-download').click();
  await expect(page.getByTestId('add-no-map')).toContainText(
    'Území Vinohrady nemá digitální katastrální mapu',
  );
  await page.getByTestId('add-picture').click();
  await expect(page.getByTestId('add-dialog')).toHaveCount(0);
  await expect(page.getByTestId('backdrop-on-cadastreImage')).toBeChecked();
  expect(asked.some((u) => u.includes('/dxf/'))).toBe(false);
});

/** Ukázka S3 s koordinační situací. */
async function openNetworks(page: Page) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=situace-site');
  await openSection(page, 'contents');
  await page.getByTestId('ct-views').click();
  await page.getByTestId('saved-view').filter({ hasText: 'Koordinační situace' }).click();
  await expect(page.getByTestId('site-canvas')).toBeVisible();
  await panelClosed(page);
}

test('navrh-situace S3 1, 3: sítě po druzích, stálé upozornění, správce po kliku a hláška bez internetu', async ({
  page,
}) => {
  const state = { noInfo: true };
  const asked = await fakeNet(page, state);
  await openNetworks(page);
  const warning = page.getByTestId('network-warning');
  await expect(warning).toContainText('Sítě jsou orientační. Nenahrazují vyjádření správců');
  const canvas = page.getByTestId('site-canvas');
  const all = await settledCount(canvas);
  await page.getByTestId('network-on-gas').uncheck();
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeLessThan(all);
  await expect(page.getByTestId('network-on-water')).toBeChecked();
  await expect(warning).toBeVisible();
  expect(asked).toEqual([]);

  // Vodorovný řez kresbou ulici se sítěmi určitě potká.
  const box = (await canvas.boundingBox())!;
  const info = page.getByTestId('network-info');
  for (let x = 0.15; x < 0.5 && !(await info.isVisible()); x += 0.01)
    await page.mouse.click(box.x + box.width * x, box.y + box.height * 0.45);
  await expect(info).toContainText('Teď to nejde zjistit');
  state.noInfo = false;
  await page.getByTestId('network-close').click();
  for (let x = 0.15; x < 0.5 && !(await info.isVisible()); x += 0.01)
    await page.mouse.click(box.x + box.width * x, box.y + box.height * 0.45);
  await expect(info).toContainText('Správce: Vymyšlená vodohospodářská společnost a.s.');
  await expect(info).toContainText('Pořízeno přibližným zákresem, neúplná data');
  expect(asked.every((u) => u.includes('GetFeatureInfo'))).toBe(true);
});

test('navrh-situace S3 4: přípojka myší a číslem, délka, pásmo podle zákona a dotčená ulice', async ({
  page,
}) => {
  const asked = await fakeNet(page);
  await openNetworks(page);
  await expect(page.getByTestId('utility-water')).toContainText('12,4 m');
  await expect(page.getByTestId('utility-suggested')).toContainText('4117');
  await page.getByTestId('utility-suggested-mark').click();
  await expect(page.getByTestId('utility-suggested')).toHaveCount(0);

  await page.getByTestId('utility-next').selectOption('connection/gas');
  await page.getByTestId('utility-draw').click();
  await expect(page.getByTestId('hint')).toContainText('Klikni začátek: plynovodní přípojka');
  const box = (await page.getByTestId('site-canvas').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.3);
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.3);
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.3, { steps: 3 });
  await page.keyboard.type('8000');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('utility-gas')).toContainText('8,0 m');
  await expect(page.getByTestId('utility-law')).toContainText('458/2000 Sb. § 68 odst. 2 (neověřeno)');
  await page.keyboard.press('Delete');
  await expect(page.getByTestId('utility-gas')).toHaveCount(0);
  expect(asked).toEqual([]);
});
