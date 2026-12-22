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
  await page.getByTestId('window-type-R1').click();
  // Krokve s TI (vrstva 2 odspodu): auto = jen krokve (navrh-presah-krokve) → pokračuje.
  await page.getByTestId('fp-sec-over-head').click();
  await expect(page.getByTestId('overhang-core-auto')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('overhang-rafter-material')).toBeVisible();
  await page.getByTestId('tl-rafter').fill('100');
  await page.getByTestId('tl-rafter').press('Enter');
  await expect.poll(async () => (await roofType(page)).overhang?.rafterWidth).toBe(100);
  await page.getByTestId('overhang-core-continue').click();
  await expect.poll(async () => (await roofType(page)).layers[2]).toBe('continue');
  // Podbití okapu vodorovně, podbití štítu vypnout.
  await page.getByTestId('fp-sec-soffit-head').click();
  await page.getByTestId('soffit-eave-horizontal').click();
  await expect.poll(async () => (await roofType(page)).overhang?.eave?.placement).toBe('horizontal');
  await page.getByTestId('soffit-gable').uncheck();
  await expect.poll(async () => (await roofType(page)).overhang?.gable ?? null).toBeNull();
  // „Jen krokve“ jde i u jiné vrstvy než nosné, s vlastním materiálem krokví.
  await page.getByTestId('fp-sec-layers-head').click();
  // Třetí řádek shora (lať pod krytinou): nad ní vrstvy jsou, krokve ji v přesahu můžou nahradit.
  await page.getByTestId('layer-no-3').click();
  if (!(await page.getByTestId('layer-detail').count())) await page.getByTestId('layer-no-3').click();
  await page.getByTestId('layer-overhang-rafters').click();
  await page.getByTestId('layer-rafter-material').selectOption({ label: 'Ocel' });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const m = window.__bim!.model();
        const t = Object.values(m.roofTypes).find((x) => x.mark === 'R1')!;
        const l = m.compositions[t.compositionId]!.layers.at(-3)!;
        return [l.overhang, m.materials[l.overhangMaterialId ?? '']?.name];
      }),
    )
    .toEqual(['rafters', 'Ocel']);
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
  await page.getByTestId('window-type-R1').click();
  // Bez posouvání: hlavičky Přesah a Podbití jsou vidět hned, ne až pod sedmi vrstvami.
  await expect(page.getByTestId('fp-sec-over-head')).toBeInViewport();
  await expect(page.getByTestId('fp-sec-soffit-head')).toBeInViewport();
  // Přesahují jen horní vrstvy: krokve končí u stěny, podbití vypnuté.
  await page.getByTestId('fp-sec-over-head').click();
  await page.getByTestId('overhang-core-stop').click();
  await expect.poll(async () => (await roofType(page)).layers[2]).toBe('stop');
  await page.getByTestId('fp-sec-soffit-head').click();
  await page.getByTestId('soffit-eave-none').click();
  await page.getByTestId('soffit-gable').uncheck();
  await expect.poll(async () => (await roofType(page)).overhang?.eave ?? null).toBeNull();
  await expect.poll(async () => (await roofType(page)).overhang?.gable ?? null).toBeNull();
});
