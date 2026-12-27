// Skupiny podle schváleného rozboru (docs/skupiny-rozbor.md, 2026-11-29) – skutečné klikání v ?ukazka=skupiny.
import { expect, test, type Page } from './base.ts';
import { clickAt, moveTo } from './helpers.ts';

interface G {
  id: string;
  typeId: string;
  placement: { rotationDeg: number; mirrored: boolean };
  memberIds: readonly string[];
  storeyId: string;
  excluded?: readonly string[];
}
const groups = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    return Object.values(m.groups).map((g) => ({ ...g, name: m.groupTypes[g.typeId]?.name ?? '' }));
  }) as Promise<(G & { name: string })[]>;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=skupiny');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.05, 60, 650));
});

test.describe('skupiny-rozbor 13: otočit / zrcadlit skupinu z desky a trámů', () => {
  test('R s kopií: pergola P1 se otočí o 90° jako nová propojená instance', async ({ page }) => {
    await clickAt(page, 15800, 7300);
    await expect(page.getByTestId('group-name')).toHaveValue('Pergola P1');
    await page.keyboard.press('r');
    await page.getByTestId('opt-group-linked').click();
    await page.getByTestId('opt-copy').check();
    await clickAt(page, 13000, 7000, 'Alt');
    await page.keyboard.type('90');
    await page.keyboard.press('Enter');
    const p = (await groups(page)).filter((g) => g.name === 'Pergola P1');
    expect(p.map((g) => g.placement.rotationDeg).sort((a, b) => a - b)).toEqual([0, 30, 90]);
  });

  test('F se Shiftem: pergola P1 se zrcadlí na místě, prvky si nechají id', async ({ page }) => {
    const before = (await groups(page)).find((g) => g.name === 'Pergola P1' && !g.placement.rotationDeg)!;
    await clickAt(page, 15800, 7300);
    await page.keyboard.press('f');
    await clickAt(page, 12000, 0, 'Alt');
    await clickAt(page, 12000, 3000, 'Shift');
    const after = (await groups(page)).find((g) => g.id === before.id)!;
    expect(after.placement.mirrored).toBe(true);
    expect(after.memberIds).toEqual(before.memberIds);
  });
});

test.describe('skupiny-rozbor chyby 4, 5', () => {
  test('chyba 4: Ctrl+C / Ctrl+V pergoly (deska + trámy) vloží novou propojenou instanci', async ({
    page,
  }) => {
    const n = (await groups(page)).filter((g) => g.name === 'Pergola P1').length;
    await clickAt(page, 15800, 7300);
    await page.keyboard.press('Control+c');
    await expect(page.getByTestId('toast').or(page.locator('.toast')).first()).toContainText('Zkopírováno');
    await page.keyboard.press('Control+v');
    await clickAt(page, 15800, 13000);
    expect((await groups(page)).filter((g) => g.name === 'Pergola P1')).toHaveLength(n + 1);
  });

  test('chyba 5: Smazat z nabídky pravého tlačítka na stěně smaže celou skupinu (i trámy)', async ({
    page,
  }) => {
    const ids = await page.evaluate(() => {
      const h = window.__bim!;
      const [w] = h.run('wall.create', {
        storeyId: h.storeyId(),
        typeId: h.typeId('Zdivo 300'),
        path: { kind: 'line', start: { x: 0, y: 11000 }, end: { x: 4000, y: 11000 } },
      });
      const [b] = h.run('beam.create', {
        storeyId: h.storeyId(),
        role: 'beam',
        start: { x: 0, y: 12000, z: 2500 },
        end: { x: 4000, y: 12000, z: 2500 },
      });
      h.run('group.create', { memberIds: [w, b], name: 'Smaž' });
      return [w, b] as string[];
    });
    await clickAt(page, 2000, 11150);
    await expect(page.getByTestId('group-name')).toHaveValue('Smaž');
    const p = await page.evaluate(() => window.__bim!.toPage(2000, 11150));
    await page.mouse.click(p.x, p.y, { button: 'right' });
    await page.getByText('Smazat (Del)').click();
    const left = await page.evaluate((ids) => ids.filter((id) => !!window.__bim!.model().elements[id]), ids);
    expect(left).toEqual([]);
  });
});

const sel = (page: Page) => page.evaluate(() => window.__bim!.selection());
const vazby = async (page: Page) => (await groups(page)).filter((g) => g.name === 'Plná vazba V1');

/** Tab nad bodem, dokud stavový řádek neukáže hledaný text, pak klik (pravidla-interakce: Výběr – Tab). */
async function tabPick(page: Page, x: number, y: number, text: RegExp) {
  await moveTo(page, x, y);
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    if (text.test((await page.getByTestId('hint').textContent()) ?? '')) break;
  }
  await page.mouse.down();
  await page.mouse.up();
}

test.describe('skupiny-rozbor 8–12', () => {
  test('rozbor 8: Tab na pásek a Del ho vyloučí z instance, Obnovit vyloučené ho vrátí', async ({ page }) => {
    const first = (await vazby(page))[0]!;
    await tabPick(page, 2000, 2000, /Trám – pásek/);
    expect((await sel(page)).beams).toHaveLength(1);
    await page.keyboard.press('Delete');
    expect((await groups(page)).find((g) => g.id === first.id)?.excluded).toHaveLength(1);
    await clickAt(page, 2400, 3000);
    await page.getByTestId('group-restore').click();
    expect((await groups(page)).find((g) => g.id === first.id)?.excluded).toBeUndefined();
  });

  test('rozbor 9, 10: dvojklik = Upravit skupinu, prvek nakreslený v režimu úprav patří skupině', async ({
    page,
  }) => {
    await clickAt(page, 2400, 3000);
    const p = await page.evaluate(() => window.__bim!.toPage(2400, 3000));
    await page.mouse.dblclick(p.x, p.y);
    await expect(page.getByTestId('group-edit-card')).toBeVisible();
    const [beam] = await page.evaluate(() =>
      window.__bim!.run('beam.create', {
        storeyId: window.__bim!.storeyId(),
        role: 'beam',
        start: { x: 2000, y: 3500, z: 1500 },
        end: { x: 3000, y: 3500, z: 1500 },
      }),
    );
    await page.getByTestId('group-edit-done').click();
    const first = (await vazby(page))[0]!;
    expect(first.memberIds).toContain(beam);
    expect((await vazby(page)).every((g) => g.memberIds.length === first.memberIds.length)).toBe(true);
  });

  test('rozbor 11: změna jednoho prvku vybraného Tabem ohlásí přenos do všech instancí', async ({ page }) => {
    await tabPick(page, 2000, 2000, /Trám – pásek/);
    const [id] = (await sel(page)).beams;
    await page.evaluate(
      (beamId) => window.__bim!.run('beam.update', { beamIds: [beamId], status: 'new' }),
      id,
    );
    await expect(page.getByTestId('toast').last()).toContainText('Změněno ve všech 3 instancích');
  });

  test('rozbor 12: počátek X v info boxu posune počátek všech instancí, prvky stojí', async ({ page }) => {
    const before = await page.evaluate(() => JSON.stringify(window.__bim!.model().elements));
    await clickAt(page, 2400, 3000);
    await page.getByTestId('group-origin-x').fill('0');
    await page.getByTestId('group-origin-x').press('Enter');
    const xs = (await vazby(page)).map((g) => Math.round((g.placement as unknown as { x: number }).x));
    expect(xs.sort((a, b) => a - b)).toEqual([0, 3000, 6000]);
    expect(await page.evaluate(() => JSON.stringify(window.__bim!.model().elements))).toBe(before);
  });
});

test.describe('skupiny-rozbor 14–18', () => {
  test('rozbor 14, 15: Vybrat všechny instance, Obsah › Skupiny, záměna typu', async ({ page }) => {
    await clickAt(page, 2400, 3000);
    await page.getByTestId('group-select-all').click();
    const n = (await vazby(page)).reduce((a, g) => a + g.memberIds.length, 0);
    expect((await sel(page)).beams).toHaveLength(n);
    await page.keyboard.press('Escape');
    await page.getByTestId('ct-project').click();
    await expect(page.getByTestId('cl-group-groups')).toContainText('Plná vazba V1');
    await page.getByTestId('group-type-Pergola P1').click();
    expect((await sel(page)).beams).toHaveLength(4);
    await page.keyboard.press('Escape');
    await clickAt(page, 15800, 7300);
    const types = await page.evaluate(() => window.__bim!.model().groupTypes);
    const kout = Object.values(types).find((t) => t.name === 'Kout K1')!;
    await page.getByTestId('group-type').selectOption(kout.id);
    expect((await groups(page)).filter((g) => g.name === 'Kout K1').length).toBeGreaterThan(3);
  });

  test('rozbor 16: Kopie na podlaží 2.NP z info boxu', async ({ page }) => {
    await clickAt(page, 15800, 7300);
    await page.getByTestId('group-storey-target').selectOption({ label: '2.NP' });
    await page.getByTestId('group-copy-storey').click();
    const m = await page.evaluate(() => window.__bim!.model());
    const s2 = Object.values(m.storeys).find((x) => x.name === '2.NP')!.id;
    expect((await groups(page)).filter((g) => g.name === 'Pergola P1' && g.storeyId === s2)).toHaveLength(1);
  });

  test('rozbor 18: Alt+G pozastaví skupiny – klik vybere jeden trám, znovu Alt+G celou vazbu', async ({
    page,
  }) => {
    await page.keyboard.press('Alt+g');
    await expect(page.getByTestId('groups-suspend')).toHaveAttribute('aria-pressed', 'true');
    await clickAt(page, 2400, 3000);
    expect((await sel(page)).beams).toHaveLength(1);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Alt+g');
    await clickAt(page, 2400, 3000);
    expect((await sel(page)).beams.length).toBeGreaterThan(1);
  });
});

test('rozbor 19: Tab ve 3D okně střídá kandidáty pod kurzorem, klik vybere zvýrazněného', async ({
  page,
}) => {
  await page.goto('./?ukazka=skupiny&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  // Trám pergoly nad deskou: pod kurzorem trám i deska (skupina, pak jednotlivé prvky).
  const at = await page.evaluate(() => {
    const m = window.__bim!.model();
    const g = Object.values(m.groups).find((x) => m.groupTypes[x.typeId]?.name === 'Pergola P1')!;
    for (const id of g.memberIds) {
      if (m.elements[id]?.category !== 'beam') continue;
      const p = window.__bim3d!.hitOf(id);
      if (p) return p;
    }
    return null;
  });
  expect(at).not.toBeNull();
  await page.mouse.move(at!.x, at!.y);
  await page.mouse.click(at!.x, at!.y);
  expect((await sel(page)).beams.length).toBeGreaterThan(1);
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('hint')).toContainText('Tab 2/');
  // Pořadí kandidátů závisí na tom, co pod pixelem leží (zkřížené trámy = víc skupin i trámů):
  // Tab dál, dokud není zvýrazněný trám, pak klik vybere právě ten jeden.
  for (let i = 0; i < 6 && !/: Trám/.test((await page.getByTestId('hint').textContent()) ?? ''); i++)
    await page.keyboard.press('Tab');
  await expect(page.getByTestId('hint')).toContainText(': Trám');
  await page.mouse.click(at!.x, at!.y);
  const s = await sel(page);
  expect(s.beams.length + s.slabs.length).toBe(1);
});
