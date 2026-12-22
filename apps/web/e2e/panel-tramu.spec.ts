// Panel vlastností trámů podle makety A (docs/maketa-panel-tramu.md, scéna panel-tramu):
// každý řádek tabulky „co je dnes × kde je v návrhu“ – výběr jednoho i více trámů, pásek, kleština, vazba,
// kopie, zobrazení, zamčený prvek a nový trám. Změny jdou příkazy jádra, jedna volba = jedno Zpět.
import { expect, test, type Page } from './base.ts';
import { beamSection as section } from './krov-helpers.ts';

const M = 'maketa panelu trámů';

interface Row {
  id: string;
  role: string;
  status: string;
  rotation: number;
  vAlign: string;
  hAlign: string;
  typeId: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
  startCut: { kind: string };
  endCut: { kind: string; angle?: number };
  place: { kind: string; z?: number; footHeight?: number; angle?: number; side?: number } | null;
}
const rows = (page: Page) => page.evaluate(() => window.__bim!.query('beam.list', {})) as Promise<Row[]>;
const row = async (page: Page, id: string) => (await rows(page)).find((b) => b.id === id)!;
const lockedId = (page: Page) =>
  page.evaluate(() => {
    const all = Object.values(window.__bim!.model().elements);
    return all.find((e) => e.category === 'beam' && e.generator?.locked)!.id;
  });

async function open(page: Page) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?ukazka=panel-tramu');
  await page.waitForFunction(() => !!window.__bim);
}
const pick = (page: Page, ids: string[]) => page.evaluate((x) => window.__bim!.pickBeams(x), ids);

async function fill(page: Page, id: string, v: string) {
  await page.getByTestId(id).fill(v);
  await page.getByTestId(id).press('Enter');
}
const view = (page: Page) => page.getByTestId('fp-preview').getAttribute('data-view');

test(`${M} / A1, A2: krokev – hlava, najetí přepne pohled a zvýrazní míru, výška, prvek, typ, stav`, async ({
  page,
}) => {
  await open(page);
  const b = (await rows(page)).find((r) => r.role === 'rafter' && r.start.y < 0)!;
  await pick(page, [b.id]);
  await expect(page.getByTestId('infobox-title')).toHaveText('Krokev');
  await expect(page.getByTestId('infobox-sub')).toContainText('100/200 C24 · poz.');
  await expect(page.getByTestId('beam-generator')).toContainText('Z generátoru krovu');
  expect(await view(page)).toBe('axo');
  await section(page, 'geom');
  await page.getByTestId('beam-end-z').hover();
  expect(await view(page)).toBe('side');
  await expect(page.locator('.fp-stage .hot').first()).toBeAttached();
  await expect(page.getByTestId('hint')).toContainText('Výška konce B – ');
  await page.getByTestId('drawing-canvas').hover();
  await expect.poll(() => view(page)).toBe('axo');
  // Rozepsaná hodnota překreslí obrázek hned, model až Enter; Zpět vrátí naráz.
  await page.getByTestId('beam-end-z').fill('3000');
  await expect(page.locator('.fp-stage')).toContainText('3 000');
  expect((await row(page, b.id)).end.z).toBe(b.end.z);
  await page.getByTestId('beam-end-z').press('Enter');
  expect((await row(page, b.id)).end.z).toBe(3000);
  await fill(page, 'beam-start-x', String(b.start.x + 100));
  expect((await row(page, b.id)).start.x).toBe(b.start.x + 100);
  await section(page, 'type');
  await page.getByTestId('beam-status').selectOption('demolished');
  await page.getByTestId('beam-role').click();
  await page.getByTestId('beam-role-menu-strut').click();
  await expect(page.getByTestId('infobox-title')).toHaveText('Vzpěra');
  expect(await row(page, b.id)).toMatchObject({ role: 'strut', status: 'demolished' });
});

test(`${M} / A5, A8: zakončení nabídkou s obrázky, osa klikem na bod průřezu jedním Zpět, natočení`, async ({
  page,
}) => {
  await open(page);
  const b = (await rows(page)).find((r) => r.role === 'beam')!;
  await pick(page, [b.id]);
  await section(page, 'cuts');
  await page.getByTestId('beam-end-cut').click();
  await page.getByTestId('beam-end-cut-angle').click();
  await fill(page, 'beam-end-angle', '30');
  expect((await row(page, b.id)).endCut).toMatchObject({ kind: 'angle', angle: 30 });
  await expect(page.getByTestId('beam-cut-length')).toContainText('mm');
  await page.getByTestId('beam-start-cut').click();
  await page.getByTestId('beam-start-cut-miter').click();
  await expect(page.getByTestId('toast').first()).toContainText('Spojit prvky (E)');
  await section(page, 'axis');
  await page.getByTestId('beam-axis-bottom-left').click();
  await expect(page.getByTestId('beam-axis-value')).toHaveText('spodní líc · levý bok');
  expect(await row(page, b.id)).toMatchObject({ vAlign: 'bottom', hAlign: 'left' });
  await page.getByTestId('undo').click();
  expect(await row(page, b.id)).toMatchObject({ vAlign: b.vAlign, hAlign: b.hAlign });
  await fill(page, 'beam-rotation', '15');
  expect((await row(page, b.id)).rotation).toBe(15);
});

test(`${M} / A3: zamčený pásek – úhel, odmítnutá výška, strana, Vrátit generátoru`, async ({ page }) => {
  await open(page);
  const id = await lockedId(page);
  await pick(page, [id]);
  await expect(page.getByTestId('beam-generator')).toContainText('Upraveno ručně');
  await expect(page.getByTestId('beam-frame-settings')).toBeVisible();
  await section(page, 'brace');
  await page.getByTestId('brace-angle').hover();
  expect(await view(page)).toBe('brace');
  await fill(page, 'brace-angle', '45');
  await expect(page.getByTestId('brace-result')).toContainText('Spoj s vaznicí');
  await fill(page, 'brace-foot', '9000');
  await expect(page.getByTestId('brace-warning')).toContainText('Nezměněno');
  expect((await row(page, id)).place).toMatchObject({ angle: 45, footHeight: 1500 });
  await page.getByTestId('beam-restore').click();
  await expect(page.getByTestId('beam-generator')).toContainText('Z generátoru krovu');
});

test(`${M} / část 1: kleština, plná vazba, kopie v rozteči, dočasné skrytí, trám mimo podlaží`, async ({
  page,
}) => {
  await open(page);
  const all = await rows(page);
  const pair = all.filter((r) => r.place?.kind === 'collar').map((r) => r.id);
  await pick(page, pair);
  await section(page, 'collar');
  await fill(page, 'collar-z', '3100');
  expect((await row(page, pair[0]!)).place?.z).toBe(3100);
  const post = all.find((r) => r.role === 'post')!;
  await pick(page, [post.id]);
  await section(page, 'truss');
  await page.getByTestId('truss-along').hover();
  expect(await view(page)).toBe('truss');
  await fill(page, 'truss-dz', '50');
  expect((await row(page, post.id)).start.z).toBe(post.start.z + 50);
  await section(page, 'array');
  await fill(page, 'beam-array-count', '2');
  await fill(page, 'beam-array-spacing', '800');
  await page.getByTestId('beam-array-run').click();
  await expect.poll(async () => (await rows(page)).length).toBe(all.length + 2);
  const off = all.find((r) => r.role === 'beam' && r.start.z > 5000)!;
  await pick(page, [off.id]);
  await expect(page.getByTestId('beam-storey-warn')).toContainText('Leží 5,2 m nad podlažím');
  await section(page, 'view');
  await expect(page.getByTestId('group-do')).toBeVisible();
  await page.getByTestId('temp-isolate').click();
  await expect(page.getByTestId('temp-show-all').first()).toBeVisible();
});

test(`${M} / A6: víc trámů – počty zúží výběr, společná změna, smazat`, async ({ page }) => {
  await open(page);
  const all = await rows(page);
  const of = (r: string, n: number) => all.filter((b) => b.role === r).slice(0, n);
  await pick(
    page,
    [...of('rafter', 5), ...of('purlin', 2)].map((b) => b.id),
  );
  await expect(page.getByTestId('infobox-title')).toHaveText('7 trámů');
  await expect(page.getByTestId('infobox-sub')).toHaveText('5× krokev · 2× vaznice');
  await expect(page.getByTestId('fp-sec-geom')).toHaveCount(0);
  await page.getByTestId('beam-counts-purlin').click();
  await expect(page.getByTestId('infobox-title')).toHaveText('2 trámy');
  await section(page, 'type');
  await page.getByTestId('beam-status').selectOption('demolished');
  for (const b of of('purlin', 2)) expect((await row(page, b.id)).status).toBe('demolished');
  await page.getByTestId('beam-delete').click();
  await expect.poll(async () => (await rows(page)).length).toBeLessThan(all.length);
});

test(`${M} / A4, A7: nový trám – dlaždice prvků, metody podle okna, parametry pásku, nakreslení`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-beam').click();
  await expect(page.getByTestId('infobox-title')).toHaveText('Nový trám');
  await page.getByTestId('new-beam-role-brace').click();
  await section(page, 'place');
  await expect(page.getByTestId('beam-method-how')).toContainText('Klikni na sloupek a pak na vaznici');
  await expect(page.getByTestId('beam-method-cross')).toHaveAttribute('aria-disabled', 'true');
  await page.getByTestId('beam-method-cross').hover();
  await expect(page.getByTestId('hint')).toContainText('Tady nejde');
  await page.getByTestId('beam-brace-foot').hover();
  expect(await view(page)).toBe('brace');
  await page.getByTestId('new-beam-role-post').click();
  await page.getByTestId('beam-post-top-height').click();
  await expect(page.getByTestId('beam-post-top-height')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('new-beam-role-beam').click();
  await page.getByTestId('beam-method-line').click();
  await section(page, 'pos');
  await fill(page, 'new-beam-start-z', '1200');
  await page.getByTestId('new-beam-valign-center').click();
  await section(page, 'state');
  await page.getByTestId('new-status').selectOption('existing');
  const before = await rows(page);
  const c = (await page.getByTestId('drawing-canvas').boundingBox())!;
  await page.mouse.click(c.x + 60, c.y + c.height - 60);
  await page.mouse.click(c.x + 260, c.y + c.height - 60);
  await page.keyboard.press('Escape');
  const added = (await rows(page)).filter((r) => !before.some((b) => b.id === r.id));
  expect(added).toHaveLength(1);
  expect(added[0]).toMatchObject({ role: 'beam', status: 'existing', vAlign: 'center' });
  expect(added[0]?.start.z).toBe(1200);
});

test(`${M} / pravidlo 11: šipky na bodech osy trám neposunou, „různé“ se šipkou nezapíše, kopie si pamatují rozteč`, async ({
  page,
}) => {
  await open(page);
  const all = await rows(page);
  const b = all.find((r) => r.role === 'beam')!;
  await pick(page, [b.id]);
  await section(page, 'axis');
  await page.getByTestId('beam-axis-center-center').click();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('beam-axis-center-left')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('beam-axis-bottom-left')).toBeFocused();
  expect((await row(page, b.id)).start).toEqual(b.start);
  // Různá natočení: šipka nemá z čeho vyjít, pole zůstane prázdné a nic se nezapíše.
  await fill(page, 'beam-rotation', '15');
  const other = all.find((r) => r.role === 'beam' && r.id !== b.id)!;
  await pick(page, [b.id, other.id]);
  await page.getByTestId('beam-rotation').press('ArrowUp');
  await page.getByTestId('beam-rotation').press('Tab');
  expect((await row(page, b.id)).rotation).toBe(15);
  expect((await row(page, other.id)).rotation).toBe(0);
  await section(page, 'array');
  await fill(page, 'beam-array-spacing', '800');
  await pick(page, [other.id]);
  await expect(page.getByTestId('beam-array-spacing')).toHaveValue('800');
});

test(`${M} / část 1: Nastavit výšku podlaží, Skrýt, Zobrazit vše a dokončené seskupení`, async ({ page }) => {
  await open(page);
  const off = (await rows(page)).find((r) => r.role === 'beam' && r.start.z > 5000)!;
  // Strop pod krovem na jiném podlaží – panel nabídne výšku podlaží podle něj.
  const storeyId = await page.evaluate(() => {
    const h = window.__bim!;
    const [upper] = h.run('storey.create', { name: 'Strop', elevation: 4000, height: 3000 });
    const typeId = Object.keys(h.model().slabTypes)[0]!;
    const rect = { a: { x: 14000, y: -4000 }, b: { x: 20000, y: 4000 } };
    h.run('slab.create', { storeyId: upper, typeId, rect, topOffset: 0, slabFunction: 'structure' });
    return h.storeyId();
  });
  const elevation = () => page.evaluate((id) => window.__bim!.model().storeys[id]!.elevation, storeyId);
  await pick(page, [off.id]);
  await page.getByTestId('beam-storey-fix').click();
  await expect.poll(elevation).toBe(4000);
  // Trám zůstal ve skutečné výšce, upozornění zmizelo; jedno Zpět vrátí podlaží i trámy.
  expect((await row(page, off.id)).start.z).toBe(off.start.z - 4000);
  await expect(page.getByTestId('beam-storey-warn')).toHaveCount(0);
  await page.getByTestId('undo').click();
  await expect.poll(elevation).toBe(0);
  await section(page, 'view');
  await expect(page.getByTestId('temp-show-all')).toHaveCount(0);
  await page.getByTestId('temp-hide').click();
  await expect(page.getByTestId('temp-show-all').first()).toBeVisible();
  await pick(page, [off.id]);
  await page.locator('.fp-aside').getByTestId('temp-show-all').click();
  await expect(page.locator('.fp-aside').getByTestId('temp-show-all')).toHaveCount(0);
  // Seskupit z panelu: okno s názvem, OK založí skupinu; celá skupina má společný info box.
  const pair = (await rows(page)).filter((r) => r.place?.kind === 'collar').map((r) => r.id);
  await pick(page, pair);
  await page.getByTestId('group-do').first().click();
  await page.getByTestId('group-dialog-name').fill('Kleštiny');
  await page.getByTestId('group-dialog-ok').click();
  await expect(page.getByTestId('group-name')).toHaveValue('Kleštiny');
  const members = await page.evaluate(() =>
    Object.values(window.__bim!.model().groups).flatMap((g) => g.memberIds),
  );
  expect([...members].sort()).toEqual([...pair].sort());
});

test(`${M} / zadání: smíšený výběr má společný info box, samotné trámy panel s obrázky`, async ({ page }) => {
  await open(page);
  await page.keyboard.press('Control+a');
  await expect(page.getByTestId('beam-info')).toBeVisible();
  await expect(page.getByTestId('fp-preview')).toHaveCount(0);
  await pick(page, [(await rows(page))[0]!.id]);
  await expect(page.getByTestId('fp-preview')).toBeVisible();
  await expect(page.getByTestId('beam-info')).toHaveCount(0);
});
