// Prohlížečové testy trámů krovu S4a (zadání koordinátora 2026-11-28): nástroj Trám v půdorysu (dva kliky,
// výšky z info boxu), výběr klikem a info box, úchop konce, kopie v rozteči z info boxu; v okně řezu
// kreslení trámu ve skutečné výšce (bod řezu = 3D bod) a Del.
import { expect, test, type Page } from './base.ts';
import { clickAt, open } from './helpers.ts';
import { beamSection, newBeamRole } from './krov-helpers.ts';

interface BeamRow {
  id: string;
  role: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
}

const beams = (page: Page) => page.evaluate(() => window.__bim!.query('beam.list', {})) as Promise<BeamRow[]>;

async function setNumber(page: Page, testid: string, value: string) {
  const f = page.getByTestId(testid);
  await f.fill(value);
  await f.press('Enter');
}

test('S4a / půdorys: nástroj Trám – dva kliky, výšky z info boxu, výběr, úchop konce, kopie v rozteči', async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-beam').click();
  await newBeamRole(page, 'purlin');
  await beamSection(page, 'pos');
  await setNumber(page, 'new-beam-start-z', '2400');
  await setNumber(page, 'new-beam-end-z', '2400');
  await clickAt(page, 0, 0);
  await clickAt(page, 4000, 0);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await beams(page)).length).toBe(1);
  const [b] = await beams(page);
  expect(b!.role).toBe('purlin');
  expect([b!.start, b!.end]).toEqual([
    { x: 0, y: 0, z: 2400 },
    { x: 4000, y: 0, z: 2400 },
  ]);
  // Výběr klikem do trámu a info box.
  await page.keyboard.press('Escape');
  await clickAt(page, 2000, 30);
  await expect
    .poll(async () => (await page.evaluate(() => window.__bim!.selection())).beams)
    .toEqual([b!.id]);
  await beamSection(page, 'geom');
  await expect(page.getByTestId('beam-length')).toHaveText('4 000 mm');
  // Úchop konce: tažení na x = 5000 (Alt bez přichycení), výška zůstane.
  await clickAt(page, 4000, 0);
  await clickAt(page, 5000, 0, 'Alt');
  await expect.poll(async () => (await beams(page))[0]!.end).toEqual({ x: 5000, y: 0, z: 2400 });
  // Kopie v rozteči 1000 po ose Y, 2×.
  await beamSection(page, 'array');
  await page.getByTestId('beam-array-dir').selectOption('y');
  await setNumber(page, 'beam-array-spacing', '1000');
  await setNumber(page, 'beam-array-count', '2');
  await page.getByTestId('beam-array-run').click();
  await expect.poll(async () => (await beams(page)).map((x) => x.start.y)).toEqual([0, 1000, 2000]);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await beams(page)).length).toBe(1);
});

async function at(page: Page, u: number, z: number) {
  const c = page.getByTestId('section-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + u * v.s, y: box.y + v.oy - z * v.s };
}

async function clickSection(page: Page, u: number, z: number, mod?: 'Alt') {
  const p = await at(page, u, z);
  await page.mouse.move(p.x, p.y, { steps: 2 });
  if (mod) await page.keyboard.down(mod);
  await page.mouse.down();
  await page.mouse.up();
  if (mod) await page.keyboard.up(mod);
}

test('S4a / řez: scéna krov – trám nakreslený v řezu leží ve skutečné výšce v rovině řezu, Del smaže', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
  const before = (await beams(page)).length;
  await page.getByTestId('tool-beam').click();
  await newBeamRole(page, 'collar');
  // Kleština v řezu: z u = 3000 do u = 7000 ve výšce 1800 (Alt = bez přichycení).
  const sec = await page.evaluate(
    () => Object.values(window.__bim!.model().sections).find((s) => s.name === 'Řez A')!.id,
  );
  const u = (y: number) =>
    page.evaluate(
      ([id, y]) => {
        const b = window.__bim!;
        const pt = b.query('section.modelPoint', { sectionId: id, u: 0, z: 0 }) as { y: number };
        return y - pt.y;
      },
      [sec, y] as const,
    );
  await clickSection(page, await u(3000), 1800, 'Alt');
  await clickSection(page, await u(5000), 1800, 'Alt');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await beams(page)).length).toBe(before + 1);
  const added = (await beams(page)).at(-1)!;
  expect(added.role).toBe('collar');
  // Bod v rovině řezu (x = 2520), y a výška podle kliku (± 1 px výkresu).
  const near = (a: number, b: number) => Math.abs(a - b) <= 20;
  expect(Math.round(added.start.x)).toBe(2520);
  expect(near(added.start.y, 3000) && near(added.end.y, 5000)).toBe(true);
  expect(near(added.start.z, 1800) && near(added.end.z, 1800)).toBe(true);
  // Výběr trámu v řezu a Del.
  await page.keyboard.press('Escape');
  await clickSection(page, await u(4000), 1800);
  await expect
    .poll(async () => (await page.evaluate(() => window.__bim!.selection())).beams)
    .toEqual([added.id]);
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await beams(page)).length).toBe(before);
});

test('hlášení uživatele 2026-11-28 / řez: kurzor kříž, značka přichycení ke spodnímu líci krokví, krokev spodním lícem na čáře', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov-rez');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  const canvas = page.getByTestId('section-canvas');
  await expect(canvas).toHaveAttribute('data-view', /"s"/);
  await page.getByTestId('tool-beam').click();
  await expect.poll(() => canvas.evaluate((c) => getComputedStyle(c).cursor)).toBe('crosshair');
  const sec = await page.evaluate(
    () => Object.values(window.__bim!.model().sections).find((s) => s.name === 'Řez A')!.id,
  );
  const y0 = await page.evaluate(
    (id) => (window.__bim!.query('section.modelPoint', { sectionId: id, u: 0, z: 0 }) as { y: number }).y,
    sec,
  );
  // Spodní líc nosné vrstvy (ref. rovina): z = 800 + y; najedeme kousek nad něj.
  const p1 = await at(page, 1000 - y0, 1806);
  await page.mouse.move(p1.x, p1.y, { steps: 3 });
  await expect(canvas).toHaveAttribute('data-snap', /nosná vrstva/);
  await page.mouse.down();
  await page.mouse.up();
  const p2 = await at(page, 3500 - y0, 4306);
  await page.mouse.move(p2.x, p2.y, { steps: 3 });
  await expect(canvas).toHaveAttribute('data-snap', /nosná vrstva/);
  await page.mouse.down();
  await page.mouse.up();
  await page.keyboard.press('Escape');
  const r = (await beams(page)).find((b) => b.role === 'rafter')!;
  // Krokev leží spodním lícem na kreslené čáře: osa = spodní líc, body na ref. rovině.
  expect(Math.abs(r.start.z - (800 + r.start.y))).toBeLessThan(15);
  expect(Math.abs(r.end.z - (800 + r.end.y))).toBeLessThan(15);
  const row = (await page.evaluate(() => window.__bim!.query('beam.list', { role: 'rafter' }))) as {
    vAlign: string;
  }[];
  expect(row[0]!.vAlign).toBe('bottom');
  // Výběr krokve v řezu a zakončení konce svisle (panel, Zakončení).
  await page.keyboard.press('Escape');
  const mid = await at(page, 2250 - y0, 3050 + 80);
  await page.mouse.move(mid.x, mid.y, { steps: 2 });
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(async () => (await page.evaluate(() => window.__bim!.selection())).beams).toEqual([r.id]);
  await beamSection(page, 'cuts');
  await page.getByTestId('beam-end-cut').click();
  await page.getByTestId('beam-end-cut-vertical').click();
  await expect
    .poll(async () => {
      const rows = (await page.evaluate(() => window.__bim!.query('beam.list', { role: 'rafter' }))) as {
        endCut: { kind: string };
      }[];
      return rows[0]!.endCut.kind;
    })
    .toBe('vertical');
});

interface EndRow {
  cut: { kind: string };
  point: { x: number; y: number; z: number };
}
const ends = (page: Page, beamId: string) =>
  page.evaluate((id) => window.__bim!.query('beam.ends', { beamId: id }), beamId) as Promise<EndRow[]>;

test('požadavek uživatele 2026-11-28 / Spojit prvky (E): klik na dva trámy = roh s pokosem, klik na trám a vaznici = k líci', async ({
  page,
}) => {
  await open(page);
  const [a, b, post, purlin] = await page.evaluate(() => {
    const h = window.__bim!;
    const st = h.storeyId();
    const mk = (p: Record<string, unknown>) => h.run('beam.create', { storeyId: st, ...p })[0]!;
    return [
      mk({ start: { x: 0, y: 0, z: 0 }, end: { x: 2700, y: 0, z: 0 } }),
      mk({ start: { x: 3000, y: 300, z: 0 }, end: { x: 3000, y: 2500, z: 0 } }),
      mk({ role: 'post', start: { x: 3500, y: 1500, z: 0 }, end: { x: 3500, y: 1500, z: 2000 } }),
      mk({
        role: 'purlin',
        start: { x: 3200, y: 1000, z: 2800 },
        end: { x: 5000, y: 1000, z: 2800 },
        vAlign: 'top',
      }),
    ];
  });
  await page.keyboard.press('e');
  await expect(page.getByTestId('join-info')).toBeVisible();
  await clickAt(page, 1500, 20);
  await clickAt(page, 3020, 1500);
  await expect.poll(async () => (await ends(page, a!))[1]?.cut.kind).toBe('miter');
  expect((await ends(page, b!))[0]?.cut.kind).toBe('miter');
  // Sloupek (vedle vaznice) a vaznice: sloupek se prodlouží k jejímu spodnímu líci.
  await clickAt(page, 3500, 1500);
  await clickAt(page, 4500, 1000);
  await expect.poll(async () => Math.round((await ends(page, post!))[1]?.point.z ?? 0)).toBe(2600);
  expect(purlin).toBeTruthy();
  await page.keyboard.press('Escape');
});

test('požadavek uživatele 2026-11-28 / Zakončit podle střechy: krokev na okap a hřeben, přesah střechy konec posune', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov-spojit');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const r = await page.evaluate(
    () =>
      Object.values(window.__bim!.model().elements).find(
        (e) => e.category === 'beam' && e.role === 'rafter' && e.start.y < 1000,
      )!.id,
  );
  await clickAt(page, 1500, 1500);
  await expect.poll(async () => (await page.evaluate(() => window.__bim!.selection())).beams).toEqual([r]);
  await beamSection(page, 'cuts');
  await page.getByTestId('beam-cut-roof').click();
  await expect.poll(async () => Math.round((await ends(page, r))[0]?.point.y ?? 0)).toBe(-500);
  expect(Math.round((await ends(page, r))[1]?.point.y ?? 0)).toBe(4000);
  await page.evaluate(() => {
    const roof = Object.values(window.__bim!.model().elements).find((e) => e.category === 'roof')!;
    window.__bim!.run('roof.update', { roofIds: [roof.id], overhang: 900 });
  });
  await expect.poll(async () => Math.round((await ends(page, r))[0]?.point.y ?? 0)).toBe(-900);
});
