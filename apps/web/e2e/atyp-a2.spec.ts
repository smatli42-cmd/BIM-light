// Atyp A2 (navrh-atyp-nabytek-2 kap. 5, přepínač atyp-a2, ukázka atyp-a2): tah šatní tyče s přichycením
// k výšce nad podlahou (jeden krok Zpět), přidání tyče klikem do přihrádky, vlastnosti nezávislého čela
// (pant, hláška) a vypnutí nezávislých čel (vrátí ho Zpět, E5-4).
import { expect, test, type Page } from './base.ts';
import { addGroup, frontPoint, openFlag, placeFn } from './nabytek-helpers.ts';

interface Rail {
  id: string;
  kind: string;
  z: number;
}

/** Otevře editor skříně s označením `mark` ze scény atyp-a2. */
async function open(page: Page, mark: string) {
  await openFlag(page, '&ukazka=atyp-a2');
  const at = await page.evaluate((m) => {
    const c = Object.values(window.__bim!.model().cabinets ?? {}).find((x) => x.mark === m)!;
    const p = { x: c.position.x + 500, y: c.position.y + 300 };
    return { id: c.id, page: window.__bim!.toPage(p.x, p.y) };
  }, mark);
  await page.mouse.click(at.page.x, at.page.y);
  await page.getByTestId('cabinet-open-editor').click();
  const main = page.getByTestId('cab-editor-main');
  await expect.poll(async () => Number(await main.getAttribute('data-primitives'))).toBeGreaterThan(10);
  const rails = (i: number) =>
    page.evaluate(
      ([cid, k]) =>
        (window.__bim!.query('cabinet.spaces', { cabinetId: cid }) as { spaces: { rails: Rail[] }[] }).spaces[
          k
        ]!.rails,
      [at.id, i] as const,
    );
  const cab = () => page.evaluate((cid) => window.__bim!.model().cabinets![cid]!, at.id);
  return { id: at.id, rails, cab };
}

test('navrh-atyp-nabytek-2 A2 příklad 1: tah horní tyče dolů – přichytí se k 1 700 nad podlahou; Zpět vrátí', async ({
  page,
}) => {
  const { rails } = await open(page, 'A21');
  expect((await rails(0)).map((r) => r.z)).toEqual([1000, 2000]);
  const from = await frontPoint(page, 450, 2000);
  const to = await frontPoint(page, 450, 1702);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, (from.y + to.y) / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
  await expect.poll(async () => (await rails(0))[1]!.z).toBe(1700);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await rails(0))[1]!.z).toBe(2000);
});

test('navrh-atyp-nabytek-2 A2 3.7: Vnitřek › Šatní tyč přidá druhou tyč, výsuvná zůstane', async ({
  page,
}) => {
  const { rails } = await open(page, 'A21');
  await placeFn(page, 'vnitrek', 'tyc');
  const p = await frontPoint(page, 850, 600);
  await page.mouse.move(p.x, p.y);
  await page.mouse.click(p.x, p.y);
  await expect.poll(async () => (await rails(1)).map((r) => r.kind)).toEqual(['pullout', 'fixed']);
});

test('navrh-atyp-nabytek-2 A2 příklady 4, 6: vybraná dvířka – pant, hláška; vypnutí nezávislých čel vrátí Zpět', async ({
  page,
}) => {
  const { cab } = await open(page, 'A22');
  await addGroup(page, 'cela');
  const own = page.getByTestId('cm-page').getByTestId('cm-fn-nezavis');
  await expect(own).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('front-problems')).toContainText('pant na příčce chybí');
  const p = await frontPoint(page, 520, 1800);
  // První klik přihrádka, druhý její dvířka.
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId('cm-title')).toContainText('Přihrádka');
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId('cm-title')).toHaveText('Dvířka');
  await page.getByTestId('cm-page').getByTestId('cm-fn-dvP').click();
  await expect
    .poll(
      async () => (await cab()).boards.filter((b) => b.role === 'door').sort((a, b) => a.x - b.x)[1]!.hinge,
    )
    .toBe('right');
  await page.keyboard.press('Escape');
  // Klik mimo skříň výběr zruší.
  await page.getByTestId('cab-editor-main').click({ position: { x: 5, y: 5 } });
  await expect(page.getByTestId('cm-unpick')).toHaveCount(0);
  await addGroup(page, 'cela');
  await own.click();
  await expect.poll(async () => (await cab()).fronts === undefined).toBe(true);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await cab()).fronts === undefined).toBe(false);
});
