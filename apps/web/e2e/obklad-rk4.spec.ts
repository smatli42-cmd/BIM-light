// Výkres obkladu na společné službě kreslení (standard ručního kreslení, RK4) skutečnou myší a klávesnicí.
import { expect, test, type Page } from './base.ts';

interface Panel {
  wallId?: string;
  side?: string;
  x0: number;
  width: number;
}
interface Region {
  u0: number;
  u1: number;
}

async function open(page: Page) {
  await page.setViewportSize({ width: 2000, height: 1000 });
  await page.goto('./?ukazka=vykres-obkladu');
  await page.waitForFunction(
    () => !!window.__bim && Object.keys(window.__bim.model().roomElevations).length > 0,
  );
  const full = (
    (await page.evaluate(() => window.__bim!.query('roomElevation.list', {}))) as {
      name: string;
      face: string | null;
      roomId: string;
      panels: Panel[];
    }[]
  ).find((e) => e.face === null)!;
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-elevation-${full.name}`).click();
  const canvas = page.getByTestId('elevation-canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(100);
  const wall = full.panels.find((p) => p.wallId)!;
  const at = async (u: number, y: number) => {
    const box = (await canvas.boundingBox())!;
    const v = JSON.parse((await canvas.getAttribute('data-view')) ?? '{}') as {
      s: number;
      ox: number;
      oy: number;
    };
    return [box.x + v.ox + (wall.x0 + u) * v.s, box.y + v.oy - y * v.s] as const;
  };
  const widths = () =>
    page.evaluate(
      async (w) =>
        (window.__bim!.query('covering.faceZones', w) as { regions: Region[] }).regions.map((r) =>
          Math.round(r.u1 - r.u0),
        ),
      { roomId: full.roomId, wallId: wall.wallId, side: wall.side },
    );
  return { at, widths, wall };
}

test('standard-rucni-kresleni RK4: Dělit číslem, tah čáry s číslem, přepis dočasné kóty; každé jeden krok Zpět', async ({
  page,
}) => {
  const { at, widths } = await open(page);
  await page.getByTestId('elevation-canvas').hover();
  await page.keyboard.press('x');
  await page.mouse.move(...(await at(500, 1000)));
  await page.keyboard.type('600');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await widths())[0]).toBe(600);

  await page.mouse.move(...(await at(600, 900)));
  await page.mouse.down();
  await page.mouse.move(...(await at(750, 900)), { steps: 4 });
  await page.keyboard.type('150');
  await page.mouse.up();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await widths())[0]).toBe(750);

  await page.mouse.click(...(await at(750, 900)));
  await expect(page.getByTestId('elevation-divider-props')).toBeVisible();
  const [x, y] = await at(375, 1000);
  // Číslo kóty leží nad její čarou uprostřed; najde se kurzorem „text“.
  const canvas = page.getByTestId('elevation-canvas');
  let hit = false;
  for (let dy = -160; dy <= 160 && !hit; dy += 6) {
    await page.mouse.move(x + 10, y + dy);
    await page.waitForTimeout(20);
    hit = (await canvas.evaluate((e) => (e as HTMLElement).style.cursor)) === 'text';
    if (hit) await page.mouse.click(x + 10, y + dy);
  }
  expect(hit).toBe(true);
  await expect(page.getByTestId('value-edit')).toBeFocused();
  await page.keyboard.type('700');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await widths())[0]).toBe(700);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await widths())[0]).toBe(750);
});

test('standard-rucni-kresleni 2.16: Home ukáže celý výkres obkladu i po přiblížení a po změně velikosti okna', async ({
  page,
}) => {
  await open(page);
  const canvas = page.getByTestId('elevation-canvas');
  const scale = async () => (JSON.parse((await canvas.getAttribute('data-view')) ?? '{}') as { s: number }).s;
  const whole = await scale();
  await canvas.hover();
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -300);
  await expect.poll(scale).toBeGreaterThan(whole * 1.2);
  await page.keyboard.press('Home');
  await expect.poll(scale).toBeCloseTo(whole, 6);
  await page.setViewportSize({ width: 1500, height: 800 });
  // Plátno převezme novou velikost až po překreslení okna; Z předtím by výkres srovnalo na starou.
  await expect
    .poll(() =>
      canvas.evaluate((c: HTMLCanvasElement) => {
        // Velikost plátna = pixely mezi zaokrouhlenými hranami (canvas/canvas-size.ts), jinak by se kresba rozmazala.
        const { left, top, right, bottom } = c.getBoundingClientRect();
        const px = (n: number) => Math.round(n * (window.devicePixelRatio || 1));
        const same = c.width === px(right) - px(left) && c.height === px(bottom) - px(top);
        return same && window.innerWidth === 1500;
      }),
    )
    .toBe(true);
  await page.keyboard.press('z');
  await expect.poll(scale).toBeLessThan(whole);
});
