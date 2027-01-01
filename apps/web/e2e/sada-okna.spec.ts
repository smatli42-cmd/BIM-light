// Prohlížečový test: přepínač sad a styl pracovního okna se nerozejdou (nálezy z praxe 2027-01-01).
import { expect, test } from './base.ts';
import { openSection } from './panel-helpers.ts';
import { pickSet } from './rozhrani-helpers.ts';

test('nálezy z praxe 2027-01-01: styl okna změní AI, lišta ho ukáže; vrstva skrytá myší se po přepnutí tam a zpět nevrátí', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=pohledy-ovladani');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await pickSet(page, 'Studie');
  await page.evaluate(() => {
    const { views, display } = window.__bim!.model();
    const styleId = Object.values(display.styles).find((x) => x.name === 'Projekt')!.id;
    const viewId = Object.values(views).find((v) => !v.saved)!.id;
    window.__bim!.run('view.setStyle', { viewId, styleId });
  });
  await expect(page.getByTestId('set-name')).toHaveText('Projekt');
  await expect(page.getByTestId('style-state')).toHaveText(/sada: Projekt$/);
  await pickSet(page, 'Studie');
  await openSection(page, 'layers');
  const hide = page.getByTestId('layer-Nábytek').getByTestId('layer-state-hidden');
  await hide.click();
  await expect(page.getByTestId('style-state')).toHaveText(/sada: Studie \(upraveno\)$/);
  await pickSet(page, 'Projekt');
  await expect(page.getByTestId('style-state')).toHaveText(/sada: Projekt$/);
  await pickSet(page, 'Studie');
  await expect(page.getByTestId('style-state')).toHaveText(/sada: Studie \(upraveno\)$/);
});
