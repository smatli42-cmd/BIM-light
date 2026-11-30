// Prohlížečový test kreslení krovu v půdorysu (požadavek uživatele 2026-11-28): stojatá stolice jen kliky
// nástroje Trám – pozednice na zeď, vaznice pod krokvemi, sloupek připojený k vaznici, pásek 45° na střed
// sloupku, krokve do střechy a párová kleština.
import { expect, test, type Page } from '@playwright/test';
import { clickAt } from './helpers.ts';

interface Row {
  id: string;
  role: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
  place: { kind: string } | null;
}
const rows = (page: Page) => page.evaluate(() => window.__bim!.query('beam.list', {})) as Promise<Row[]>;
const role = (page: Page, r: string) => page.getByTestId('new-beam-role').selectOption(r);

test('požadavek uživatele 2026-11-28 / krov v půdorysu: pozednice, vaznice, sloupek k vaznici, pásek, krokve, kleština', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov-pudorys');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.06, 250, 700));
  await page.getByTestId('tool-beam').click();
  await role(page, 'wallplate');
  await clickAt(page, 5000, 150);
  await expect.poll(async () => (await rows(page)).filter((r) => r.place?.kind === 'wall')).toHaveLength(1);
  await role(page, 'purlin');
  await clickAt(page, 500, 2000, 'Alt');
  await clickAt(page, 9500, 2000, 'Alt');
  await page.keyboard.press('Escape');
  const purlin = (await rows(page)).find((r) => r.role === 'purlin')!;
  expect(purlin.place?.kind).toBe('underRoof');
  // Horní líc pod krokvemi: ref. rovina z = 800 + y (vnější líc zdi y = 0, sklon 45°).
  expect(Math.abs(purlin.start.z - (800 + purlin.start.y))).toBeLessThan(1);
  await role(page, 'post');
  await clickAt(page, 2500, 2000, 'Alt');
  await clickAt(page, 4000, 2000);
  const post = (await rows(page)).find((r) => r.role === 'post')!;
  const top = (await page.evaluate((id) => window.__bim!.query('beam.ends', { beamId: id }), post.id)) as {
    point: { z: number };
  }[];
  expect(Math.abs(top[1]!.point.z - (purlin.start.z - 200))).toBeLessThan(1);
  await role(page, 'brace');
  await clickAt(page, 2500, 2000);
  await clickAt(page, 3500, 2000);
  const brace = (await rows(page)).find((r) => r.role === 'brace')!;
  expect(brace.start.x).toBeGreaterThan(2500);
  // Výchozí pásek (pokyn 2026-11-30): spodní hrana na líci sloupku 1800 nad podlahou (osa o 60 / cos 45° výš),
  // horní konec na spodním líci vaznice.
  expect(Math.round(brace.start.z)).toBe(1885);
  expect(Math.abs(brace.end.z - (purlin.start.z - 200))).toBeLessThan(1);
  await role(page, 'rafter');
  await clickAt(page, 2500, 1000);
  await clickAt(page, 2500, 7000);
  await expect.poll(async () => (await rows(page)).filter((r) => r.role === 'rafter')).toHaveLength(2);
  await role(page, 'collar');
  await clickAt(page, 2500, 1000);
  await clickAt(page, 2500, 7000);
  await expect.poll(async () => (await rows(page)).filter((r) => r.role === 'collar')).toHaveLength(2);
});
