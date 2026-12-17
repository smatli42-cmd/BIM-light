// Prohlížečové testy: okno Nastavení zobrazení – etapa NZ2 (návrh nastavení zobrazení 4 a 9; scéna
// ?ukazka=nastaveni-zobrazeni-okno). Náhled ve stylech vedle sebe, sloupce Podrobnosti, Jednoduché / Podrobné,
// barva, nabídka sloupce, „upraveno oproti stylu“ a „proč“ v info boxu s odkazem do okna.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';

interface Row {
  key: string;
  color?: string | null;
  modified: boolean;
}

const item = (page: Page, style: string, key: string) =>
  page.evaluate(
    ([name, k]) => {
      const b = window.__bim!;
      const s = Object.values(b.model().display.styles).find((x) => x.name === name)!;
      const t = b.query('display.items', { styleId: s.id }) as { items: Row[] };
      return t.items.find((i) => i.key === k)!;
    },
    [style, key] as const,
  );

async function open(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=nastaveni-zobrazeni-okno');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
}

async function openDialog(page: Page) {
  await page.getByTestId('view-more').click();
  await page.getByTestId('display-settings-open').click();
  await expect(page.getByTestId('display-settings-dialog')).toBeVisible();
}

test.describe('návrh nastavení zobrazení 4: okno Nastavení zobrazení (NZ2)', () => {
  test('návrh nastavení zobrazení 4: náhled ve stylech vedle sebe se po změně buňky překreslí', async ({
    page,
  }) => {
    await open(page);
    await openDialog(page);
    await page.getByTestId('ds-group-Stěny').click();
    for (const name of ['Studie', 'Projekt', 'Elektro'])
      await expect(page.getByTestId(`ds-preview-${name}`).locator('svg')).toBeVisible();
    // Projekt má ve scéně stěny nad řezem červeně – v náhledu Projektu je červená, ve Studii ne.
    const html = (name: string) => page.getByTestId(`ds-preview-${name}`).innerHTML();
    expect((await html('Projekt')).toLowerCase()).toContain('#c00000');
    expect((await html('Studie')).toLowerCase()).not.toContain('#c00000');
    await page.getByTestId('ds-cell-wall.above-Studie').click();
    await page.getByTestId('ds-color').fill('#00aa00');
    expect(await item(page, 'Studie', 'wall.above')).toMatchObject({ color: '#00aa00', modified: true });
    expect((await html('Studie')).toLowerCase()).toContain('#00aa00');
    await expect(page.getByTestId('ds-why')).toContainText('styl Studie');
    // Obnovit ve všech stylech = jeden příkaz: Studie i Projekt bez barvy.
    await page.getByTestId('ds-reset-row').click();
    expect(await item(page, 'Studie', 'wall.above')).toMatchObject({ modified: false });
    expect(await item(page, 'Projekt', 'wall.above')).toMatchObject({ modified: false });
    expect((await html('Projekt')).toLowerCase()).not.toContain('#c00000');
  });

  test('návrh nastavení zobrazení 4: Podrobnosti jen ke čtení, Jednoduché skryje pera, řez v náhledu', async ({
    page,
  }) => {
    await open(page);
    await openDialog(page);
    await page.getByTestId('ds-group-Krov').click();
    await page.getByTestId('ds-mode-details').check();
    await expect(page.getByTestId('ds-cell-beam.axis-hrubá')).toContainText('skryto');
    await expect(page.getByTestId('ds-cell-beam.axis-jemná')).not.toContainText('skryto');
    await page.getByTestId('ds-cell-beam.axis-jemná').click();
    await expect(page.getByTestId('ds-visible')).toBeDisabled();
    await expect(page.getByTestId('ds-reset-cell')).toHaveCount(0);
    await expect(page.getByTestId('ds-preview-jemná').locator('svg')).toBeVisible();
    await page.getByTestId('ds-preview-kind-section').check();
    await expect(page.getByTestId('ds-preview-hrubá').locator('svg')).toBeVisible();
    await page.getByTestId('ds-mode-styles').check();
    await page.getByTestId('ds-cell-beam.axis-Projekt').click();
    await expect(page.getByTestId('ds-pen')).toBeVisible();
    await page.getByTestId('ds-look-simple').click();
    await expect(page.getByTestId('ds-pen')).toHaveCount(0);
    await expect(page.getByTestId('ds-cell-beam.axis-Projekt')).toHaveText(/^ano/);
  });

  test('návrh šablon a pohledů 3.3 / návrh 9: upraveno oproti stylu, vrátit k stylu, uložit jako nový styl', async ({
    page,
  }) => {
    await open(page);
    await openDialog(page);
    await page.getByTestId('ds-group-Okna').click();
    await page.getByTestId('ds-mode-view').check();
    await expect(page.getByTestId('ds-view-changed')).toHaveText('● upraveno oproti stylu (1)');
    await page.getByTestId('ds-col-more-Tento pohled').click();
    await page.getByTestId('ds-col-action-reset').click();
    await expect(page.getByTestId('ds-view-changed')).toHaveCount(0);
    await page.getByTestId('ds-mode-styles').check();
    await expect(page.getByTestId('ds-col-Studie')).toContainText('předloha: hrubá');
    page.once('dialog', (d) => d.accept('Studie pro tisk'));
    await page.getByTestId('ds-col-more-Studie').click();
    await page.getByTestId('ds-col-action-save-as').click();
    await expect(page.getByTestId('ds-col-Studie pro tisk')).toBeVisible();
  });

  test('návrh nastavení zobrazení 4: info box vybrané stěny ukáže položky s „proč“ a otevře okno na řádku', async ({
    page,
  }) => {
    await open(page);
    // Jižní stěna domu (osa y = 0) – klik doprostřed mezi okna.
    await clickAt(page, 4000, 0);
    const box = page.getByTestId('ib-draw-items');
    await expect(box).toBeVisible();
    await expect(box.getByTestId('ib-item-wall.refLine')).toContainText('patro');
    await box.getByTestId('ib-item-edit-wall.refLine').click();
    await expect(page.getByTestId('display-settings-dialog')).toBeVisible();
    await expect(page.getByTestId('ds-row-wall.refLine')).toBeVisible();
    await expect(page.getByTestId('ds-detail')).toContainText('Značka referenční čáry');
    await expect(page.getByTestId('ds-detail')).toContainText('Studie');
  });

  test('navrh-nastaveni-zobrazeni / NZ3: skupina Dveře – volba otevírání přímkou a úhel se zapíší do stylu', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto('./?ukazka=nz3-okna-dvere');
    await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
    await openDialog(page);
    await page.getByTestId('ds-group-Dveře').click();
    await page.getByTestId('ds-mode-styles').check();
    await page.getByTestId('ds-cell-door.planSwing-Projekt').click();
    await page.getByTestId('ds-option-swing').selectOption('line');
    await page.getByTestId('ds-option-angle').fill('60');
    await page.getByTestId('ds-option-angle').press('Enter');
    const row = (await item(page, 'Projekt', 'door.planSwing')) as unknown as {
      options: Record<string, { value: unknown }>;
    };
    expect(row.options.swing?.value).toBe('line');
    expect(row.options.angle?.value).toBe(60);
  });
});
