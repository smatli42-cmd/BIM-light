// Prohlížečové testy: uložené pohledy – etapa SP2 (návrh šablon a pohledů 3.2–3.4; scéna ?ukazka=pohledy-upravy).
// Obsah › Pohledy: složky, filtr sad, značky ● / 🔒, výčet úprav s ↺ a ↥, zámek s otázkou, hromadné změny,
// tečka v záložce okna, zamčený pohled v panelu Vrstvy a v okně Nastavení zobrazení.
import { expect, test, type Page } from './base.ts';
import { expandAll, listRow, viewGroup } from './contents-helpers.ts';
import { openSection } from './panel-helpers.ts';

async function open(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=pohledy-upravy');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await page.getByTestId('ct-views').click();
  await expandAll(page);
}

const row = (page: Page, name: string) => page.locator(`[data-testid="saved-view"][data-name="${name}"]`);
const views = (page: Page) =>
  page.evaluate(
    () =>
      window.__bim!.query('view.list', {}) as {
        name: string;
        folder: string | null;
        locked: boolean;
        overrides: number;
      }[],
  );

test.describe('navrh-sablony-pohledy / část 3: uložené pohledy (SP2)', () => {
  test('navrh-sablony-pohledy / část 3.2–3.3: složky, značky, výčet úprav, ↺ a ↥ do stylu, záložka ●', async ({
    page,
  }) => {
    await open(page);
    await expect(page.getByTestId('saved-view')).toHaveCount(3);
    await expect(page.getByTestId('cl-toggle-Půdorysy DSP')).toBeVisible();
    await expect(row(page, 'Půdorys 1.NP – s úpravami').locator('..').getByTestId('view-badge')).toHaveText(
      '● 3',
    );
    await expect(
      row(page, 'Půdorys 1.NP – podle stylu').locator('..').getByTestId('view-locked'),
    ).toBeVisible();

    // Klik otevře: výčet úprav; ↺ vrátí jednu úpravu.
    await row(page, 'Půdorys 1.NP – s úpravami').click();
    await viewGroup(page, 'Úpravy pohledu');
    const state = page.getByTestId('view-changes-state');
    await expect(state).toHaveText('● upraveno oproti stylu (3)');
    await expect(page.getByTestId('view-change')).toHaveCount(3);
    await page.getByTestId('view-change-reset').first().click();
    await expect(state).toHaveText('● upraveno oproti stylu (2)');

    // ↥ uloží pravidlo do stylu Projekt: zamčený pohled ho převezme (změna stylu se propíše).
    page.once('dialog', (d) => d.accept());
    await page
      .getByTestId('view-change')
      .filter({ hasText: 'Trámy červeně' })
      .getByTestId('view-change-style')
      .click();
    await expect(state).toHaveText('● upraveno oproti stylu (1)');
    const color = await page.evaluate(() => {
      const m = window.__bim!.model();
      const v = Object.values(m.views).find((x) => x.name === 'Půdorys 1.NP – podle stylu')!;
      const beam = Object.values(m.elements).find((e) => e.category === 'beam')!;
      return (
        window.__bim!.query('element.graphics', { elementId: beam.id, viewId: v.id }) as {
          effect: { lineColor: string };
        }
      ).effect.lineColor;
    });
    expect(color).toBe('#c62828');

    // Otevřený pohled: záložka okna má tečku „upraveno“.
    await row(page, 'Půdorys 1.NP – s úpravami').click();
    await expect(page.getByTestId('tab-changed')).toBeVisible();
  });

  test('navrh-sablony-pohledy / část 3.4: zámek se zeptá, zamčený pohled je v panelu Vrstvy jen ke čtení', async ({
    page,
  }) => {
    await open(page);
    await row(page, 'Půdorys 1.NP – s úpravami').click();
    await viewGroup(page, 'Úpravy pohledu');
    await page.getByTestId('view-lock').click();
    await expect(page.getByTestId('view-lock-ask')).toBeVisible();
    await page.getByTestId('view-lock-reset').click();
    await expect(page.getByTestId('view-changes-state')).toHaveText('🔒 zamčeno na styl');
    expect((await views(page)).find((v) => v.name === 'Půdorys 1.NP – s úpravami')).toMatchObject({
      locked: true,
      overrides: 0,
    });
    await row(page, 'Půdorys 1.NP – s úpravami').click();
    await openSection(page, 'layers');
    await expect(page.getByTestId('layers-locked')).toBeVisible();
    await expect(page.getByTestId('tab-locked')).toBeVisible();
  });

  test('navrh-sablony-pohledy / část 3.2: hromadně složka a měřítko jedním krokem; přenést úpravy', async ({
    page,
  }) => {
    await open(page);
    await row(page, 'Půdorys 1.NP – s úpravami').click();
    await page.getByTestId('cl-pick-mode').click();
    await listRow(page, 'Půdorys 1.NP – studie').getByTestId('view-check').click();
    await page.getByTestId('bulk-more').click();
    await page.getByTestId('bulk-copy').click();
    expect((await views(page)).find((v) => v.name === 'Půdorys 1.NP – studie')?.overrides).toBe(3);
    await listRow(page, 'Půdorys 1.NP – podle stylu').getByTestId('view-check').click();
    await page.getByTestId('bulk-folder').click();
    await page.getByTestId('cl-folder-new').click();
    await page.getByTestId('cl-rename-group').fill('Pro statika');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('cl-toggle-Pro statika')).toBeVisible();
    await page.getByTestId('bulk-scale').click();
    await page.getByTestId('bulk-scale-100').click();
    const list = await views(page);
    expect(list.filter((v) => v.folder === 'Pro statika').map((v) => v.name)).toEqual([
      'Půdorys 1.NP – podle stylu',
      'Půdorys 1.NP – studie',
    ]);
  });
});
