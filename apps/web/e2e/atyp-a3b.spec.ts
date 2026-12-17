// Atyp A3b (navrh-atyp-nabytek-2 kap. 5 A3 body 2–4, ukázka a3b): vybraná police › Profil hrany
// z knihovny, Upravit obrys… otevře okno Editoru 2D s kontrolou obrysu a Hotovo uloží obrys z kresby;
// bez výběru panel Profilové dílce – smazat a přidat lištu kolem skříně; recepce R1 – Nakreslit dráhu… lišty
// po oblouku otevře okno Editoru 2D (Dráha lišty), Hotovo dráhu uloží.
import { expect, test, type Page } from './base.ts';
import { adv, frontPoint, openFlag } from './nabytek-helpers.ts';

const T = 'navrh-atyp-nabytek-2 A3b';

async function open(page: Page, mark = 'A31', dx = 450) {
  await openFlag(page, '&ukazka=a3b');
  const at = await page.evaluate(
    ([m, d]) => {
      const c = Object.values(window.__bim!.model().cabinets ?? {}).find((x) => x.mark === m)!;
      const p = { x: c.position.x + d, y: c.position.y + 300 };
      return { id: c.id, page: window.__bim!.toPage(p.x, p.y) };
    },
    [mark, dx] as const,
  );
  await page.mouse.click(at.page.x, at.page.y);
  await page.getByTestId('cabinet-open-editor').click();
  const main = page.getByTestId('cab-editor-main');
  await expect.poll(async () => Number(await main.getAttribute('data-primitives'))).toBeGreaterThan(10);
  const cab = () => page.evaluate((cid) => window.__bim!.model().cabinets![cid]!, at.id);
  return { id: at.id, cab };
}

/** Klik na spodní polici v čele; vrátí její id. */
async function pickShelf(
  page: Page,
  cab: () => Promise<{ boards: readonly { id: string; role: string; z: number; thickness: number }[] }>,
) {
  const shelf = (await cab()).boards.filter((b) => b.role.startsWith('shelf')).sort((a, b) => a.z - b.z)[0]!;
  const p = await frontPoint(page, 450, shelf.z + shelf.thickness / 2);
  // Jako atyp A1 (pickAt): první klik vybere skříň v editoru, druhý dílec.
  await page.mouse.click(p.x, p.y);
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId('board-shape')).toBeVisible();
  return shelf.id;
}

test(`${T} 2: police má přední hranu R3, zadní hrana dostane Hrana R3 z knihovny`, async ({ page }) => {
  const { cab } = await open(page);
  const id = await pickShelf(page, cab);
  const r3 = await page.evaluate(
    () => Object.values(window.__bim!.model().profiles).find((p) => p.name === 'Hrana R3')!.id,
  );
  await expect(page.getByTestId('edge-profile-0')).toHaveValue(r3);
  await page.getByTestId('edge-profile-2').selectOption(r3);
  await expect
    .poll(async () => (await cab()).boards.find((b) => b.id === id)?.edgeProfiles)
    .toEqual({ 0: r3, 2: r3 });
});

test(`${T} 1: Upravit obrys… otevře okno Editoru 2D, Hotovo uloží obrys s obloukem`, async ({ page }) => {
  const { id: cid, cab } = await open(page);
  const id = await pickShelf(page, cab);
  await page.getByTestId('board-outline-edit').click();
  await expect(page.getByTestId('editor2d')).toBeVisible();
  await expect(page.getByTestId('profile-check')).toContainText('Uzavřený obrys');
  await expect(page.getByTestId('profile-check')).toContainText('Obrys dílce');
  // Kresba obrysu nahrazená tvarem se seříznutým rohem (jako po Zaoblit R 200).
  await page.evaluate(
    ([c, b]) => {
      const bim = window.__bim!;
      const board = bim.model().cabinets![c]!.boards.find((x) => x.id === b)!;
      const blockId = board.outlineBlockId!;
      const ids = Object.values(bim.model().drafts)
        .filter((d) => d.owner.kind === 'block' && d.owner.blockId === blockId)
        .map((d) => d.id);
      bim.run('draft.delete', { draftIds: ids });
      const [l, w] = [board.length, board.width];
      const points = [
        { x: 0, y: 0 },
        { x: l, y: 0 },
        { x: l, y: w },
        { x: 200, y: w },
        { x: 0, y: w - 200 },
      ];
      const path = { points, bulges: [0, 0, 0, Math.tan(Math.PI / 8), 0], closed: true };
      bim.run('draft.create', {
        blockId,
        shape: { kind: 'polyline', path },
        pen: null,
        lineType: null,
        color: null,
      });
    },
    [cid, id] as const,
  );
  await page.getByTestId('editor2d-done').click();
  await expect(page.getByTestId('editor2d')).toHaveCount(0);
  await expect
    .poll(async () => (await cab()).boards.find((b) => b.id === id)?.outline?.points.length)
    .toBe(5);
  await expect(page.getByTestId('board-outline-kind')).toContainText('tvar dle výkresu');
});

test(`${T} 3: bez výběru Profilové dílce – smazat sokl a přidat lištu jen po čele`, async ({ page }) => {
  const { cab } = await open(page);
  await adv(page, 'profiles');
  await expect(page.getByTestId('profile-part-p1')).toContainText('Sokl tvarovaný');
  await page.getByTestId('profile-part-delete-p1').click();
  await expect(page.getByTestId('profile-part-p1')).toHaveCount(0);
  await page.getByTestId('profile-part-side-left').uncheck();
  await page.getByTestId('profile-part-side-right').uncheck();
  await page.getByTestId('profile-part-add').click();
  await expect.poll(async () => (await cab()).profileParts?.[0]?.path.length).toBe(2);
});

test(`${T} dráha: recepce – Nakreslit dráhu… otevře Dráhu lišty v Editoru 2D, Hotovo ji uloží`, async ({
  page,
}) => {
  const { cab } = await open(page, 'R1', 800);
  await adv(page, 'profiles');
  await expect(page.getByTestId('profile-part-p1')).toContainText('po oblouku');
  await page.getByTestId('profile-part-path-p1').click();
  const panel = page.getByTestId('editor2d-panel');
  await expect(panel).toContainText('Dráha lišty');
  await expect(page.getByTestId('profile-check')).toContainText('Otevřená dráha');
  await page.getByTestId('editor2d-done').click();
  await expect(panel).toHaveCount(0);
  await expect.poll(async () => (await cab()).profileParts?.[0]?.arcs?.length).toBeGreaterThan(0);
  // Jiná rovina: čelo – dráha začne vodorovnou čarou po čele (řádek Podrobností je po návratu sbalený).
  await adv(page, 'profiles');
  await page.getByTestId('profile-part-plane-p1').selectOption('front');
  await page.getByTestId('profile-part-path-p1').click();
  await expect(page.getByTestId('profile-check')).toContainText('čelo');
  await page.getByTestId('editor2d-done').click();
  await expect.poll(async () => (await cab()).profileParts?.[0]?.plane).toBe('front');
});
