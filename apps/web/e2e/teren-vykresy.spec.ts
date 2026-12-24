// Prohlížečové testy terénu ve výkresech (navrh-teren, etapa T1b): výběr klikem na vrstevnici a na čáru v řezu,
// Vrstevnice, Terén v řezu / pohledu a Okótovat v info boxu, kóta RT z terénu a ručně.
import { expect, test, type Page } from './base.ts';

const roles = (page: Page, name: string) =>
  page.evaluate((n) => {
    const m = window.__bim!.model();
    const s = Object.values(m.sections).find((x) => x.name === n)!;
    return window.__bim!.query('levelDim.list', { sectionId: s.id }) as { text: string; ref: { kind: string } }[]; // prettier-ignore
  }, name);
const style = (page: Page, key: string) =>
  page.evaluate((k) => {
    const styles = Object.values(window.__bim!.model().display.styles);
    return styles.map((s) => s.items?.[k as never] as unknown).filter(Boolean);
  }, key);

async function open(page: Page) {
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.goto('./?ukazka=teren-vykresy');
  await page.waitForFunction(() => !!window.__bim);
}
async function openSection(page: Page, name: string) {
  const tab = page.getByTestId('ct-project');
  if (!(await tab.isVisible())) await page.getByTestId('rail-content').click();
  await tab.click();
  await page.getByTestId(`open-section-${name}`).click();
  await expect(page.getByTestId('infobox-title')).toHaveText(name);
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
}
/** Klik do okna řezu v mm výkresu. */
async function clickSection(page: Page, u: number, z: number) {
  const c = page.getByTestId('section-canvas');
  const v = JSON.parse((await c.getAttribute('data-view'))!) as { s: number; ox: number; oy: number };
  const b = (await c.boundingBox())!;
  await page.mouse.click(b.x + v.ox + u * v.s, b.y + v.oy - z * v.s);
}

test('navrh-teren T1b 1–2: klik na vrstevnici vybere terén, rozteč a silná se mění ve stylu', async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => window.__bim!.setView(0.04, 50, 500));
  const p = await page.evaluate(() => {
    const t = window.__bim!.model().site!.terrain!.id;
    const d = window.__bim!.query('terrain.profile', { start: { x: 12_000, y: 3500 }, end: { x: 18_000, y: 3500 }, step: 10 }) as { points: [number, number][] }; // prettier-ignore
    // ±0,000 = 250,200: vrstevnice 251,5 je 1300 mm nad nulou.
    const at = d.points.find(([, z]) => z >= 1300)!;
    return { t, x: 12_000 + at[0], y: 3500 };
  });
  const s = await page.evaluate((q) => window.__bim!.toPage(q.x, q.y), p);
  await page.mouse.click(s.x, s.y);
  await expect(page.getByTestId('infobox-title')).toHaveText('Terén');
  await expect(page.getByText(/terén pod myší 251,[45]\d m · výběr 1/)).toBeVisible();
  await expect(page.getByTestId('ib-group-ter-vrstevnice-sum')).toHaveText('po 0,5 m, každá pátá silně');
  await page.getByTestId('terrain-step-1 m').click();
  await expect(page.getByTestId('ib-group-ter-vrstevnice-sum')).toHaveText('po 1 m, každá pátá silně');
  expect(await style(page, 'terrain.contour')).toMatchObject([{ options: { step: '1' } }]);
  await page.getByTestId('terrain-every').selectOption('2');
  await page.getByTestId('terrain-labels').uncheck();
  expect(await style(page, 'terrain.contourMajor')).toMatchObject([{ options: { every: '2', labels: false } }]); // prettier-ignore
  // Vypnutí v půdorysu zhasne tenké i silné vrstevnice jedním krokem.
  const plan = page.getByTestId('terrain-plan-contours');
  await plan.uncheck();
  await expect(page.getByTestId('ib-group-ter-vrstevnice-sum')).toHaveText('nekreslí se');
  await plan.blur();
  await page.keyboard.press('Control+z');
  await expect(plan).toBeChecked();
  await expect(page.getByTestId('ib-group-ter-vrstevnice-sum')).toHaveText('po 1 m, každá druhá silně');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('infobox-title')).toHaveText('Půdorys 1.NP');
});

test('navrh-teren T1b 3–5: terén v řezu a pohledu, výběr čáry, šrafa a kóty u domu i kamkoli', async ({
  page,
}) => {
  await open(page);
  await openSection(page, 'Řez A');
  await expect(page.getByTestId('ib-group-ter-rez-head')).toContainText('Terén v řezu');
  await page.getByTestId('terrain-soil-depth').fill('8');
  await page.getByTestId('terrain-soil-depth').press('Enter');
  expect(await style(page, 'terrain.soil')).toMatchObject([{ options: { depth: 8 } }]);
  await page.getByTestId('terrain-through').uncheck();
  expect(await style(page, 'terrain.throughHouse')).toMatchObject([{ visible: false }]);

  // Kamkoli: nástroj Výšková kóta, klik na čáru terénu vedle domu.
  const [u, z] = await page.evaluate(() => {
    const m = window.__bim!.model();
    const id = Object.values(m.sections).find((x) => x.name === 'Řez A')!.id;
    const r = window.__bim!.query('terrain.profile', { sectionId: id, step: 1000 }) as { points: [number, number][] }; // prettier-ignore
    return r.points[24]!;
  });
  await page.getByTestId('terrain-dim-any').click();
  await clickSection(page, u, z);
  await expect.poll(async () => (await roles(page, 'Řez A')).filter((d) => d.ref.kind === 'ground').length).toBe(1); // prettier-ignore
  expect((await roles(page, 'Řez A')).find((d) => d.ref.kind === 'ground')!.text).toMatch(/^RT=\+/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  // Klik na čáru terénu vybere terén.
  const line = await page.evaluate((x) => {
    const m = window.__bim!.model();
    const id = Object.values(m.sections).find((q) => q.name === 'Řez A')!.id;
    const r = window.__bim!.query('terrain.profile', { sectionId: id, step: 500 }) as { points: [number, number][] }; // prettier-ignore
    return r.points.find(([k]) => k >= x)!;
  }, u - 2000);
  await clickSection(page, line[0], line[1]);
  await expect(page.getByTestId('infobox-title')).toHaveText('Terén');

  await page.keyboard.press('Escape');
  await openSection(page, 'Západní');
  await expect(page.getByTestId('ib-group-ter-rez-head')).toContainText('Terén v pohledu');
  await page.getByTestId('terrain-below').selectOption('off');
  expect(await style(page, 'terrain.below')).toMatchObject([{ visible: false }]);
  await page.getByTestId('terrain-dims').click();
  await expect.poll(async () => (await roles(page, 'Západní')).map((d) => d.text).sort()).toHaveLength(3); // prettier-ignore
});

test('navrh-teren T1b 6: kóta RT u nároží – z terénu, ručně a kontrola modelu', async ({ page }) => {
  await open(page);
  const texts = () =>
    page.evaluate(() => (window.__bim!.query('planLevelDim.list', {}) as { id: string; rtSource: string; rt: number }[])); // prettier-ignore
  const [first] = await texts();
  expect(first!.rtSource).toBe('terrain');
  const at = await page.evaluate((id) => {
    const d = window.__bim!.model().planLevelDims[id]!;
    return window.__bim!.toPage(d.textAt.x - 100, d.textAt.y);
  }, first!.id);
  await page.mouse.click(at.x, at.y);
  const source = page.getByTestId('level-rt-source');
  await expect(source).toHaveValue('terrain');
  await expect(page.getByTestId('level-rt')).toHaveCount(0);
  await source.selectOption('manual');
  await expect(page.getByTestId('level-rt')).toHaveValue(String(first!.rt));
  await page.getByTestId('level-rt').fill('-300');
  await page.getByTestId('level-rt').press('Enter');
  await expect(page.getByTestId('level-value')).toContainText('RT=-0,300');
  const issues = () =>
    page.evaluate(() => (window.__bim!.query('model.check', {}) as { kind: string }[]).filter((i) => i.kind === 'terrainRt').length); // prettier-ignore
  expect(await issues()).toBe(2);
  await source.selectOption('terrain');
  await expect.poll(issues).toBe(1);
});
