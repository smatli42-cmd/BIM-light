// Venkovní žaluzie ve Vlastnostech okna (docs/navrh-venkovni-zaluzie.md, scéna zaluzie): fasáda na čtyři
// kliknutí, přiznaný kastlík s vypočtenou světlou výškou předem a celý typ.
import { expect, test, type Page } from './base.ts';

const N = 'návrh venkovních žaluzií';

async function open(page: Page) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?ukazka=zaluzie');
  await page.waitForFunction(() => !!window.__bim);
}
/** Vybere první okno typu `name`; `shaded` = jen se stíněním, nebo jen bez něj. */
const pick = (page: Page, name: string, shaded: boolean) =>
  page.evaluate(
    ([n, on]) => {
      const m = window.__bim!.model();
      const hit = Object.values(m.openings).find(
        (o) => o.fill && m.windowTypes[o.fill.typeId]?.name === n && !!o.fill.shading === on,
      );
      window.__bim!.pickOpenings([hit!.id]);
    },
    [name, shaded] as const,
  );
const shaded = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().openings).filter((o) => o.fill?.shading).length);

test(`${N} / příklad 6: severní fasáda – žaluzie u okna, okna této fasády, Zpět vrátí celou fasádu`, async ({
  page,
}) => {
  await open(page);
  expect(await shaded(page)).toBe(7);
  await pick(page, 'Okno 1500 × 1500', false);
  await page.getByTestId('fp-sec-shading-head').click();
  await expect(page.getByTestId('shading-before')).toContainText('Kastlík 250 za obkladem');
  await page.getByTestId('shading-kind').selectOption('Z-90');
  await expect(page.getByTestId('shading-box')).toHaveText('250 × 1 430');
  await expect(page.getByTestId('shading-width')).toHaveText('1 400');
  await expect(page.getByTestId('shading-facade')).toHaveText('Okna této fasády (4)');
  await page.getByTestId('shading-facade').click();
  expect(await shaded(page)).toBe(11);
  await page.getByTestId('infobox-title').click();
  await page.keyboard.press('Control+z');
  expect(await shaded(page)).toBe(8);
});

test(`${N} / příklad 8: zděná stěna – předem řekne, že světlá výška klesne; kastlík je přiznaný`, async ({
  page,
}) => {
  await open(page);
  await pick(page, 'Okno ve zděné stěně', false);
  await page.getByTestId('fp-sec-shading-head').click();
  await expect(page.getByTestId('shading-before')).toContainText('klesne z 1 485 na 1 255');
  await page.getByTestId('shading-kind').selectOption('Z-90');
  await expect(page.getByTestId('shading-mount').locator('option:checked')).toHaveText(
    'přiznaný (podle stěny)',
  );
});

test(`${N} / výpis stínění: nový výkaz se zdrojem Stínění oken jde založit z Obsahu`, async ({ page }) => {
  await open(page);
  await page.getByTestId('schedule-new').click();
  await page.getByTestId('cl-schedule-shading').click();
  const sources = await page.evaluate(
    () => Object.values(window.__bim!.model().schedules).filter((d) => d.source === 'shading').length,
  );
  expect(sources).toBe(2);
});
