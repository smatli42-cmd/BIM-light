// Prohlížečové testy – řezy dál (2026-12-07): v záhlaví okna řezu Plné praporky (styl), Kóty terénu
// z kót terénu u nároží v půdorysu, a Řez A / Řez B v rozbalovači řezu 3D okna (view3d.cutBySection).
import { expect, test, type Page } from './base.ts';

interface Level {
  sectionId: string;
  ref: { kind: string; which?: string };
}
const terrainDims = (page: Page, sectionId: string) =>
  page.evaluate(
    (id) =>
      (Object.values(window.__bim!.model().levelDims ?? {}) as Level[]).filter(
        (d) => d.sectionId === id && d.ref.kind === 'terrainMark',
      ).length,
    sectionId,
  );
const sectionId = (page: Page, name: string) =>
  page.evaluate((n) => Object.values(window.__bim!.model().sections).find((s) => s.name === n)!.id, name);

// Revize rozhraní R2: tlačítka Plné praporky a Okótovat… ze záhlaví řezu odpadla, příkazy zůstávají v registru
// (AI, základ 15) – test je volá přímo.
test('STAV Další krok / řezy: Plné praporky ve stylu a Kóty terénu příkazem pro okno řezu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=rezy-praporky');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
  const a = await sectionId(page, 'Řez A');
  // Řez A se dívá k severu: zadní nároží, u každého UT a RT.
  expect(await terrainDims(page, a)).toBe(4);

  const styleFilled = () =>
    page.evaluate((id) => {
      const m = window.__bim!.model();
      return (
        m.display.styles[m.sections[id]!.styleId]!.items?.['levelDim.mark']?.options?.['filled'] === true
      );
    }, a);
  expect(await styleFilled()).toBe(false);
  await page.evaluate((id) => {
    const m = window.__bim!.model();
    const items = { 'levelDim.mark': { options: { filled: true } } };
    window.__bim!.run('display.setItems', { styleId: m.sections[id]!.styleId, items });
  }, a);
  expect(await styleFilled()).toBe(true);
  await page.keyboard.press('Control+z');
  await expect.poll(styleFilled).toBe(false);

  // Řez B (k západu): kóty terénu příkazem, druhé volání nic neopakuje.
  const b = await sectionId(page, 'Řez B');
  expect(await terrainDims(page, b)).toBe(0);
  const terrain = () => page.evaluate((id) => window.__bim!.run('levelDim.terrain', { sectionId: id }), b);
  await terrain();
  await expect.poll(() => terrainDims(page, b)).toBe(4);
  await terrain().catch(() => undefined);
  expect(await terrainDims(page, b)).toBe(4);
});

test('STAV Další krok / řezy: Řez A / Řez B v rozbalovači řezu 3D okna', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=rez-3d&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const [a, b] = [await sectionId(page, 'Řez A'), await sectionId(page, 'Řez B')];
  const kind = page.getByTestId('view3d-cut-kind');
  await expect(kind).toHaveValue(`section:${a}`);
  await kind.selectOption({ label: 'Řez B' });
  const cutSection = () =>
    page.evaluate(
      () => (window.__bim!.query('view3d.list', {}) as { cutSectionId: string | null }[])[0]!.cutSectionId,
    );
  await expect.poll(cutSection).toBe(b);
  await expect(kind).toHaveValue(`section:${b}`);
  await kind.selectOption('vertical');
  await expect.poll(cutSection).toBe(null);
  await page.getByTestId('view3d-cut').click();
  await expect(kind).toHaveCount(0);
});
