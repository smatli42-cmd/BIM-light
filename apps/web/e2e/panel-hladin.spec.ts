// Panel Vrstvy – Sloupce (docs/maketa-panel-hladin.md, varianta A; přepínač panel-hladin): tři ikony stavu a zámek
// ve sloupcích a co dělá myš (pravidla 1–12). Klávesnice a okna: panel-hladin-klavesy.spec.ts.
import { expect, test, type Locator, type Page } from './base.ts';
import { icon, localStates, M, open, row, START } from './panel-hladin-helpers.ts';

/** Tažení z ikony jednoho řádku na druhý (myš se nepustí). */
async function dragTo(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  const x = a.x + a.width / 2;
  await page.mouse.move(x, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, b.y + b.height / 2, { steps: 6 });
}

const undo = (page: Page) => page.getByTestId('undo').click();

test(`${M} / zadání: ikony, zámky, názvy a počty stojí ve sloupcích, ať vrstva podkategorie má, nebo ne`, async ({
  page,
}) => {
  await open(page);
  const edges = () =>
    page.getByTestId('layer-tree').evaluate((list) => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      return [...list.querySelectorAll<HTMLElement>('[data-row]')].map((r) => {
        const [n, g, h, lock, name] = [...r.children].map((c) => c.getBoundingClientRect());
        const text = r.querySelector('.lc-text')!.getBoundingClientRect();
        const count = r.querySelector('.lc-count')?.getBoundingClientRect();
        const round = (v: number) => Math.round(v * 10) / 10;
        return {
          cells: [n!.left, g!.left, h!.left, lock!.left, name!.left].map(round),
          text: round((text.left - name!.left) / rem),
          depth: Number(r.getAttribute('aria-level')) - 1,
          count: count ? round(count.right) : null,
          height: round(r.getBoundingClientRect().height / rem),
        };
      });
    });
  const collapsed = await edges();
  expect(collapsed.length).toBeGreaterThan(18);
  expect(new Set(collapsed.map((r) => r.cells.join())).size).toBe(1);
  expect(new Set(collapsed.map((r) => r.text))).toEqual(new Set([0.5]));
  expect(new Set(collapsed.map((r) => r.height))).toEqual(new Set([2.6]));
  await page.getByTestId('layers-expand-all').click();
  const all = await edges();
  expect(new Set(all.map((r) => r.depth))).toEqual(new Set([0, 1, 2]));
  expect(new Set([...collapsed, ...all].map((r) => r.cells.join())).size).toBe(1);
  expect(new Set(all.flatMap((r) => (r.count === null ? [] : [r.count]))).size).toBe(1);
  // Odsazuje se jen název: 1,17 rem na úroveň.
  for (const r of all) expect(Math.abs(r.text - (0.5 + r.depth * 1.17))).toBeLessThan(0.11);
  // Řádek Všechny vrstvy stojí ve stejných sloupcích.
  const master = await page
    .getByTestId('layers-all')
    .evaluate((r) =>
      [...r.children].slice(0, 4).map((c) => Math.round(c.getBoundingClientRect().left * 10) / 10),
    );
  expect(master).toEqual(all[0]!.cells.slice(0, 4));
});

test(`${M} / pravidla 1, 2, 3: klik nastaví stav bez nabídky, rodič děti přebije, druhý klik je sjednotí`, async ({
  page,
}) => {
  await open(page);
  await icon(page, 'Dveře', 'hidden').click();
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(icon(page, 'Dveře', 'hidden')).toHaveAttribute('aria-pressed', 'true');
  expect(await localStates(page)).toEqual({ ...START, Dveře: 'hidden' });
  await row(page, 'Nábytek').getByTestId('layer-name').click();
  await expect(icon(page, 'Nábytek', 'hidden')).toHaveClass(/lc-mx/);
  await icon(page, 'Nábytek', 'normal').hover();
  await expect(page.getByTestId('layers-tip')).toContainText('Normální · 1 podkategorie skrytá');
  await expect(page.getByTestId('layers-tip')).toContainText('druhý klik sjednotí podkategorie');
  await icon(page, 'Nábytek', 'hidden').click();
  await icon(page, 'Skříně na míru', 'normal').hover();
  await expect(page.getByTestId('layers-tip')).toContainText('Skrytá kvůli Nábytek');
  await icon(page, 'Nábytek', 'normal').click();
  await expect(icon(page, 'Předměty', 'hidden')).toHaveAttribute('aria-pressed', 'true');
  await icon(page, 'Nábytek', 'normal').click();
  await expect(icon(page, 'Předměty', 'normal')).toHaveAttribute('aria-pressed', 'true');
  await expect(row(page, 'Předměty').getByTestId('layer-local')).toHaveCount(0);
});

test(`${M} / pravidlo 4: tažení přes sloupec nastaví řádky pod kurzorem jedním krokem Zpět, Esc ho zruší`, async ({
  page,
}) => {
  await open(page);
  await dragTo(page, icon(page, 'Místnosti', 'hidden'), icon(page, 'Značky', 'hidden'));
  await expect(page.getByTestId('layers-drag-tip')).toHaveText('Skrytá · 4 vrstvy');
  await expect(page.getByTestId('hint')).toContainText('je to jeden krok Zpět');
  // Do puštění je to jen náhled.
  await expect(icon(page, 'Situace', 'hidden')).toHaveAttribute('aria-pressed', 'true');
  expect(await localStates(page)).toEqual(START);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('layers-drag-band')).toHaveCount(0);
  await page.mouse.up();
  expect(await localStates(page)).toEqual(START);
  await dragTo(page, icon(page, 'Místnosti', 'hidden'), icon(page, 'Značky', 'hidden'));
  await page.mouse.up();
  const four = { Místnosti: 'hidden', Nábytek: 'hidden', Situace: 'hidden', Značky: 'hidden' };
  expect(await localStates(page)).toEqual({ ...START, ...four });
  await undo(page);
  expect(await localStates(page)).toEqual(START);
  // Zámek: tah nahoru, zamčený stav se bere z prvního řádku.
  await dragTo(
    page,
    row(page, 'Desky').getByTestId('layer-lock'),
    row(page, 'Okna').getByTestId('layer-lock'),
  );
  await expect(page.getByTestId('layers-drag-tip')).toHaveText('Zamčená · 3 vrstvy');
  await page.mouse.up();
  const locked = { Okna: 'halftone+zámek', Dveře: 'normal+zámek', Desky: 'normal+zámek' };
  expect(await localStates(page)).toEqual({ ...START, ...locked });
});

test(`${M} / pravidla 5, 7, 10: Shift + klik po řádek, Alt + klik jen tato a zpět, pravý klik skrýt / zobrazit`, async ({
  page,
}) => {
  await open(page);
  await icon(page, 'Dveře', 'halftone').click();
  await icon(page, 'Schodiště a zábradlí', 'halftone').click({ modifiers: ['Shift'] });
  const grey = ['Dveře', 'Desky', 'Střechy', 'Schodiště a zábradlí'];
  expect(await localStates(page)).toEqual({
    ...START,
    ...Object.fromEntries(grey.map((n) => [n, 'halftone'])),
  });
  await undo(page);
  await undo(page);
  await icon(page, 'Místnosti', 'normal').click({ modifiers: ['Alt'] });
  await expect(icon(page, 'Stěny a sloupy', 'hidden')).toHaveAttribute('aria-pressed', 'true');
  await expect(icon(page, 'Místnosti', 'normal')).toHaveAttribute('aria-pressed', 'true');
  await icon(page, 'Místnosti', 'normal').click({ modifiers: ['Alt'] });
  expect(await localStates(page)).toEqual(START);
  await icon(page, 'Dveře', 'normal').click({ button: 'right' });
  expect(await localStates(page)).toEqual({ ...START, Dveře: 'hidden' });
  await icon(page, 'Dveře', 'normal').click({ button: 'right' });
  expect(await localStates(page)).toEqual(START);
});

test(`${M} / pravidlo 6: řádek Všechny vrstvy nastaví stav a zámek všem i se skupinami anotací a stojí na místě`, async ({
  page,
}) => {
  await open(page);
  const master = page.getByTestId('layers-all');
  const modes = () =>
    page
      .getByTestId('layer-tree')
      .locator('[data-row]')
      .evaluateAll((rows) => [...new Set(rows.map((r) => r.getAttribute('data-mode')))]);
  await page.getByTestId('layers-expand-all').click();
  await master.getByTestId('layer-state-hidden').click();
  expect(await modes()).toEqual(['hidden']);
  await expect(master.getByTestId('layer-state-hidden')).toHaveAttribute('aria-pressed', 'true');
  await undo(page);
  expect(await localStates(page)).toEqual(START);
  await master.getByTestId('layer-lock').click();
  await expect(row(page, 'Dveře').getByTestId('layer-lock')).toHaveAttribute('aria-pressed', 'true');
  await master.getByTestId('layer-lock').click();
  await expect(row(page, 'Stěny a sloupy').getByTestId('layer-lock')).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  const y = (await master.boundingBox())!.y;
  await page.getByTestId('layer-tree').evaluate((el) => (el.scrollTop = 200));
  expect((await master.boundingBox())!.y).toBe(y);
  await page.getByTestId('layers-collapse-all').click();
  await expect(row(page, 'Předměty')).toHaveCount(0);
});

test(`${M} / pravidla 8, 9, 11: rozbalení názvem i šipkou, tečka vrátí jednu vrstvu, zámek dětí zamčeného rodiče`, async ({
  page,
}) => {
  await open(page);
  await row(page, 'Stěny a sloupy').getByTestId('layer-expand').click();
  const child = row(page, 'Sloupy').getByTestId('layer-lock');
  await expect(child).toHaveAttribute('aria-disabled', 'true');
  await child.hover();
  await expect(page.getByTestId('layers-tip')).toContainText('Zamčená kvůli Stěny a sloupy');
  await child.click({ force: true });
  expect(await localStates(page)).toEqual(START);
  await row(page, 'Stěny a sloupy').getByTestId('layer-name').click();
  await expect(row(page, 'Sloupy')).toHaveCount(0);
  await row(page, 'Okna').getByTestId('layer-local').click();
  expect(await localStates(page)).toEqual({ Předměty: 'hidden', 'Výškové kóty': 'halftone' });
  await page.getByTestId('layers-reset').click();
  expect(await localStates(page)).toEqual({});
  await expect(page.getByTestId('layers-reset')).toHaveCount(0);
});

test(`${M} / pravidlo 12: prázdná vrstva má šedou jen nulu, název je v barvě stavu`, async ({ page }) => {
  await open(page);
  const color = (l: Locator) => l.evaluate((el) => getComputedStyle(el).color);
  const empty = row(page, 'Desky');
  await expect(empty.getByTestId('layer-count')).toHaveText('0');
  expect(await color(empty.getByTestId('layer-name'))).toBe(
    await color(row(page, 'Místnosti').getByTestId('layer-name')),
  );
  expect(await color(empty.getByTestId('layer-count'))).not.toBe(
    await color(row(page, 'Místnosti').getByTestId('layer-count')),
  );
});
