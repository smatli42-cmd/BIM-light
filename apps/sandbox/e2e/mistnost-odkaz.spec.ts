// Prohlížečový test odkazové čáry popisky místnosti (pokyn uživatele 2026-11-30; Revit Room Tag – Leader):
// razítko tažené mimo místnost zapne čáru, kolečko v půlce úseku přidá lom, tažení konce, pravý klik
// odebere lom, přepínač v info boxu čáru vypne.
import { expect, test } from '@playwright/test';
import { clickAt, clickPx, dragPx, model, open, px, room, type Pt } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

const leader = async (page: Parameters<typeof model>[0]) =>
  Object.values((await model(page)).rooms)[0]!.tagLeader;

test('pokyn uživatele 2026-11-30 / popiska místnosti: zapnutí posunem, lom, tažení konce, odebrání, vypnutí', async ({
  page,
}) => {
  await room(page);
  await page.keyboard.press('n');
  await clickAt(page, 2000, 1500);
  await page.keyboard.press('Escape');
  await clickAt(page, 1000, 800);
  // Razítko mimo místnost (pod spodní stěnu) → čára se zapne sama.
  await dragPx(page, await px(page, 2000, 1500), await px(page, 2000, -1500));
  await expect.poll(() => leader(page)).toEqual({ elbows: [] });
  await expect(page.getByTestId('room-leader-on')).toBeChecked();
  // Kolečko v půlce úseku (od okraje razítka k bodu uvnitř) tažením přidá lom.
  const pts = await page.evaluate(() => {
    const h = window.__bim!;
    const rows = h.query('room.tagLeaders', { viewId: h.viewId() }) as { leader: { points: Pt[] } }[];
    return rows[0]!.leader.points;
  });
  const [a, b] = [pts[0]!, pts[1]!];
  await dragPx(page, await px(page, (a.x + b.x) / 2, (a.y + b.y) / 2), await px(page, 1000, 0));
  await expect.poll(async () => (await leader(page))?.elbows.length).toBe(1);
  // Tažení konce čáry v místnosti (volný konec).
  await dragPx(page, await px(page, 2000, 1500), await px(page, 1500, 1000));
  await expect.poll(async () => (await leader(page))?.end).toEqual({ x: 1500, y: 1000 });
  // Pravý klik na lom → Odebrat lom.
  await clickPx(page, await px(page, 1000, 0), 'right');
  await page.getByRole('button', { name: 'Odebrat lom' }).click();
  await expect.poll(async () => (await leader(page))?.elbows.length).toBe(0);
  // Zakončení a vypnutí v info boxu.
  await page.getByTestId('room-leader-mark').selectOption('arrow');
  await expect.poll(async () => (await leader(page))?.endMark).toBe('arrow');
  await page.getByTestId('room-leader-on').uncheck();
  await expect.poll(() => leader(page)).toBeUndefined();
});
