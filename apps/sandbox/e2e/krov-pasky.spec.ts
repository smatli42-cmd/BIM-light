// Prohlížečové testy k připomínkám uživatele ke krovu (2026-11-29, scéna krov-pasky): Tab přes vaznici
// k sloupku v nástroji Trám, úprava hotového pásku v info boxu (náhled s kótou), posun sloupku číslem kóty,
// pásek a párová kleština klikem ve 3D okně.
import { expect, test, type Page } from '@playwright/test';
import { clickAt, moveTo } from './helpers.ts';

interface Row {
  id: string;
  role: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
  place: { kind: string; postId?: string; footHeight?: number } | null;
}
const rows = (page: Page) => page.evaluate(() => window.__bim!.query('beam.list', {})) as Promise<Row[]>;
const byRole = async (page: Page, r: string) => (await rows(page)).filter((b) => b.role === r);
const P = 'připomínky krov 2026-11-29';

async function openPlan(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov-pasky');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.07, 120, 680));
}

test(`${P} / Tab v nástroji Trám: sloupek pod vaznicí, pak vaznice – nový pásek`, async ({ page }) => {
  await openPlan(page);
  await page.getByTestId('tool-beam').click();
  await page.getByTestId('new-beam-role').selectOption('brace');
  await expect(page.getByTestId('beam-brace-sketch')).toBeVisible();
  await expect(page.getByTestId('beam-place')).toContainText('Výška napojení na sloupek od podlahy');
  await moveTo(page, 9000, 2030);
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('hint')).toContainText('Tab 2/2: Trám – vaznice – klik použije');
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('hint')).toContainText('Tab 1/2: Trám – sloupek');
  await clickAt(page, 9000, 2030);
  await clickAt(page, 9700, 2000);
  const post = (await byRole(page, 'post')).find((b) => b.start.x === 9000 && b.start.y === 2000)!;
  await expect
    .poll(async () => (await byRole(page, 'brace')).filter((b) => b.place?.postId === post.id))
    .toHaveLength(1);
  const brace = (await byRole(page, 'brace')).find((b) => b.place?.postId === post.id)!;
  expect(brace.end.x).toBe(9885.1);
  expect(brace.place?.footHeight).toBe(1800);
});

test(`${P} / hotový pásek: změna výšky napojení v info boxu (pokyn 2026-11-30), posun sloupku číslem kóty`, async ({
  page,
}) => {
  await openPlan(page);
  // Pásek vpravo od prostředního sloupku dolní vaznice (osa y = 5000, spoj x = 5800).
  await clickAt(page, 5300, 5000);
  await expect(page.getByTestId('brace-info')).toBeVisible();
  await expect(page.getByTestId('brace-sketch')).toBeVisible();
  const id = (await page.evaluate(() => window.__bim!.selection().beams))[0]!;
  await page.getByTestId('brace-foot').fill('1500');
  await page.getByTestId('brace-foot').press('Enter');
  await expect.poll(async () => (await rows(page)).find((b) => b.id === id)?.end.x).toBe(6185.1);
  await expect(page.getByTestId('brace-result')).toContainText('1185 mm');
  // Výška nad vaznicí: příkaz odmítne, info box upozorní, pásek se nezmění.
  await page.getByTestId('brace-foot').fill('2650');
  await page.getByTestId('brace-foot').press('Enter');
  await expect(page.getByTestId('brace-warning')).toContainText('vaznici nezasáhne');
  expect((await rows(page)).find((b) => b.id === id)?.end.x).toBe(6185.1);
  // Sloupek vlevo nahoře vybrat, klik na číslo kóty od čela vaznice, 3000 → osa sloupku x = 3070.
  await clickAt(page, 1000, 2000);
  const post = (await page.evaluate(() => window.__bim!.selection().beams))[0]!;
  const dims = await page.evaluate(() => window.__bim!.perms());
  const dimId = await page.evaluate((pid) => {
    const ds = Object.values(window.__bim!.model().dimensions) as {
      id: string;
      refs?: { ownerId?: string }[];
    }[];
    return ds.find((d) => d.refs?.some((r) => r.ownerId === pid))!.id;
  }, post);
  const dim = dims.find((d) => d.id === dimId)!;
  await page.mouse.click(dim.text.x, dim.text.y);
  await page.getByTestId('value-edit').fill('3000');
  await page.getByTestId('value-edit').press('Enter');
  await expect.poll(async () => (await rows(page)).find((b) => b.id === post)?.start.x).toBe(3070);
  const own = (await byRole(page, 'brace')).filter((b) => b.place?.postId === post);
  expect(own.map((b) => b.end.x).sort((a, b) => a - b)).toEqual([2184.9, 3955.1]);
});

test(`${P} / 3D okno: pásek, párová kleština a sloupek klikem na prvky`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov-pasky&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  await page.getByTestId('tool-beam').click();
  await page.getByTestId('new-beam-role').selectOption('brace');
  const all = await rows(page);
  const post = all.find((b) => b.role === 'post' && b.start.x === 9000 && b.start.y === 2000)!;
  const purlin = all.find((b) => b.role === 'purlin' && b.start.y === 2000)!;
  const hit = (id: string) => page.evaluate((x) => window.__bim3d!.hitOf(x), id);
  await expect.poll(() => hit(post.id)).not.toBeNull();
  const a = (await hit(post.id))!;
  await page.mouse.click(a.x, a.y);
  const b = (await hit(purlin.id))!;
  await page.mouse.click(b.x, b.y);
  await expect
    .poll(async () => (await byRole(page, 'brace')).filter((x) => x.place?.postId === post.id))
    .toHaveLength(1);
  await page.getByTestId('new-beam-role').selectOption('collar');
  const rafters = (await byRole(page, 'rafter')).filter((r) => r.start.x === 7500);
  for (const r of rafters) {
    const p = (await hit(r.id))!;
    await page.mouse.click(p.x, p.y);
  }
  await expect.poll(async () => (await byRole(page, 'collar')).length).toBe(4);
  // Sloupek ve 3D: klik na vaznici (bod pod její osou) a znovu na vaznici (vršek k ní).
  await page.getByTestId('new-beam-role').selectOption('post');
  const lower = all.find((x) => x.role === 'purlin' && x.start.y === 5000)!;
  const q = (await hit(lower.id))!;
  await page.mouse.click(q.x, q.y);
  await page.mouse.click(q.x, q.y);
  await expect.poll(async () => (await byRole(page, 'post')).length).toBe(7);
  const added = (await byRole(page, 'post')).find((x) => !all.some((y) => y.id === x.id))!;
  expect(added.start.y).toBe(5000);
});
