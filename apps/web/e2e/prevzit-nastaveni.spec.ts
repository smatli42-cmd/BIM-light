// Prohlížečové testy: Převzít nastavení a Uložit do šablony – etapa SP4 (návrh šablon a pohledů 5; scéna
// ?ukazka=prevzit). Dialog ukáže stav položek proti cíli, převzetí je jeden krok Zpět a nemění prvky; obráceně
// jde vybraná položka do šablony jako nová verze a projekt ze starší verze dostane „šablona má změny“.
import { expect, test, type Page } from './base.ts';
import { model, run } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=prevzit');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
});

async function menu(page: Page, item: string) {
  await page.getByTestId('project-menu').click();
  await page.getByTestId(item).click();
}

const mark = async (page: Page) =>
  Object.values((await model(page)).wallTypes).find((t) => t.name === 'Zdivo 300')?.mark;

async function hatchScale(page: Page, name = 'Projekt') {
  const m = await model(page);
  return Object.values(m.display.styles).find((s) => s.name === name)?.hatchScale;
}

async function setHatchScale(page: Page, value: number) {
  const m = await model(page);
  const styleId = Object.values(m.display.styles).find((s) => s.name === 'Projekt')?.id;
  await run(page, 'style.setHatchScale', { styleId, hatchScale: value });
}

test.describe('navrh-sablony-pohledy / část 5: převzít nastavení (SP4)', () => {
  test('navrh-sablony-pohledy / část 5.1: dialog – stav položek, režim po částech, ⚠ u typu, jeden krok Zpět', async ({
    page,
  }) => {
    const before = await model(page);
    await menu(page, 'standards-apply');
    const dlg = page.getByTestId('standards-dialog');
    await dlg.getByTestId('standards-source').selectOption('t:builtin-dum');
    await expect(dlg.getByTestId('standards-summary')).toContainText('Není vybráno nic');
    await expect(dlg.getByTestId('standards-confirm')).toBeDisabled();

    // Styl Projekt se liší (šrafa ×2) – ve výchozím režimu se přepíše.
    await dlg.getByTestId('standards-check-styles').check();
    const styles = dlg.getByTestId('standards-part-styles');
    await expect(styles.getByTestId('standards-item').filter({ hasText: 'Projekt' }).first()).toContainText(
      'přepíše se',
    );

    // Typy jsou výchozí „jen nové“: Zdivo 300 zůstane; režim „přepsat“ ohlásí ⚠ a počet prvků.
    await dlg.getByTestId('standards-check-wallTypes').check();
    const types = dlg.getByTestId('standards-part-wallTypes');
    const zdivo = types.getByTestId('standards-item').filter({ hasText: 'Zdivo 300' });
    await expect(zdivo).toContainText('zůstane');
    await dlg.getByTestId('standards-mode-wallTypes').selectOption('overwrite');
    await expect(zdivo).toContainText('⚠');
    await expect(dlg.getByTestId('standards-summary')).toContainText('změní 4 prvky');

    await dlg.getByTestId('standards-confirm').click();
    await expect(dlg).toBeHidden();
    await expect(page.getByTestId('toast').last()).toContainText('Nastavení převzato');
    expect(await mark(page)).toBe('S1');
    expect(await hatchScale(page)).toBe(1);
    const after = await model(page);
    expect(after.elements).toEqual(before.elements);
    expect(Object.values(after.display.styles).map((s) => s.name)).toContain('Pro statika');

    // Celé převzetí = jeden krok Zpět.
    await page.getByTestId('undo').click();
    expect(await model(page)).toEqual(before);
  });

  test('navrh-sablony-pohledy / část 5.2–5.3: Uložit do šablony = nová verze; starší projekt vidí změny šablony', async ({
    page,
  }) => {
    // Šablona z ukázky a nový projekt z ní (verze 1).
    await menu(page, 'template-save-as');
    const save = page.getByTestId('save-template-dialog');
    await save.getByTestId('template-name').fill('Ateliér 2027');
    await save.getByTestId('template-default').check();
    await save.getByTestId('template-save').click();
    await expect(save).toBeHidden();
    await menu(page, 'project-new');
    const fresh = page.getByTestId('new-project-dialog');
    await fresh.getByTestId('new-project-name').fill('Vila Na Stráni');
    await fresh.getByTestId('new-project-create').click();
    await expect(page.getByTestId('project-title')).toHaveText('Vila Na Stráni');
    expect((await model(page)).project.templateRef).toMatchObject({ name: 'Ateliér 2027', version: 1 });

    // Projekt změní styl a uloží jen ten do šablony: verze 2, projekt zná její nový stav.
    await setHatchScale(page, 1.5);
    await menu(page, 'standards-save');
    const dlg = page.getByTestId('standards-dialog');
    await dlg.getByTestId('standards-pick-changes').click();
    const projekt = dlg.getByTestId('standards-item').filter({ hasText: 'Projekt' }).first();
    await expect(projekt).toContainText('přepíše se');
    await expect(dlg.getByTestId('standards-summary')).toContainText('Přepíše se 1');
    await dlg.getByTestId('standards-confirm').click();
    await expect(dlg).toBeHidden();
    await expect(page.getByTestId('toast').last()).toContainText(
      'uloženo do šablony „Ateliér 2027“ (verze 2)',
    );
    expect((await model(page)).project.templateRef).toMatchObject({ version: 2 });

    // Zpět na stav „projekt z verze 1“: nabídka i dialog hlásí změny šablony a předvyberou jen je.
    await page.getByTestId('undo').click();
    await page.getByTestId('undo').click();
    expect(await hatchScale(page)).toBe(2);
    expect((await model(page)).project.templateRef).toMatchObject({ version: 1 });
    await page.getByTestId('project-menu').click();
    await expect(page.getByTestId('standards-apply')).toContainText('šablona má změny od verze 1');
    await page.getByTestId('standards-apply').click();
    await expect(dlg.getByTestId('standards-news')).toContainText('Šablona má změny od verze 1');
    await expect(dlg.getByTestId('standards-summary')).toContainText('Přepíše se 1');
    await dlg.getByTestId('standards-confirm').click();
    await expect(dlg).toBeHidden();
    expect(await hatchScale(page)).toBe(1.5);
    expect((await model(page)).project.templateRef).toMatchObject({ version: 2 });
  });
});
