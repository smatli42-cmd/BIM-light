// Výběr skupin skutečným klikáním v ukázce ?ukazka=skupiny (hlášení uživatele 2026-11-29: „skupina nejde
// vybrat kliknutím na jeden její prvek“, Ctrl+klik jako ve Windows, Tab jako v Revitu). Půdorys i okno řezu.
import { expect, test, type Page } from '@playwright/test';
import { clickAt, moveTo } from './helpers.ts';

const sel = (page: Page) => page.evaluate(() => window.__bim!.selection());
const groupOfBeams = async (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    return Object.values(m.groups).map((g) => [...g.memberIds].sort());
  });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=skupiny');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.06, 250, 700));
});

/** Tab nad bodem, dokud stavový řádek neukáže hledaný text; vrací počet stisků. */
async function tabTo(page: Page, text: RegExp) {
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    const t = (await page.getByTestId('hint').textContent()) ?? '';
    if (text.test(t)) return i + 1;
  }
  throw new Error(`Tab nenašel ${text}`);
}

test.describe('hlášení uživatele 2026-11-29 / pravidla-interakce: Výběr – Tab, Skupiny prvků 1, 3', () => {
  test('půdorys: klik na kleštinu vybere celou vazbu, Ctrl+klik přidá druhou a znovu ji ubere', async ({
    page,
  }) => {
    const groups = await groupOfBeams(page);
    await clickAt(page, 2400, 3000);
    expect((await sel(page)).beams.sort()).toEqual(groups[0]);
    await expect(page.getByTestId('group-name')).toHaveValue('Plná vazba V1');
    await clickAt(page, 5400, 3000, 'Control');
    expect((await sel(page)).beams).toHaveLength(16);
    await clickAt(page, 5400, 3000, 'Control');
    expect((await sel(page)).beams.sort()).toEqual(groups[0]);
  });

  test('půdorys: Tab nad vaznicí a páskem střídá vaznici, skupinu a pásek; klik vybere zvýrazněný', async ({
    page,
  }) => {
    const groups = await groupOfBeams(page);
    await moveTo(page, 2000, 2000);
    await tabTo(page, /Trám – vaznice/);
    await page.mouse.down();
    await page.mouse.up();
    const purlin = (await sel(page)).beams;
    expect(purlin).toHaveLength(1);
    expect(groups.flat()).not.toContain(purlin[0]);
    await tabTo(page, /Skupina „Plná vazba V1“/);
    await page.keyboard.down('Control');
    await page.mouse.down();
    await page.mouse.up();
    await page.keyboard.up('Control');
    expect((await sel(page)).beams.sort()).toEqual([...purlin, ...groups[0]!].sort());
    await page.keyboard.press('Escape');
    await moveTo(page, 2000, 2000);
    await tabTo(page, /Trám – pásek/);
    await page.mouse.down();
    await page.mouse.up();
    const one = (await sel(page)).beams;
    expect(one).toHaveLength(1);
    expect(groups[0]).toContain(one[0]);
  });

  test('okno řezu: klik na sloupek vybere celou vazbu, Ctrl+klik ji ubere, Tab ukáže kandidáta', async ({
    page,
  }) => {
    const groups = await groupOfBeams(page);
    await page.getByTestId('ct-project').click();
    await page.getByTestId('open-section-Řez A').click();
    const c = page.getByTestId('section-canvas');
    await expect(c).toHaveAttribute('data-view', /"s"/);
    const at = async (u: number, z: number) => {
      const box = (await c.boundingBox())!;
      const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as {
        s: number;
        ox: number;
        oy: number;
      };
      return { x: box.x + v.ox + u * v.s, y: box.y + v.oy - z * v.s };
    };
    // Sloupek vazby v y = 2000 → u = 4000 od začátku řezu (y = −2000), ve výšce 1000.
    const post = await at(4000, 1000);
    await page.mouse.move(post.x, post.y, { steps: 2 });
    await page.mouse.down();
    await page.mouse.up();
    expect((await sel(page)).beams.sort()).toEqual(groups[0]);
    await expect(page.getByTestId('group-name')).toHaveValue('Plná vazba V1');
    await page.keyboard.down('Control');
    await page.mouse.down();
    await page.mouse.up();
    await page.keyboard.up('Control');
    expect((await sel(page)).beams).toEqual([]);
    await page.mouse.move(post.x + 1, post.y, { steps: 1 });
    await tabTo(page, /Trám – sloupek/);
    await page.mouse.down();
    await page.mouse.up();
    const one = (await sel(page)).beams;
    expect(one).toHaveLength(1);
    expect(groups[0]).toContain(one[0]);
  });
});
