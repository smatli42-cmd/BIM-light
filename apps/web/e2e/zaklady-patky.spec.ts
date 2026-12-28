// Prohlížečové testy základů Z2 (docs/navrh-zaklady.md kap. „Z2 Patky, deska, kreslení“, maketa N1, N4, E4, T1):
// nástroj Patka, pas kreslený čarou, tažení úchytů a info box patky. Data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, model, moveTo, near, px, run, selection, type Pt } from './helpers.ts';
import { openSection, panelClosed } from './panel-helpers.ts';

const N = 'navrh-zaklady Z2';
/** Snímky pro porovnání s maketou: SNIMKY=<složka> npx playwright test … zaklady-patky. */
const SHOTS = process.env['SNIMKY'];
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
/** Patky pergoly v ukázce. */
const [P1, P2] = [
  { x: 2850, y: -3215 },
  { x: 6350, y: -3215 },
];

async function start(page: Page, sample = 'zaklady-patky') {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`./?ukazka=${sample}`);
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 5, undefined, {
    timeout: 30_000,
  });
}
/** Sloupky pergoly leží mimo dům; v běžném půdorysu je na širším výkrese ukáže až oddálení. */
async function showPads(page: Page) {
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Oddálit' }).click();
}
async function openPlan(page: Page) {
  await openSection(page, 'contents');
  await page.getByRole('tab', { name: 'Pohledy' }).click();
  await page.locator('[data-testid="saved-view"][data-name="Základy"]').click();
  await expect(page.getByTestId('window').getByText('Půdorys základů · pod 1.NP')).toBeVisible();
  await panelClosed(page);
  // V půdorysu základů ukáže Home i patky mimo dům.
  await page.keyboard.press('Home');
}
/** Kolečko myši nad bodem modelu: záporné kroky přiblíží, kladné oddálí (bod zůstane na místě). */
async function wheel(page: Page, x: number, y: number, steps: number) {
  await moveTo(page, x, y);
  for (let i = 0; i < Math.abs(steps); i++) {
    await page.mouse.wheel(0, Math.sign(steps) * 120);
    await page.waitForTimeout(40);
  }
}
/** Přiblíží bod doprostřed okna tak, aby body tažení padly na celé pixely myši (krok tažení je 5 mm). */
async function zoomTo(page: Page, x: number, y: number, scale = 0.28) {
  const box = (await page.getByTestId('drawing-canvas').boundingBox())!;
  const at = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
  await page.evaluate((k) => window.__bim!.setView(k, 0, 0), scale);
  const p = await px(page, x, y);
  await page.evaluate(([k, dx, dy]) => window.__bim!.setView(k, dx, dy), [
    scale,
    at.x - p.x,
    at.y - p.y,
  ] as const);
}
async function tool(page: Page, id: 'footing' | 'footingPad') {
  await page.getByTestId('pal-foundation').click();
  await page.getByTestId(`tool-${id}`).click();
}
const footings = async (page: Page) => Object.values((await model(page)).footings);
const typeOf = async (page: Page, mark: string) =>
  Object.values((await model(page)).footingTypes).find((t) => t.mark === mark);
const padsOf = async (page: Page) => {
  const t = await typeOf(page, 'P1');
  return (await footings(page)).filter((f) => f.typeId === t?.id);
};
const drag = async (page: Page, a: [number, number], b: [number, number], mod?: 'Shift' | 'Alt') =>
  dragPx(page, await px(page, ...a), await px(page, ...b), mod);

test(`${N} / 1: nástroj Patka – bublina se sloupkem, klik založí, na volném místě samostatná`, async ({
  page,
}) => {
  await start(page);
  await showPads(page);
  await run(page, 'footing.delete', { footingIds: (await padsOf(page)).map((f) => f.id) });
  const before = (await footings(page)).length;
  // Sloupek doprostřed okna: u dolního okraje by se pod kurzor dostalo tlačítko hlášky (v širším písmu se zalomí).
  await zoomTo(page, P1.x, P1.y, 0.05);
  await tool(page, 'footingPad');
  await moveTo(page, P1.x, P1.y);
  const bubble = page.getByTestId('tool-bubble');
  await expect(bubble).toContainText('ergola 140 × 140');
  await expect(bubble).toContainText('patka P1, 500 × 500 × 800');
  await shot(page, 'N1-patka-program');
  await clickAt(page, P1.x, P1.y);
  expect((await padsOf(page))[0]).toMatchObject({ place: { on: 'host' } });
  await expect(page.getByText('Patka P1 je v půdorysu základů.')).toBeVisible();
  await expect(bubble).toContainText('základ už má');
  await page.getByTestId('footing-pad-new-angle').fill('45');
  await page.getByTestId('footing-pad-new-angle').press('Enter');
  await wheel(page, 5000, 8000, 4);
  await clickAt(page, 4600, -5000);
  expect((await padsOf(page)).at(-1)).toMatchObject({ place: { on: 'point', angle: 45 } });
  expect(await footings(page)).toHaveLength(before + 2);
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  expect(await footings(page)).toHaveLength(before);
});

test(`${N} / 1: posun sloupku v půdorysu podlaží posune patku pod ním`, async ({ page }) => {
  await start(page);
  await showPads(page);
  const at = () => page.evaluate(() => JSON.stringify(window.__bim!.query('foundation.outline', {})));
  const was = await at();
  await clickAt(page, P1.x, P1.y);
  const { kinds } = await selection(page);
  expect(kinds).toMatchObject({ beamIds: [expect.any(String)] });
  await run(page, 'selection.move', { beamIds: kinds.beamIds, vector: { x: 500, y: 0, z: 0 } });
  expect(await at()).not.toBe(was);
  await openPlan(page);
  await clickAt(page, P1.x + 500 + 200, P1.y + 200);
  await expect(page.getByTestId('footing-host')).toHaveText('pergola 140 × 140');
});

test(`${N} / 4: pas čarou – délka číslem, oblouk klávesou M, Zpět vrátí úsek, Enter končí`, async ({
  page,
}) => {
  await start(page);
  await openPlan(page);
  await wheel(page, 5000, 8000, 4);
  const before = (await footings(page)).length;
  await tool(page, 'footing');
  await expect(page.getByTestId('footing-method-wall')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'N1-program');
  await clickAt(page, 1000, -5500);
  await moveTo(page, 3000, -5500);
  await page.keyboard.type('4000');
  await shot(page, 'N1-cara-program');
  await page.keyboard.press('Enter');
  const line = (await footings(page)).at(-1)!;
  expect(line.place).toMatchObject({ on: 'line', width: 300 });
  const path = (line.place as { path: { start: { x: number }; end: { x: number } } }).path;
  expect(path.end.x - path.start.x).toBeCloseTo(4000, 0);
  await page.keyboard.press('m');
  await clickAt(page, 6500, -6500);
  expect((await footings(page)).at(-1)?.place).toMatchObject({ path: { kind: 'arc' } });
  await page.keyboard.press('Control+z');
  expect(await footings(page)).toHaveLength(before + 1);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  expect(await footings(page)).toHaveLength(before);
});

test(`${N} / 4: metoda Volná čára kreslí i přes stěnu a bere šířku zdi z pole`, async ({ page }) => {
  await start(page);
  await openPlan(page);
  await tool(page, 'footing');
  await page.getByTestId('footing-method-line').click();
  await wheel(page, 5000, 8000, 4);
  await page.getByTestId('footing-new-line-width').fill('200');
  await page.getByTestId('footing-new-line-width').press('Enter');
  await clickAt(page, 1000, -5500);
  await clickAt(page, 1000, -2500);
  expect((await footings(page)).at(-1)?.place).toMatchObject({ on: 'line', width: 200 });
});

test(`${N} / 4: čára začne přesně na konci zídky, roh se spojí`, async ({ page }) => {
  await start(page);
  await openPlan(page);
  await wheel(page, 5000, 8000, 4);
  await tool(page, 'footing');
  await page.getByTestId('footing-method-line').click();
  // Zídka končí v bodě −600, −4200; klik je schválně vedle.
  await clickAt(page, -560, -4240);
  await clickAt(page, -560, -5500);
  const last = (await footings(page)).at(-1)!;
  const { path } = last.place as { path: { start: Pt } };
  expect(near(path.start.x, -600) && near(path.start.y, -4200)).toBe(true);
  const ends = await page.evaluate((id) => {
    const q = window.__bim!.query('foundation.list', {}) as { footings: { id: string; ends: string[] }[] };
    return q.footings.find((f) => f.id === id)?.ends;
  }, last.id);
  expect(ends).toEqual(['joined', 'free']);
});

test(`${N} / 5: tažení rohu patky na 600 = číslo při tažení = pole typu = příkaz`, async ({ page }) => {
  await start(page);
  await openPlan(page);
  const parts = async () => JSON.stringify(await typeOf(page, 'P1'));
  const was = await parts();
  const undo = async () => {
    await page.keyboard.press('Control+z');
    expect(await parts()).toBe(was);
  };
  // Tažení rohu o 50 mm ven.
  await zoomTo(page, P1.x, P1.y);
  await clickAt(page, P1.x, P1.y);
  await expect(
    page.getByText(/Táhni roh pro rozměr\. Změna rozměru typu platí pro obě patky\./),
  ).toBeVisible();
  await drag(page, [P1.x + 250, P1.y + 250], [P1.x + 300, P1.y + 300]);
  const dragged = await parts();
  expect(await typeOf(page, 'P1')).toMatchObject({
    name: 'Patka 600 × 600',
    parts: [{ width: { fixed: 600 } }],
  });
  await undo();
  // Číslo napsané při tažení.
  const a = await px(page, P1.x + 250, P1.y + 250);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 30, a.y - 30, { steps: 3 });
  await page.keyboard.type('600');
  await shot(page, 'N4-tazeni-program');
  await page.keyboard.press('Enter');
  await page.mouse.up();
  expect(await parts()).toBe(dragged);
  await page.keyboard.press('Escape');
  await undo();
  // Příkaz.
  const [pad] = await padsOf(page);
  await run(page, 'footing.resize', { footingId: pad!.id, width: 600, length: 600 });
  expect(await parts()).toBe(dragged);
  await undo();
  // Pole v Editoru typů.
  await clickAt(page, P1.x, P1.y);
  await page.getByTestId('open-footing-type-editor').first().click();
  for (const field of ['width', 'length']) {
    await page.getByTestId(`footing-pad-${field}`).fill('600');
    await page.getByTestId(`footing-pad-${field}`).press('Enter');
  }
  expect(await parts()).toBe(dragged);
});

test(`${N} / 5: s Alt se změní jen tažená patka; bok pasu mění šířku a konec čáry délku`, async ({
  page,
}) => {
  await start(page);
  await openPlan(page);
  await zoomTo(page, P2.x, P2.y);
  await clickAt(page, P2.x, P2.y);
  await drag(page, [P2.x + 250, P2.y + 250], [P2.x + 350, P2.y + 350], 'Alt');
  const own = (await padsOf(page)).filter((f) => f.manual?.width === 700);
  expect(own).toHaveLength(1);
  expect(await typeOf(page, 'P1')).toMatchObject({ name: 'Patka 500 × 500' });
  // Pas pod zídkou x = −4200 (typ Pas 400: 400 mm).
  await wheel(page, P2.x + 300, P2.y + 300, 16);
  await clickAt(page, -4200, 1500);
  await expect(page.getByText('Táhni hranu pro šířku, konec pro přesah. Alt = jen tento pas.')).toBeVisible();
  const id = (await selection(page)).kinds.footingIds![0]!;
  const width = () =>
    page.evaluate((x) => {
      const q = window.__bim!.query('foundation.list', {}) as {
        footings: { id: string; parts: { width: number }[] }[];
      };
      return Math.max(...(q.footings.find((f) => f.id === x)?.parts.map((q) => q.width) ?? [0]));
    }, id);
  const w = (await width())!;
  await zoomTo(page, -4200, 500, 0.1);
  await drag(page, [-4200 - w / 2, 500], [-4200 - w / 2 - 100, 500], 'Alt');
  await expect.poll(width).toBe(w + 200);
  await page.keyboard.press('Control+z');
  await wheel(page, -4200, 500, 11);
  await drag(page, [-4200, 5200], [-4200, 6200]);
  const place = (await footings(page)).find((f) => f.id === id)?.place as { path: { start: Pt } };
  expect(near(place.path.start.x, -4200)).toBe(true);
  expect(near(place.path.start.y, 6200, 30)).toBe(true);
});

test(`${N} / N4: info box patky – vazba, výšky a výsledek jako v maketě`, async ({ page }) => {
  await start(page);
  await openPlan(page);
  await clickAt(page, P1.x, P1.y);
  const box = page.getByTestId('footing-info');
  await expect(page.getByText('Základová patka', { exact: true })).toBeVisible();
  await expect(box.getByTestId('footing-host')).toHaveText('pergola 140 × 140');
  await expect(box.getByTestId('footing-follow')).toBeChecked();
  await expect(box.getByTestId('footing-bottom')).toHaveValue('−1100');
  await expect(box.getByTestId('footing-depth')).toHaveText('800 mm');
  await expect(box.getByTestId('footing-concrete')).toHaveText('0,20 m³');
  await expect(box.getByTestId('footing-same')).toHaveText('2 ks');
  await shot(page, 'N4-program');
  await box.getByTestId('footing-angle').fill('30');
  await box.getByTestId('footing-angle').press('Enter');
  expect((await padsOf(page))[0]?.manual).toMatchObject({ angle: 30 });
  await box.getByTestId('footing-follow').click();
  await expect(box.getByTestId('footing-host')).toHaveText('samostatná patka');
});

test(`${N} / E4 a T1: typ patky v editoru a patky v 3D Jen základy`, async ({ page }) => {
  await start(page);
  await openPlan(page);
  await clickAt(page, P1.x, P1.y);
  await page.getByTestId('open-footing-type-editor').first().click();
  await expect(page.getByTestId('type-mark')).toHaveValue('P1');
  await expect(page.getByText('2 patky v projektu')).toBeVisible();
  await shot(page, 'E4-program');
  await page.getByTestId('footing-pad-shape-step').click();
  expect(await typeOf(page, 'P1')).toMatchObject({ parts: [{ profile: 'step', topWidth: { fixed: 300 } }] });
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await openSection(page, 'contents');
  await page.getByRole('tab', { name: 'Projekt', exact: true }).click();
  await page.getByTestId('open-3d-3D').click();
  await page.getByTestId('ib-storeys-3d').selectOption('foundation');
  await expect(page.getByTestId('foundation-Patky P1')).toHaveText('0,40 m³');
  await page.waitForTimeout(800);
  await shot(page, 'T1-program');
});

test(`${N} / 6: výkaz a půdorys – patky pergoly i schodiště po jednom řádku`, async ({ page }) => {
  await start(page);
  await openPlan(page);
  await page.waitForTimeout(300);
  await shot(page, 'V1-pudorys-program');
  const rows = await page.evaluate(() => {
    const h = window.__bim!;
    const id = Object.values(h.model().schedules).find((x) => x.name === 'Výkaz základů')!.id;
    const t = h.query('schedule.table', { scheduleId: id }) as { rows: { cells: Record<string, unknown> }[] };
    return t.rows.map((r) => Object.values(r.cells).join(' | '));
  });
  expect(rows.filter((r) => r.includes('základová patka') && r.includes('P1'))).toHaveLength(1);
  expect(rows.find((r) => r.includes('P1'))).toContain('| 0.4 |');
});

test(`${N} / K1: mělká patka a sloupek bez patky – varování, červené značky a oprava`, async ({ page }) => {
  await start(page);
  await openPlan(page);
  const [a, b] = await padsOf(page);
  await run(page, 'footing.update', { footingIds: [a!.id], bottom: -1000 });
  await run(page, 'footing.delete', { footingIds: [b!.id] });
  await page.getByTestId('ib-group-kontr-head').click();
  await page.getByTestId('check-run').click();
  await expect(page.getByText(/Patka P1: spára je 700 mm pod terénem, zadáno je nejméně 800/)).toBeVisible();
  await expect(page.getByText(/140 × 140.* nemá základ/).first()).toBeVisible();
  await shot(page, 'K1-program');
  await page.getByRole('button', { name: 'Založit patku' }).click();
  expect(await padsOf(page)).toHaveLength(2);
});
