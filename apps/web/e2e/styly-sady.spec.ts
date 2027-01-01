// Prohlížečové testy: styly jako sady – etapa SP1 (návrh šablon a pohledů 2.2 a 2.3; scéna ?ukazka=styly-vlastni).
// Nabídka stylu v hlavičce sloupce okna Nastavení zobrazení: nový styl z předlohy, vlastnosti, ✎ kombinace
// vrstev v panelu Vrstvy, přepínač sad, smazání s náhradou.
import { expect, test, type Page } from './base.ts';
import { pickSet } from './rozhrani-helpers.ts';

async function open(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=styly-vlastni');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
}

async function styleMenu(page: Page, name: string) {
  if (!(await page.getByTestId('display-settings-dialog').isVisible())) {
    await page.getByTestId('view-more').click();
    await page.getByTestId('display-settings-open').click();
  }
  await page.getByTestId(`ds-style-open-${name}`).click();
  await expect(page.getByTestId(`ds-style-menu-${name}`)).toBeVisible();
}

const styleNames = (page: Page) =>
  page.evaluate(() =>
    (window.__bim!.query('style.summary', {}) as { styles: { name: string }[] }).styles.map((s) => s.name),
  );

test.describe('navrh-sablony-pohledy / část 2: styly jako sady (SP1)', () => {
  test('nález 2027-01-01: nabídku sady nepřekrývá záhlaví sousedních sloupců', async ({ page }) => {
    await open(page);
    for (const name of ['Studie', 'Projekt', 'Elektro']) {
      await styleMenu(page, name);
      // Mřížka bodů přes celou nabídku: nahoře musí být všude ona.
      const covered = await page.getByTestId(`ds-style-menu-${name}`).evaluate((menu) => {
        const r = menu.getBoundingClientRect();
        const at = (n: number) => Array.from({ length: n }, (_, i) => (i + 0.5) / n);
        const points = at(20).flatMap((x) => at(40).map((y) => [r.left + x * r.width, r.top + y * r.height]));
        return points.filter(([x = 0, y = 0]) => !menu.contains(document.elementFromPoint(x, y))).length;
      });
      expect(covered, name).toBe(0);
      await page.getByTestId(`ds-style-open-${name}`).click();
    }
  });

  test('navrh-sablony-pohledy / část 2.2: založit styl Pro statika, upravit jeho vrstvy, smazat ho s náhradou', async ({
    page,
  }) => {
    await open(page);
    // Vlastní styl ze scény je v přepínači sad za Projektem. Sada Nábytek (STAV-interier 6) je vždy poslední.
    expect(await styleNames(page)).toEqual(['Studie', 'Projekt', 'Bourací práce', 'Elektro', 'Nábytek']);
    // Sada ▾ v horní liště (revize rozhraní R2) má sady v tomtéž pořadí.
    await page.getByTestId('set-open').click();
    await expect(page.getByRole('menuitemcheckbox')).toHaveText([
      /Studie$/,
      'Projekt',
      'Bourací práce',
      'Elektro',
      'Nábytek',
    ]);
    await page.keyboard.press('Escape');

    // Nový styl z předlohy Projekt.
    await styleMenu(page, 'Projekt');
    await page.getByTestId('ds-style-new').click();
    await page.getByTestId('ds-style-new-name').fill('Pro statika');
    await page.getByTestId('ds-style-new-from').selectOption('project');
    await page.getByTestId('ds-style-new-ok').click();
    await expect(page.getByTestId('ds-col-Pro statika')).toBeVisible();
    // Sada ▾ v horní liště je za dialogem; nabídku sad čte tentýž dotaz.
    expect(await styleNames(page)).toContain('Pro statika');

    // Vlastnost stylu: výchozí měřítko 1:100.
    await styleMenu(page, 'Pro statika');
    await page.getByTestId('ds-style-scale').selectOption('100');
    await expect(page.getByTestId('ds-col-Pro statika')).toContainText('1:100');

    // ✎ kombinace vrstev → panel Vrstvy v režimu úpravy kombinace; skrýt Nábytek.
    await page.getByTestId('ds-style-layers-edit').click();
    await expect(page.getByTestId('layers-combo-edit')).toContainText('Pro statika');
    await page.getByTestId('layer-Nábytek').getByTestId('layer-state-hidden').click();
    const hidden = await page.evaluate(() => {
      const b = window.__bim!;
      const s = (
        b.query('style.summary', {}) as { styles: { name: string; layerCombination: { hidden: string[] } }[] }
      ).styles;
      return s.find((x) => x.name === 'Pro statika')!.layerCombination.hidden;
    });
    expect(hidden).toContain('Nábytek');
    await page.getByTestId('layers-combo-done').click();
    await expect(page.getByTestId('display-settings-dialog')).toBeVisible();

    // Pracovní okno přepnout na Pro statika, pak styl smazat s náhradou Projekt.
    await page.getByTestId('display-settings-close').click();
    await expect(page.getByTestId('set-open')).toBeEnabled();
    await page.getByTestId('set-open').click();
    await expect(page.getByTestId('style-Pro statika')).toBeVisible();
    await page.getByTestId('style-Pro statika').click();
    await styleMenu(page, 'Pro statika');
    await page.getByTestId('ds-style-delete').click();
    await expect(page.getByTestId('ds-style-delete-used')).toContainText('pohledů: 1');
    await page.getByTestId('ds-style-delete-to').selectOption({ label: 'Projekt' });
    await page.getByTestId('ds-style-delete-ok').click();
    expect(await styleNames(page)).toEqual(['Studie', 'Projekt', 'Bourací práce', 'Elektro', 'Nábytek']);
    await expect(page.getByTestId('style-state')).toContainText(/sada: Projekt$/);
  });

  test('navrh-sablony-pohledy / část 2.1: pořadí a skrytí v přepínači sad, výchozí fáze stylu v liště', async ({
    page,
  }) => {
    await open(page);
    await styleMenu(page, 'Elektro');
    await page.getByTestId('ds-style-left').click();
    expect(await styleNames(page)).toEqual(['Studie', 'Projekt', 'Elektro', 'Bourací práce', 'Nábytek']);
    await page.getByTestId('ds-style-hidden').check();
    await page.getByTestId('display-settings-close').click();
    await page.getByTestId('set-open').click();
    await expect(page.getByTestId('style-Projekt')).toBeVisible();
    await expect(page.getByTestId('style-Elektro')).toHaveCount(0);
    await page.keyboard.press('Escape');
    // Styl Bourací práce má výchozí fázi – lišta ji ukáže.
    await pickSet(page, 'Bourací práce');
    await expect(page.getByTestId('phase-menu')).toContainText('Bourací práce');
  });

  test('navrh-sablony-pohledy / část 2.1: nabídku sad zavře Esc stisknuté hned po otevření', async ({
    page,
  }) => {
    await open(page);
    // Esc přijde v tomtéž snímku, kdy se nabídka vykreslila – dřív se ztratilo a další klik ji zavřel.
    await page.evaluate(async () => {
      document.querySelector<HTMLElement>('[data-testid="set-open"]')!.click();
      for (let i = 0; i < 50 && !document.querySelector('.dropdown-menu'); i++) await Promise.resolve();
      if (!document.querySelector('.dropdown-menu')) throw new Error('nabídka se nevykreslila');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await expect(page.getByRole('menu')).toHaveCount(0);
  });
});
