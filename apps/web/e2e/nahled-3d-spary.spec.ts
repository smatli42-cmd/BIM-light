// Prohlížečové testy: spárořez obkladů a dlažeb ve 3D (prvky stavby 9, docs/STAV-3d.md) – spáry z dotazu
// covering.joints jako čáry na povrchu, jedna síť na plochu; tlačítko Spáry v liště 3D okna (příkaz
// view3d.setTileJoints); vidět v Materiálech, Bílém modelu a Skrytých hranách, ne v Čárovém a Skice.
import { expect, test, type Page } from './base.ts';

const scene = (page: Page) => page.evaluate(() => window.__bim3d!.scene());
const joints = async (page: Page) => (await scene(page)).joints;

/** Počet spár podle jádra (dotaz pro AI), jen plochy, které 3D ukazuje (se spárami). */
const expected = (page: Page) =>
  page.evaluate(() => {
    const rows = window.__bim!.query('covering.joints', {}) as { segments: unknown[] }[];
    return rows.reduce((n, r) => n + r.segments.length, 0);
  });

test('prvky stavby 9: spáry ve 3D – počet podle covering.joints, tlačítko Spáry, režimy zobrazení', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=sparorez-3d&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const total = await expected(page);
  expect(total).toBeGreaterThan(100);
  await expect.poll(() => joints(page)).toBe(total);
  const s = await scene(page);
  // Jedna síť na plochu (ne na spáru): koupelna podlaha + stěny + ostění, hala podlaha.
  expect(s.jointMeshes).toBeGreaterThan(3);
  expect(s.jointMeshes).toBeLessThan(30);

  const button = page.getByTestId('view3d-joints');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await button.click();
  await expect.poll(() => joints(page)).toBe(0);
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Control+z');
  await expect.poll(() => joints(page)).toBe(total);

  for (const [mode, n] of [
    ['white', total],
    ['hidden-lines', total],
    ['wireframe', 0],
    ['sketch', 0],
    ['materials', total],
  ] as const) {
    await page.getByTestId('view3d-mode').selectOption(mode);
    await expect.poll(() => joints(page), mode).toBe(n);
  }
});
