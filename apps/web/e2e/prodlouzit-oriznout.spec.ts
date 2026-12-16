import { expect, test } from './base.ts';
import { clickAt, model, moveTo, open, run, wall, wallById, walls } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

/** Napojení stěny z modelu (vlastní místo → druhá stěna, místo na ní). */
async function links(page: Parameters<typeof model>[0], id: string) {
  const m = await model(page);
  return Object.values(m.relations)
    .filter((r) => r.kind === 'wall-connection')
    .flatMap((r) => {
      if (r.relating.wallId === id) return [`${r.relating.at}>${r.related.wallId}:${r.related.at}`];
      if (r.related.wallId === id) return [`${r.related.at}>${r.relating.wallId}:${r.relating.at}`];
      return [];
    });
}

test.describe('pravidla-interakce / Prodloužit a oříznout [R, 2026-11-29]', () => {
  test('Prodloužit (Shift+E): klik u konce prodlouží stěnu k líci nejbližší stěny a napojí ji v T', async ({
    page,
  }) => {
    const a = await wall(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    const b = await wall(page, { x: 5000, y: -2000 }, { x: 5000, y: 2000 });
    await page.keyboard.press('Shift+E');
    await expect(page.getByTestId('tool-extend')).toHaveAttribute('aria-pressed', 'true');
    await moveTo(page, 2800, 150);
    await expect(page.getByTestId('hint')).toContainText('Prodloužit');
    await clickAt(page, 2800, 150);
    expect((await wallById(page, a)).path.end.x).toBeCloseTo(4700, 6);
    expect(await links(page, a)).toEqual([`ATEND>${b}:ATPATH`]);
    // Nástroj zůstává; druhý klik na prvek bez cíle = hláška s vysvětlením.
    await clickAt(page, 200, 150);
    await expect(page.getByTestId('toast').last()).toContainText('není žádná stěna');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('tool-select')).toHaveAttribute('aria-pressed', 'true');
  });

  test('Oříznout (Shift+T): úsek mezi dvěma stěnami se vyřízne, stěna se rozdělí', async ({ page }) => {
    const b1 = await wall(page, { x: 2000, y: -2000 }, { x: 2000, y: 2000 });
    await wall(page, { x: 4000, y: -2000 }, { x: 4000, y: 2000 });
    const a = await wall(page, { x: 0, y: 0 }, { x: 7000, y: 0 });
    await page.keyboard.press('Shift+T');
    await clickAt(page, 3000, 150);
    expect((await wallById(page, a)).path.end.x).toBeCloseTo(1700, 6);
    expect(await links(page, a)).toEqual([`ATEND>${b1}:ATPATH`]);
    const ws = await walls(page);
    expect(ws.length).toBe(4);
    const rest = ws.find((w) => Math.abs(w.path.start.x - 4000) < 1e-6 && w.path.start.y === 0);
    expect(rest?.path.end.x).toBeCloseTo(7000, 6);
  });

  test('Shift v nástroji přepne Prodloužit ↔ Oříznout: přesah za stěnou se odstraní', async ({ page }) => {
    await wall(page, { x: 3000, y: -2000 }, { x: 3000, y: 2000 });
    const a = await wall(page, { x: 0, y: 0 }, { x: 6000, y: 0 });
    await page.keyboard.press('Shift+E');
    await clickAt(page, 5000, 150, 'Shift');
    expect((await wallById(page, a)).path.end.x).toBeCloseTo(2700, 6);
  });

  test('připomínka uživatele 2026-12-16 / TR v půdorysu: 2D čára dotčená jen konci se smaže', async ({
    page,
  }) => {
    const storeyId = await page.evaluate(() => window.__bim!.storeyId());
    const line = async (a: { x: number; y: number }, b: { x: number; y: number }) =>
      (await run(page, 'draft.create', { storeyId, shape: { kind: 'line', a, b } }))[0]!;
    await line({ x: 0, y: 0 }, { x: 3000, y: 0 });
    await line({ x: 0, y: 2000 }, { x: 3000, y: 2000 });
    const v = await line({ x: 1500, y: 0 }, { x: 1500, y: 2000 });
    await page.keyboard.press('Shift+T');
    await clickAt(page, 1500, 1000);
    expect((await model(page)).drafts[v]).toBeUndefined();
  });
});
