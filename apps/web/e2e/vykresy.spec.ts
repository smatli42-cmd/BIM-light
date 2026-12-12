// Prohlížečový test: výkresy V2 (návrh výkresových listů 3.3–3.6) za ?flags=vykresy – Obsah › Výkresy,
// okno výkresu (tah kresby s přichycením, Zpět, údaje výkresu) a Organizátor (tažení podlaží → Pohledy →
// Výkresy). Ukázková data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';

const T = 'navrh-vykresove-listy / V2';

interface Model {
  sheets: Record<
    string,
    {
      id: string;
      number?: string;
      data: Record<string, string>;
      drawings: { id: string; at: { x: number; y: number } }[];
    }
  >;
  views: Record<string, { saved: boolean; name: string }>;
}
const model = (page: Page) => page.evaluate(() => window.__bim!.model()) as unknown as Promise<Model>;

async function openSheets(page: Page, query: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./${query}`);
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-sheets').click();
  await expect(page.getByTestId('content-sheets')).toBeVisible();
}

test(`${T}: bez přepínače je záložka Výkresy zašedlá`, async ({ page }) => {
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  await expect(page.getByTestId('ct-sheets')).toBeDisabled();
});

test(`${T}: výkres z ukázky – otevřít, posunout kresbu tahem, Zpět, vypracoval z projektu`, async ({
  page,
}) => {
  await openSheets(page, '?flags=vykresy&ukazka=vykresy');
  await page.getByTestId('sheet-row-D.1.1.01').dblclick();
  await expect(page.getByTestId('sheet-label')).toContainText('D.1.1.01');
  await expect(page.getByTestId('sheet-data-drawnBy')).toHaveAttribute('placeholder', 'J. Vzorný');

  const before = Object.values((await model(page)).sheets).find((s) => s.drawings.length === 2)!;
  const first = before.drawings[0]!;
  // Střed první kresby na obrazovce z výřezu plátna (data-view: s, ox, oy; osa y papíru nahoru).
  const canvas = page.getByTestId('sheet-canvas');
  const box = (await canvas.boundingBox())!;
  const view = JSON.parse((await canvas.getAttribute('data-view'))!) as { s: number; ox: number; oy: number };
  const x = box.x + view.ox + first.at.x * view.s;
  const y = box.y + view.oy - first.at.y * view.s;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 5, { steps: 5 });
  await page.mouse.move(x + 80, y + 10, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByTestId('sheet-props-drawing')).toBeVisible();
  const moved = (await model(page)).sheets[before.id]!.drawings[0]!;
  expect(moved.at.x).toBeGreaterThan(first.at.x + 10);

  await page.keyboard.press('Control+z');
  await expect
    .poll(async () => (await model(page)).sheets[before.id]!.drawings[0]!.at.x)
    .toBeCloseTo(first.at.x, 6);

  // Číslo, které už má jiný výkres (AT.01): hláška, číslo zůstane automatické.
  await page.getByTestId('sheet-number').fill('AT.01');
  await page.getByTestId('sheet-number').press('Tab');
  await expect(page.getByTestId('toast').last()).toContainText('AT.01');
  await expect(page.getByTestId('sheet-number')).toHaveValue('');
  expect((await model(page)).sheets[before.id]!.number).toBeUndefined();

  await page.getByTestId('sheet-data-drawnBy').fill('K. Jiný');
  await page.getByTestId('sheet-data-drawnBy').press('Tab');
  await expect.poll(async () => (await model(page)).sheets[before.id]!.data['drawnBy']).toBe('K. Jiný');
});

test(`${T}: Organizátor – podlaží do Pohledů uloží pohled, pohled do prázdna vytvoří výkres`, async ({
  page,
}) => {
  await openSheets(page, '?flags=vykresy');
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  await expect(org).toBeVisible();
  await page.getByTestId('org-storey-1.NP').dragTo(page.getByTestId('org-views'));
  const view = page.getByTestId('org-views').locator('button').first();
  await expect(view).toBeVisible();
  const saved = Object.values((await model(page)).views).filter((v) => v.saved);
  expect(saved).toHaveLength(1);

  await page.getByTestId('org-new-folder').selectOption('architektura');
  await view.dragTo(org.getByTestId('sheet-folder-D.1.1  Architektonicko-stavební řešení'));
  await expect(org.getByTestId('sheet-row-D.1.1.01')).toBeVisible();
  const sheets = Object.values((await model(page)).sheets);
  expect(sheets).toHaveLength(1);
  expect(sheets[0]!.drawings).toHaveLength(1);

  await org.getByTestId('sheet-row-D.1.1.01').dblclick();
  await expect(page.getByTestId('organizer')).toHaveCount(0);
  await expect(page.getByTestId('sheet-canvas')).toBeVisible();
});

test(`${T}: spárořez z Projektu do Pohledů a na výkres; přejmenování F2 a dvojklikem (připomínky 3, 4)`, async ({
  page,
}) => {
  await openSheets(page, '?flags=vykresy&ukazka=vykresy');
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  const room = org.getByTestId('org-room-1.01 Šatna – rozvinutý pohled');
  await room.dragTo(org.getByTestId('org-views'));
  const view = org.getByTestId('org-view-1.01 Šatna – rozvinutý pohled');
  await expect(view).toBeVisible();
  await view.dragTo(org.getByTestId('sheet-folder-D.1.1  Architektonicko-stavební řešení'));
  await expect(org.getByTestId('sheet-row-D.1.1.02')).toBeVisible();

  // Pohled: F2 přejmenuje (roomElevation.update), Zpět vrátí.
  await view.click();
  await view.press('F2');
  await org.getByTestId('org-rename').fill('Šatna – obklad');
  await org.getByTestId('org-rename').press('Enter');
  await expect(org.getByTestId('org-view-Šatna – obklad')).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect(org.getByTestId('org-view-1.01 Šatna – rozvinutý pohled')).toBeVisible();

  // Výkres F2, složka dvojklikem.
  await org.getByTestId('sheet-row-D.1.1.01').press('F2');
  await org.getByTestId('sheet-rename').fill('Půdorys přízemí');
  await org.getByTestId('sheet-rename').press('Enter');
  await expect(org.getByTestId('sheet-row-D.1.1.01')).toContainText('Půdorys přízemí');
  await org.getByTestId('sheet-folder-AT  Atypy').dblclick();
  await org.getByTestId('folder-rename').fill('Atypy truhlářské');
  await org.getByTestId('folder-rename').press('Enter');
  await expect(org.getByTestId('sheet-folder-AT  Atypy truhlářské')).toBeVisible();
});

test(`${T}: Obsah › Pohledy – F2 přejmenuje uložený pohled (připomínka 4)`, async ({ page }) => {
  await openSheets(page, '?flags=vykresy&ukazka=vykresy');
  await page.getByRole('tab', { name: 'Pohledy' }).click();
  const row = page.locator('[data-testid="saved-view"][data-name="Půdorys 1.NP"]');
  await row.press('F2');
  await page.getByTestId('rename-view').fill('Přízemí');
  await page.getByTestId('rename-view').press('Enter');
  await expect(page.locator('[data-testid="saved-view"][data-name="Přízemí"]')).toBeVisible();
});

interface Placed {
  id: string;
  source: { kind: string; name: string };
  rect: { x: number; y: number; w: number; h: number };
  crop: unknown;
  showTitle: boolean;
  scale: number | null;
  titleText: string | null;
  titleRect: { x: number; y: number; w: number; h: number } | null;
  titlePos: { x: number; y: number; align: string } | null;
}
const drawingsOf = (page: Page, sheetId: string) =>
  page.evaluate(
    (id) => (window.__bim!.query('sheet.drawings', { sheetId: id }) as { drawings: unknown[] }).drawings,
    sheetId,
  ) as Promise<Placed[]>;

/** Id výkresu podle čísla (dotaz sheet.list). */
const sheetIdOf = (page: Page, number: string) =>
  page.evaluate((n) => {
    const list = window.__bim!.query('sheet.list', {}) as {
      folders: { sheets: { id: string; number: string }[] }[];
    };
    return list.folders.flatMap((f) => f.sheets).find((x) => x.number === n)?.id ?? '';
  }, number);

/** Bod papíru (mm) → obrazovka podle výřezu plátna výkresu (data-view). */
async function toScreen(page: Page, x: number, y: number) {
  const canvas = page.getByTestId('sheet-canvas');
  const box = (await canvas.boundingBox())!;
  const v = JSON.parse((await canvas.getAttribute('data-view'))!) as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + x * v.s, y: box.y + v.oy - y * v.s };
}

test(`${T}: výkres pro truhláře – úchop rámečku ořízne každou kresbu (půdorys, řez, obklad, atyp skříně)`, async ({
  page,
}) => {
  await openSheets(page, '?flags=vykresy&ukazka=vykresy');
  const kinds = new Set<string>();
  for (const number of ['D.1.1.01', 'AT.01', 'AT.02']) {
    await page.getByTestId(`sheet-row-${number}`).dblclick();
    await expect(page.getByTestId('sheet-label')).toContainText(number);
    const sheetId = await sheetIdOf(page, number);
    for (const d of await drawingsOf(page, sheetId)) {
      const r = d.rect;
      const mid = await toScreen(page, r.x + r.w / 2, r.y + r.h / 2);
      await page.mouse.click(mid.x, mid.y);
      const edge = await toScreen(page, r.x + r.w, r.y + r.h / 2);
      await page.mouse.move(edge.x, edge.y);
      await page.mouse.down();
      await page.mouse.move(edge.x - 20, edge.y, { steps: 3 });
      await page.mouse.move(edge.x - 0.3 * 2 * (edge.x - mid.x), edge.y, { steps: 3 });
      await page.mouse.up();
      const after = (await drawingsOf(page, sheetId)).find((x) => x.id === d.id)!;
      expect(after.crop, `${number} ${d.source.name}`).not.toBeNull();
      expect(after.rect.w).toBeLessThan(r.w * 0.85);
      expect(after.rect.x).toBeCloseTo(r.x, 3);
      kinds.add(d.source.kind);
    }
  }
  expect([...kinds].sort()).toEqual(['roomElevation', 'section', 'view']);
  // Zrušit ořez v panelu kresby, titulek skrýt zaškrtávátkem.
  await page.getByTestId('sheet-drawing-uncrop').click();
  await expect(page.getByTestId('sheet-drawing-uncrop')).toHaveCount(0);
});

test(`${T}: titulek kresby – dvojklik přepíše celý řádek s poli, tah ho přesune nad kresbu, Zpět a Vrátit polohu`, async ({
  page,
}) => {
  await openSheets(page, '?flags=vykresy&ukazka=vykresy');
  await page.getByTestId('sheet-row-D.1.1.01').dblclick();
  const sheetId = await sheetIdOf(page, 'D.1.1.01');
  const first = async () => (await drawingsOf(page, sheetId))[0]!;
  const d = await first();
  const t = d.titleRect!;
  // Dvojklik na titulek: pole s celým řádkem i s poli čísla a měřítka; přepis celého řádku.
  const at = await toScreen(page, t.x + t.w / 2, t.y + t.h / 2);
  await page.mouse.dblclick(at.x, at.y);
  const edit = page.getByTestId('sheet-title-edit');
  await expect(edit).toHaveValue('{Číslo kresby}  {Název pohledu}  {Měřítko}');
  await edit.fill('{Měřítko} Půdorys – přepis');
  await edit.press('Enter');
  await expect.poll(async () => (await first()).titleText).toBe(`1:${d.scale} Půdorys – přepis`);
  await expect(page.getByTestId('sheet-drawing-title')).toHaveValue('{Měřítko} Půdorys – přepis');
  // Tah titulku nad kresbu ke středu: přichytí se na střed nad kresbou.
  const t2 = (await first()).titleRect!;
  const from = await toScreen(page, t2.x + 2, t2.y + t2.h / 2);
  const to = await toScreen(page, d.rect.x + d.rect.w / 2 - t2.w / 2 + 2, d.rect.y + d.rect.h + 4 + t2.h / 2);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, from.y - 10, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await first()).titlePos?.align).toBe('center');
  const moved = await first();
  expect(moved.titleRect!.y).toBeGreaterThan(d.rect.y + d.rect.h);
  expect(moved.titleRect!.x + moved.titleRect!.w / 2).toBeCloseTo(d.rect.x + d.rect.w / 2, 3);
  // Zpět vrátí titulek pod kresbu, Znovu ho vrátí nahoru; Vrátit polohu titulku v panelu.
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await first()).titlePos).toBeNull();
  await page.keyboard.press('Control+y');
  await expect.poll(async () => (await first()).titlePos?.align).toBe('center');
  await page.getByTestId('sheet-title-reset-pos').click();
  await expect.poll(async () => (await first()).titlePos).toBeNull();
  await page.getByTestId('sheet-title-reset-text').click();
  await expect.poll(async () => (await first()).titleText).toContain(`1:${d.scale}`);
  expect((await first()).titleText).toMatch(/^1 {2}/);
});
