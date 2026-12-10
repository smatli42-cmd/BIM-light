// Pokyn uživatele 2026-12-01 (přesah střechy P1 + P2): Editor typů › Střechy – u vrstvy „V přesahu“
// (auto / pokračuje / končí u stěny), podbití okapu (rovnoběžně / vodorovně) a štítu. Scéna presah-strechy.
import { expect, test } from './base.ts';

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
  // Krokve s TI (vrstva 2): auto = jen krokve (navrh-presah-krokve) → pokračuje.
  await expect(page.getByTestId('layer-overhang-2')).toHaveValue('auto');
  await expect(page.getByTestId('layer-overhang-2').locator('option').first()).toHaveText(
    'auto (jen krokve)',
  );
  await page.getByTestId('overhang-rafter-width').fill('100');
  await page.getByTestId('overhang-rafter-width').press('Enter');
  await expect.poll(async () => (await roofType(page)).overhang?.rafterWidth).toBe(100);
  await page.getByTestId('layer-overhang-2').selectOption('continue');
  await expect.poll(async () => (await roofType(page)).layers[2]).toBe('continue');
  // Podbití okapu vodorovně, podbití štítu vypnout.
  await page.getByTestId('soffit-eave-placement').selectOption('horizontal');
  await expect.poll(async () => (await roofType(page)).overhang?.eave?.placement).toBe('horizontal');
  await page.getByTestId('soffit-gable-on').uncheck();
  await expect.poll(async () => (await roofType(page)).overhang?.gable ?? null).toBeNull();
});

test('navrh-presah-krokve 6 / presah-strechy: řez okapem bez krovu – v přesahu pás dřeva krokví', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=presah-strechy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez okapy bez krovu').click();
  const canvas = page.getByTestId('section-canvas');
  const count = async () => Number(await canvas.getAttribute('data-primitives'));
  await expect.poll(count).toBeGreaterThan(0);
  const before = await count();
  // Nosná vrstva „končí u stěny“ (jako před P4): pás dřeva v přesahu obou okapů zmizí.
  await page.evaluate(() => {
    const b = window.__bim!;
    const t = Object.values(b.model().roofTypes).find((x) => x.mark === 'R1')!;
    b.run('roofType.setLayerOverhang', { typeId: t.id, layerIndex: 2, overhang: 'stop' });
  });
  await expect.poll(count).toBeLessThan(before);
  await page.evaluate(() => {
    const b = window.__bim!;
    const t = Object.values(b.model().roofTypes).find((x) => x.mark === 'R1')!;
    b.run('roofType.setLayerOverhang', { typeId: t.id, layerIndex: 2, overhang: 'auto' });
  });
  await expect.poll(count).toBe(before);
});

test('fronta-pripominek PR1209-3 / presah-strechy: přesah a podbití hned pod skladbou, krokve v přesahu jdou vypnout', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto('./?ukazka=presah-strechy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-types').click();
  await page.getByTestId('type-kind-roofs').click();
  await page.getByTestId('type-search').fill('pálená');
  await page.getByTestId('type-row').first().click();
  // Bez posouvání: sekce je nad vrstvami skladby, ne až pod sedmi vrstvami.
  await expect(page.getByTestId('soffit-eave-on')).toBeInViewport();
  await expect(page.getByTestId('overhang-core')).toBeInViewport();
  // Přesahují jen horní vrstvy: krokve končí u stěny, podbití vypnuté.
  await page.getByTestId('overhang-core').selectOption('stop');
  await expect.poll(async () => (await roofType(page)).layers[2]).toBe('stop');
  await page.getByTestId('soffit-eave-on').uncheck();
  await page.getByTestId('soffit-gable-on').uncheck();
  await expect.poll(async () => (await roofType(page)).overhang?.eave ?? null).toBeNull();
  await expect.poll(async () => (await roofType(page)).overhang?.gable ?? null).toBeNull();
});
