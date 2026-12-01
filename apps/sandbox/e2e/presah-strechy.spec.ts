// Pokyn uživatele 2026-12-01 (přesah střechy P1 + P2): Editor typů › Střechy – u vrstvy „V přesahu“
// (auto / pokračuje / končí u stěny), podbití okapu (rovnoběžně / vodorovně) a štítu. Scéna presah-strechy.
import { expect, test } from '@playwright/test';

const roofType = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    const t = Object.values(m.roofTypes).find((x) => x.mark === 'R1')!;
    return {
      overhang: t.overhang,
      layers: m.compositions[t.compositionId]!.layers.map((l) => l.overhang ?? null),
    };
  });

test('pokyn uživatele 2026-12-01 / presah-strechy: editor typů – vrstva v přesahu a podbití', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=presah-strechy');
  await page.waitForFunction(() => !!window.__bim);
  // Editor typů › Střechy › R1 (pálená krytina).
  await page.getByTestId('tab-types').click();
  await page.getByTestId('type-kind-roofs').click();
  await page.getByTestId('type-search').fill('pálená');
  await page.getByTestId('type-row').first().click();
  await expect(page.getByTestId('roof-overhang')).toBeVisible();
  // Krokve s TI (vrstva 2): auto = končí u stěny → pokračuje.
  await expect(page.getByTestId('layer-overhang-2')).toHaveValue('auto');
  await page.getByTestId('layer-overhang-2').selectOption('continue');
  await expect.poll(async () => (await roofType(page)).layers[2]).toBe('continue');
  // Podbití okapu vodorovně, podbití štítu vypnout.
  await page.getByTestId('soffit-eave-placement').selectOption('horizontal');
  await expect.poll(async () => (await roofType(page)).overhang?.eave?.placement).toBe('horizontal');
  await page.getByTestId('soffit-gable-on').uncheck();
  await expect.poll(async () => (await roofType(page)).overhang?.gable ?? null).toBeNull();
});
