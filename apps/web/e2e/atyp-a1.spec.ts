// Atyp A1 (navrh-atyp-nabytek-2 kap. 5, přepínač atyp-a1, ukázka atyp-a1): řídicí kóta u vybrané police
// (přepis čísla posune polici, zamčený úsek vezme horní s sebou, jeden krok Zpět), nabídka „Vyberte dílec“
// bez výběru, tah hrany police za úchop a nástroj Na plochu (rozdělit, přidat desku).
import { expect, test, type Page } from './base.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

interface B {
  id: string;
  role: string;
  gen?: string;
  orientation: string;
  x: number;
  z: number;
  length: number;
  thickness: number;
}

async function open(page: Page) {
  await openFlag(page, '&flags=atyp-a1&ukazka=atyp-a1');
  const at = await page.evaluate(() => {
    const c = Object.values(window.__bim!.model().cabinets ?? {})[0]!;
    const a = (c.angle * Math.PI) / 180;
    const [x, y] = [600, 300];
    const p = {
      x: c.position.x + x * Math.cos(a) - y * Math.sin(a),
      y: c.position.y + x * Math.sin(a) + y * Math.cos(a),
    };
    return { id: c.id, page: window.__bim!.toPage(p.x, p.y) };
  });
  await page.mouse.click(at.page.x, at.page.y);
  await page.getByTestId('cabinet-open-editor').click();
  const main = page.getByTestId('cab-editor-main');
  await expect.poll(async () => Number(await main.getAttribute('data-primitives'))).toBeGreaterThan(10);
  const boards = () =>
    page.evaluate(
      (cid) => (window.__bim!.query('cabinet.list', { cabinetId: cid }) as { boards: B[] }[])[0]!.boards,
      at.id,
    );
  const shelves = async () =>
    (await boards()).filter((b) => b.role === 'shelfFixed' && !b.gen).sort((a, b) => a.z - b.z);
  return { id: at.id, main, boards, shelves };
}

/** Dva kliky na totéž místo čela: přihrádka, pak dílec pod kurzorem. */
async function pickAt(page: Page, x: number, z: number) {
  const p = await frontPoint(page, x, z);
  await page.mouse.click(p.x, p.y);
  await page.mouse.click(p.x, p.y);
}

/** Číslo vlastní kóty na plátně s hodnotou v (data-dims: [x, y, hodnota]). */
async function label(page: Page, v: number) {
  const main = page.getByTestId('cab-editor-main');
  const box = (await main.boundingBox())!;
  const all = JSON.parse((await main.getAttribute('data-dims')) ?? '[]') as [number, number, number][];
  const hit = all.find((d) => d[2] === v);
  if (!hit) throw new Error(`Kóta ${v} na plátně není: ${JSON.stringify(all)}`);
  return { x: box.x + hit[0], y: box.y + hit[1] };
}

test('navrh-atyp-nabytek-2 A1a příklady 2, 4: vybraná police, přepis kóty posune ji i horní (zámek); Zpět jedním krokem', async ({
  page,
}) => {
  const { shelves, boards } = await open(page);
  const [s1, s2] = await shelves();
  const bottom = (await boards()).find((b) => b.gen === 'bottom')!;
  const z0 = bottom.z + bottom.thickness;
  await pickAt(page, 300, s1!.z + s1!.thickness / 2);
  const at = await label(page, Math.round(s1!.z - z0));
  await page.mouse.click(at.x, at.y);
  const input = page.getByTestId('cab-dim-input');
  await expect(input).toBeVisible();
  await input.fill('500');
  await input.press('Enter');
  await expect.poll(async () => (await shelves())[0]!.z).toBe(z0 + 500);
  const delta = z0 + 500 - s1!.z;
  expect((await shelves())[1]!.z).toBe(s2!.z + delta);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await shelves()).map((b) => b.z)).toEqual([s1!.z, s2!.z]);
});

test('navrh-atyp-nabytek-2 A1a 3.4: bez výběru nabídka dílců; příčka přes kótu změní šířku přihrádky', async ({
  page,
}) => {
  const { boards } = await open(page);
  const bar = (await boards()).find((b) => b.gen?.startsWith('bar:'))!;
  const left = (await boards()).filter((b) => b.orientation === 'side').sort((a, b) => a.x - b.x)[0]!;
  const inner = left.x + left.thickness;
  const at = await label(page, Math.round(bar.x - inner));
  await page.mouse.click(at.x, at.y);
  await expect(page.getByTestId('cab-dim-move')).toContainText('Vyberte dílec');
  await page.getByTestId(`cab-dim-move-${bar.id}`).click();
  const input = page.getByTestId('cab-dim-input');
  await input.fill('400');
  await input.press('Enter');
  await expect.poll(async () => (await boards()).find((b) => b.id === bar.id)!.x).toBe(inner + 400);
});

test('navrh-atyp-nabytek-2 A1b příklad 7: tah úchopu pravé hrany vybrané police mění jen její délku', async ({
  page,
}) => {
  const { shelves } = await open(page);
  const [, s2] = await shelves();
  const zm = s2!.z + s2!.thickness / 2;
  await pickAt(page, 300, zm);
  const grip = await frontPoint(page, s2!.x + s2!.length, zm);
  const to = await frontPoint(page, s2!.x + s2!.length - 150, zm);
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move((grip.x + to.x) / 2, grip.y, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
  await expect.poll(async () => (await shelves())[1]!.length).toBeLessThan(s2!.length - 100);
  expect((await shelves())[1]!.x).toBe(s2!.x);
});

test('navrh-atyp-nabytek-2 A1c příklady 10, 11: Na plochu – rozdělit bok, přidat desku k boku', async ({
  page,
}) => {
  const { boards, shelves } = await open(page);
  const n = (await boards()).length;
  const left = (await boards()).filter((b) => b.orientation === 'side').sort((a, b) => a.x - b.x)[0]!;
  await page.getByTestId('tb-face-tool').click();
  await page.getByTestId('cab-face-add').click();
  const p = await frontPoint(page, left.x + left.thickness / 2, 600);
  await page.mouse.move(p.x, p.y);
  await page.mouse.click(p.x, p.y);
  await expect.poll(async () => (await shelves()).length).toBe(3);
  await page.getByTestId('tb-face-tool').click();
  await page.getByTestId('cab-face-split').click();
  const q = await frontPoint(page, left.x + left.thickness / 2, 1200);
  await page.mouse.click(q.x, q.y);
  await expect.poll(async () => (await boards()).length).toBe(n + 2);
  await page.keyboard.press('Escape');
});
