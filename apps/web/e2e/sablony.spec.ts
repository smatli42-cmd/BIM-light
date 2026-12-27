// Prohlížečové testy: šablony projektu – etapa SP3 (návrh šablon a pohledů 4; scéna ?ukazka=sablona).
// Uložit jako šablonu → Nový ze šablony (výchozí nahoře, náhled) → nový projekt bez prvků se stylem a pohledy;
// Šablony…: přejmenovat, přepsat = verze 2, stažení a nahrání souboru, poškozený soubor nic nezmění.
import { expect, test, type Page } from './base.ts';
import { model } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w['showOpenFilePicker'];
    delete w['showSaveFilePicker'];
  });
  page.on('dialog', (d) => void d.accept());
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=sablona');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
});

async function menu(page: Page, item: string) {
  await page.getByTestId('project-menu').click();
  await page.getByTestId(item).click();
}

async function saveTemplate(page: Page, opts: { replace?: boolean; makeDefault?: boolean } = {}) {
  await menu(page, 'template-save-as');
  const dlg = page.getByTestId('save-template-dialog');
  if (!opts.replace) {
    await dlg.getByTestId('template-replace').selectOption('');
    await dlg.getByTestId('template-name').fill('Kancelář 2027');
  }
  if (opts.makeDefault) await dlg.getByTestId('template-default').check();
  await dlg.getByTestId('template-save').click();
  await expect(dlg).toBeHidden();
}

test.describe('navrh-sablony-pohledy / část 4: šablony projektu (SP3)', () => {
  test('navrh-sablony-pohledy / část 4.2: uložit vlastní šablonu, nový projekt z ní bez prvků', async ({
    page,
  }) => {
    await saveTemplate(page, { makeDefault: true });
    await expect(page.getByTestId('toast').last()).toContainText('Šablona „Kancelář 2027“ uložena (verze 1)');

    await menu(page, 'project-new');
    const dlg = page.getByTestId('new-project-dialog');
    const first = dlg.getByTestId('new-project-template').first();
    await expect(first).toContainText('Kancelář 2027');
    await expect(first).toContainText('výchozí');
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await expect(dlg.getByTestId('template-preview')).toContainText('Kancelář 1:50');
    await expect(dlg.getByTestId('template-preview')).toContainText('2.NP');
    await dlg.getByTestId('new-project-name').fill('Bytový dům Lipová');
    await dlg.getByTestId('new-project-create').click();

    await expect(page.getByTestId('project-title')).toHaveText('Bytový dům Lipová');
    const m = await model(page);
    expect(Object.keys(m.elements)).toHaveLength(0);
    expect(Object.values(m.display.styles).map((s) => s.name)).toContain('Kancelář 1:50');
    const folder = Object.values(m.viewFolders).find((f) => f.name === 'Půdorysy DPS');
    expect(folder?.items).toHaveLength(2);
    expect(m.project.templateRef).toMatchObject({ name: 'Kancelář 2027', version: 1 });

    // Projekt ze šablony: Uložit jako šablonu nabídne přepsat ji – verze 2.
    await saveTemplate(page, { replace: true });
    await expect(page.getByTestId('toast').last()).toContainText('(verze 2)');
  });

  test('navrh-sablony-pohledy / část 4.2–4.3: Šablony… – přejmenovat, stáhnout, nahrát, poškozený soubor', async ({
    page,
  }) => {
    await saveTemplate(page);
    await menu(page, 'templates');
    const dlg = page.getByTestId('templates-dialog');
    const mine = dlg.getByTestId('template-item').filter({ hasText: 'Kancelář 2027' });
    await mine.getByTestId('template-rename').click();
    await dlg.getByTestId('template-rename-input').fill('Kancelář 2028');
    await dlg.getByTestId('template-rename-input').press('Enter');
    const renamed = dlg.getByTestId('template-item').filter({ hasText: 'Kancelář 2028' });
    await expect(renamed).toContainText('verze 1');

    const download = page.waitForEvent('download');
    await renamed.getByTestId('template-download').click();
    const d = await download;
    expect(d.suggestedFilename()).toBe('Kancelář 2028.bimtpl');
    const file = test.info().outputPath('sablona.bimtpl');
    await d.saveAs(file);

    // Smazat a nahrát zpět ze souboru.
    await renamed.getByTestId('template-remove').click();
    await expect(dlg.getByTestId('template-item').filter({ hasText: 'Kancelář 2028' })).toHaveCount(0);
    let chooser = page.waitForEvent('filechooser');
    await dlg.getByTestId('template-upload').click();
    await (await chooser).setFiles(file);
    await expect(dlg.getByTestId('template-item').filter({ hasText: 'Kancelář 2028' })).toHaveCount(1);

    // Poškozený soubor: hláška, seznam beze změny.
    const bad = test.info().outputPath('rozbita.bimtpl');
    const { writeFileSync } = await import('node:fs');
    writeFileSync(bad, '{"format":"bim-light-template","id":"X","name":"Rozbitá","version":1,"project":5}');
    const count = await dlg.getByTestId('template-item').count();
    chooser = page.waitForEvent('filechooser');
    await dlg.getByTestId('template-upload').click();
    await (await chooser).setFiles(bad);
    await expect(page.getByTestId('toast').last()).toContainText('poškozená');
    await expect(dlg.getByTestId('template-item')).toHaveCount(count);
  });
});
