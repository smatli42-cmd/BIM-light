// Editor šablon – nálezy kontroly rozdílu 2026-12-22: nástroj Kóta míry myší, Číslo při zkoušené míře, výběr dílu
// při psaní vzorce, smazaná kontrola s chybou a Hotovo beze změny obrysu.
import { expect, test } from './base.ts';
import { fill, openTable, t, template } from './editor-sablon-helpers.ts';

const P = 'navrh-p2b-sablony PS6';

test(`${P}: Kóta míry – klik na šedou kótu a Přidat míru myší udělá z čísla míru`, async ({ page }) => {
  await openTable(page);
  await t(page, 'tpl-sec-parts-row').click();
  await t(page, 'tpl-part-n').click();
  await t(page, 'tpl-dim-tool').click();
  await t(page, 'tpl-dim-parts.n.x').click();
  await t(page, 'tpl-new-measure').click();
  await t(page, 'tpl-new-measure').fill('Odsazení (nohy)');
  await t(page, 'tpl-new-measure-ok').click();
  await expect.poll(async () => (await template(page)).parts[1]!['x']).toBe('odsazení_nohy');
  expect((await template(page)).params.at(-1)).toMatchObject({ key: 'odsazení_nohy', default: 30 });
});

test(`${P}: Číslo zapíše hodnotu výchozích měr, ne zkoušených`, async ({ page }) => {
  await openTable(page);
  await t(page, 'tpl-dim-šířka').click();
  await fill(page, 'tpl-dim-input-šířka', '1400');
  await t(page, 'tpl-sec-parts-row').click();
  await t(page, 'tpl-part-p').click();
  await t(page, 'tpl-f-dx-menu').click();
  await t(page, 'tpl-fm-number').click();
  await expect.poll(async () => (await template(page)).parts[2]!['dx']).toBe('1040');
});

test(`${P}: klik na díl při psaní vzorce vzorec potvrdí a díl vybere napoprvé`, async ({ page }) => {
  await openTable(page);
  await t(page, 'tpl-sec-parts-row').click();
  await t(page, 'tpl-part-p').click();
  await t(page, 'tpl-f-z').click();
  await t(page, 'tpl-f-z').fill('160');
  await page.locator('[data-testid="tpl-stage-front"] [data-part="d"]').first().click();
  await expect(t(page, 'tpl-title')).toHaveText('Deska');
  await expect.poll(async () => (await template(page)).parts[2]!['z']).toBe('160');
});

test(`${P}: smazaná kontrola s chybou ve vzorci neblokuje zkoušku rozsahů`, async ({ page }) => {
  await openTable(page);
  await t(page, 'tpl-sec-rules-row').click();
  await fill(page, 'tpl-check-0', 'nic > 5');
  await expect(t(page, 'tpl-flex')).toBeDisabled();
  await t(page, 'tpl-check-0-remove').click();
  await expect(t(page, 'tpl-flex')).toBeEnabled();
});

test(`navrh-p2b-sablony PS7: Hotovo beze změny obrysu nenechá krok Zpět`, async ({ page }) => {
  await openTable(page);
  await t(page, 'tpl-sec-parts-row').click();
  await t(page, 'tpl-part-d').click();
  const box = await template(page);
  await t(page, 'tpl-part-kind').selectOption('extrusion');
  await t(page, 'tpl-shape-draw').click();
  await expect(t(page, 'part-outline-check')).toContainText('Uzavřený obrys');
  await t(page, 'editor2d-done').click();
  await expect(t(page, 'tpl-part-panel')).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await template(page)).parts[0]).toEqual(box.parts[0]);
});
