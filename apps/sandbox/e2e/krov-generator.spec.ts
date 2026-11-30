// Prohlížečové testy generátoru krovu S4b (zadání koordinátora 2026-11-28, koncepce rozhraní část 1 bod 3):
// vybrat střechu → info box „Vytvořit krov…“ → okno průvodce (záložky, schéma) → OK = krokve ve 3D; změna
// sklonu přepočítá krov, posunutá krokev zůstane zamčená, „Vrátit vše generátoru“; dvojklik a Ctrl+Z.
import { expect, test, type Page } from '@playwright/test';

interface BeamRow {
  id: string;
  role: string;
  locked: boolean;
  end: { z: number };
}
interface Pt {
  x: number;
  y: number;
}
interface RoofRow {
  id: string;
  edges: { kind: string }[];
}

const beams = (page: Page) => page.evaluate(() => window.__bim!.query('beam.list', {})) as Promise<BeamRow[]>;
const roofs = (page: Page) => page.evaluate(() => window.__bim!.query('roof.list', {})) as Promise<RoofRow[]>;

/** Klik ve 3D na střechu (sedlovou, se štíty); vrací její id. */
async function pickGableRoof(page: Page): Promise<string> {
  const id = (await roofs(page)).find((r) => r.edges.some((e) => e.kind === 'gable'))!.id;
  const at = await page.evaluate((x) => window.__bim3d!.hitOf(x), id);
  await page.mouse.click(at!.x, at!.y);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().roofs)).toEqual([id]);
  return id;
}

async function openScene(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=strechy&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
}

test('S4b: střecha → Vytvořit krov… → průvodce se záložkami a schématem → OK = krov ve 3D (jedno Undo)', async ({
  page,
}) => {
  await openScene(page);
  await pickGableRoof(page);
  await page.getByTestId('roof-frame-create').click();
  const dlg = page.getByTestId('frame-dialog');
  await expect(dlg).toBeVisible();
  await expect(dlg.getByTestId('frame-schematic')).toHaveAttribute('data-part', 'rafters');
  // K3 bod 5: obrázek prvku v kontextu (stejný jako v panelu nástroje Trám).
  await expect(dlg.getByTestId('frame-picture')).toBeVisible();
  await expect(dlg.getByTestId('frame-rafterTypeId')).not.toHaveValue('');
  await dlg.getByTestId('frame-spacing').fill('1000');
  await dlg.getByTestId('frame-spacing').press('Enter');
  await dlg.getByTestId('frame-tab-collars').click();
  await expect(dlg.getByTestId('frame-schematic')).toHaveAttribute('data-part', 'collars');
  await expect(dlg.getByTestId('frame-schematic-dim')).toBeVisible();
  await dlg.getByTestId('frame-collarKind').selectOption('tie');
  await expect(dlg.getByTestId('frame-counts')).toContainText('krokví');
  await dlg.getByTestId('frame-ok').click();
  await expect(dlg).toBeHidden();
  const all = await beams(page);
  expect(all.filter((b) => b.role === 'rafter').length).toBeGreaterThan(10);
  expect(all.filter((b) => b.role === 'collar').length).toBeGreaterThan(5);
  const shown = await page.evaluate(() => window.__bim3d!.elements());
  await expect.poll(async () => all.every((b) => shown.includes(b.id))).toBe(true);
  await expect(page.getByTestId('roof-frame-count')).toContainText(`${all.length} / 0`);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await beams(page)).length).toBe(0);
});

test('S4b: změna sklonu přepočítá krokve, posunutá krokev zůstane zamčená, Vrátit vše generátoru', async ({
  page,
}) => {
  await openScene(page);
  const roofId = await pickGableRoof(page);
  await page.evaluate((id) => window.__bim!.run('roofFrame.create', { roofId: id, collars: false }), roofId);
  const before = await beams(page);
  const rafter = before.find((b) => b.role === 'rafter')!;
  await page.evaluate(
    (id) => window.__bim!.run('beam.move', { beamIds: [id], vector: { x: 0, y: 0, z: 40 } }),
    rafter.id,
  );
  await expect(page.getByTestId('roof-frame-count')).toContainText('/ 1');
  await page.getByTestId('roof-slope').fill('30');
  await page.getByTestId('roof-slope').press('Enter');
  const top = async () =>
    Math.max(...(await beams(page)).filter((b) => b.role === 'rafter' && !b.locked).map((b) => b.end.z));
  await expect.poll(top).toBeLessThan(Math.max(...before.map((b) => b.end.z)));
  const locked = (await beams(page)).find((b) => b.id === rafter.id)!;
  expect([locked.locked, locked.end.z]).toEqual([true, rafter.end.z + 40]);
  await page.getByTestId('roof-frame-restore').click();
  await expect.poll(async () => (await beams(page)).find((b) => b.id === rafter.id)?.locked).toBe(false);
  await expect(page.getByTestId('roof-frame-count')).toContainText('/ 0');
});

test('S4b: dvojklik na střechu s krovem v půdorysu otevře Nastavení krovu, Zrušit nic nezmění', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=strechy');
  await page.waitForFunction(() => !!window.__bim);
  const roofId = (await roofs(page)).find((r) => r.edges.some((e) => e.kind === 'gable'))!.id;
  await page.evaluate((id) => window.__bim!.run('roofFrame.create', { roofId: id }), roofId);
  const n = (await beams(page)).length;
  await page.evaluate(() => window.__bim!.setView(0.03, 100, 500));
  const ridge = (
    await page.evaluate(
      (id) =>
        (window.__bim!.query('roof.planes', { roofId: id }) as { lines: { kind: string; a: Pt; b: Pt }[] })
          .lines,
      roofId,
    )
  ).find((l) => l.kind === 'ridge')!;
  const p = await page.evaluate(([x, y]) => window.__bim!.toPage(x, y), [
    ridge.a.x + (ridge.b.x - ridge.a.x) * 0.3,
    ridge.a.y + (ridge.b.y - ridge.a.y) * 0.3,
  ] as const);
  await page.mouse.move(p.x, p.y, { steps: 2 });
  await page.mouse.dblclick(p.x, p.y);
  const dlg = page.getByTestId('frame-dialog');
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText('Nastavení krovu');
  await dlg.getByTestId('frame-tab-trimmers').click();
  // Výměny u otvorů ve střeše fungují od vikýře (prvky stavby 15, 2026-11-30) – pole je zapnuté.
  await expect(dlg.getByTestId('frame-trimmers')).toBeEnabled();
  await dlg.getByTestId('frame-cancel').click();
  await expect(dlg).toBeHidden();
  expect((await beams(page)).length).toBe(n);
});
