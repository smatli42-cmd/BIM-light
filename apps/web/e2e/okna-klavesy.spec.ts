// Klávesy a velikost oken (kontrola editorů 2026-12-29): každé okno se na 1366 × 768 i s největším písmem vejde
// celé, jde do něj psát bez spuštění zkratek výkresu a zavře ho Esc. Předmět výběru ve výkresu při tom zůstává.
import { expect, test, type Page } from './base.ts';
import { KINDS } from '../src/ui/type-editor/type-kinds.ts';
import { more, openFirstCabinet } from './nabytek-helpers.ts';
import { openLibraryWindow, openSection, openTypeEditor } from './panel-helpers.ts';
import { settingsPick, uiSize } from './rozhrani-helpers.ts';

const T = 'příručka-vzhledu 6 / kontrola editorů';

const file = (item: string) => async (page: Page) => {
  await page.getByTestId('project-menu').click();
  await page.getByTestId(item).click();
};
const setting = (id: string) => (page: Page) => settingsPick(page, id);

/** Okno: jméno, jeho testid a jak se otevře. */
const WINDOWS: readonly (readonly [string, string, (page: Page) => Promise<void>])[] = [
  ['Nový projekt', 'new-project-dialog', file('project-new')],
  ['Uložit jako šablonu', 'save-template-dialog', file('template-save-as')],
  ['Šablony', 'templates-dialog', file('templates')],
  ['Převzít nastavení', 'standards-dialog', file('standards-apply')],
  ['Uložit do šablony', 'standards-dialog', file('standards-save')],
  ['Zálohy projektu', 'backups-dialog', file('project-backups')],
  ['Export PDF', 'pdf-dialog', file('export-pdf')],
  ['Nastavení podlaží', 'storey-settings', setting('settings-storeys')],
  ['Nastavení kót', 'dim-settings-dialog', setting('settings-dimensions')],
  ['Nastavení zobrazení', 'display-settings-dialog', setting('settings-display')],
  ['Priority spojování', 'priorities-dialog', setting('settings-priorities')],
  ['Nastavení záloh', 'backup-settings', setting('settings-backups')],
  ['Editor typů', 'type-editor-dialog', openTypeEditor],
  ['Knihovna', 'library', (page) => openLibraryWindow(page, 'furniture')],
];

/** Tlačítka a pole okna, která jsou mimo obrazovku a nejde k nim dojet posuvníkem. */
const lost = (page: Page) =>
  page.evaluate(() => {
    const dlg = [...document.querySelectorAll('.dialog-back .dialog')].at(-1);
    if (!dlg) return ['okno není'];
    const out: string[] = [];
    const r = dlg.getBoundingClientRect();
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
      out.push(`okno ${[r.left, r.top, r.right, r.bottom].map(Math.round).join(' ')}`);
    for (const e of dlg.querySelectorAll('button, input, select, textarea')) {
      const b = e.getBoundingClientRect();
      if (
        b.width < 2 ||
        !(e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true })
      )
        continue;
      // Ořezává ho některý rodič, který neumí posouvat?
      for (let p = e.parentElement; p && dlg.contains(p); p = p.parentElement) {
        const s = getComputedStyle(p);
        const c = p.getBoundingClientRect();
        const x = b.right > c.right + 2 || b.left < c.left - 2;
        const y = b.bottom > c.bottom + 2 || b.top < c.top - 2;
        if (/auto|scroll/.test(s.overflowY) && y) break;
        if (/auto|scroll/.test(s.overflowX) && x) break;
        if ((x && s.overflowX !== 'visible') || (y && s.overflowY !== 'visible') || (p === dlg && (x || y))) {
          const name = e.getAttribute('data-testid') ?? e.getAttribute('aria-label') ?? e.textContent;
          out.push(`${name} v ${p.className}`);
          break;
        }
      }
    }
    return out;
  });

for (const size of ['medium', 'xlarge'])
  test(`${T}: na 1366 × 768 se každé okno vejde celé a zavře ho Esc (velikost ${size})`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('./?ukazka=dum');
    await page.waitForFunction(() => !!window.__bim);
    await uiSize(page, size);
    for (const [name, id, open] of WINDOWS) {
      await open(page);
      const dlg = page.getByTestId(id);
      await expect.soft(dlg, name).toBeVisible();
      await expect.soft.poll(() => lost(page), { message: name }).toEqual([]);
      await page.keyboard.press('Escape');
      await expect.soft(dlg, `${name}: Esc`).toHaveCount(0);
      if (await page.locator('.dialog-back').count()) await page.reload();
    }
  });

/** Okna, která se otevírají z výkresu nebo z palety, každé ve své ukázce. */
const FROM_DRAWING: readonly (readonly [string, string, string, (page: Page) => Promise<void>])[] = [
  ['Založit pod stěnami', 'zaklady-dum', 'under-walls', openUnderWalls],
  ['Vložit terén', 'nastroj-3d', 'terrain-dialog', (page) => page.getByTestId('tool-terrain').click()],
  ['Organizátor', 'paleta-c', 'organizer', openOrganizer],
  ['Přidat podklady', 'situace', 'add-dialog', (page) => openSite(page, 'site-add')],
  ['Ochrany a omezení', 'situace-omezeni', 'limits-dialog', (page) => openSite(page, 'limits-open')],
  ['Import DXF', 'znacky-dxf', 'dxf-import', openDxf],
];

/** Okno otevřené z pohledu situace; služby v síti se nevolají (všechny dotazy ven spadnou). */
async function openSite(page: Page, button: string) {
  await page.route(/\.(cuzk|npu|gov|vuv|geology|nature)\.(gov\.)?cz/, (route) => route.abort());
  await openSection(page, 'contents');
  await page.getByTestId('ct-views').click();
  await page.getByTestId('saved-view').first().click();
  await page.getByTestId(button).click();
}

async function openDxf(page: Page) {
  await openLibraryWindow(page, 'symbols');
  await page.getByTestId('lib-dxf-sample').click();
}

async function openUnderWalls(page: Page) {
  await page.getByTestId('pal-foundation').click();
  await page.getByTestId('tool-footing').click();
  await page.getByTestId('footing-under-walls').click();
}

async function openOrganizer(page: Page) {
  await openSection(page, 'contents');
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('open-organizer').click();
}

for (const [name, sample, id, open] of FROM_DRAWING)
  test(`${T}: ${name} – i s největším písmem se na 1366 × 768 vejde celé`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`./?ukazka=${sample}`);
    await page.waitForFunction(() => !!window.__bim);
    await uiSize(page, 'xlarge');
    await open(page);
    await expect(page.getByTestId(id)).toBeVisible();
    await expect.poll(() => lost(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId(id)).toHaveCount(0);
  });

test(`${T}: Import DXF – Enter v poli zapíše míru a okno nechá otevřené, Enter mimo pole importuje`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=znacky-dxf');
  await page.waitForFunction(() => !!window.__bim);
  await openDxf(page);
  const count = () => page.evaluate(() => Object.keys(window.__bim!.model().blocks).length);
  const before = await count();
  // Pole šířky má jen jedna značka.
  const marked = page.getByTestId('dxf-sources').locator('input:checked');
  while ((await marked.count()) > 1) await marked.last().click();
  const width = page.getByTestId('dxf-width');
  await width.fill('450');
  await width.press('Enter');
  await expect(page.getByTestId('dxf-size')).toContainText('450 ×');
  await expect(page.getByTestId('dxf-import')).toBeVisible();
  expect(await count()).toBe(before);
  await page.getByTestId('dxf-preview').click();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('dxf-import')).toHaveCount(0);
  expect(await count()).toBeGreaterThan(before);
});

const openSaveType = (page: Page) => more(page, 'cab-editor-more-save');

test(`${T}: Uložit do knihovny – Enter v názvu uloží jednou, Esc nic`, async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=atyp-a1');
  await page.waitForFunction(() => !!window.__bim);
  const types = () => page.evaluate(() => Object.keys(window.__bim!.model().cabinetTypes).length);
  const before = await types();
  await openFirstCabinet(page);
  await openSaveType(page);
  await page.getByTestId('cab-save-type-name').press('Escape');
  await expect(page.getByTestId('cab-save-type-name')).toHaveCount(0);
  expect(await types()).toBe(before);
  await openSaveType(page);
  await page.getByTestId('cab-save-type-name').fill('Zkušební kus');
  await page.getByTestId('cab-save-type-name').press('Enter');
  await expect(page.getByTestId('cab-save-type-name')).toHaveCount(0);
  expect(await types()).toBe(before + 1);
});

test(`${T}: Editor typů – každý druh a každá sekce se vejde na 1366 × 768 s největším písmem`, async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => !!window.__bim);
  await uiSize(page, 'xlarge');
  await openTypeEditor(page);
  for (const [kind] of KINDS) {
    const tab = page.getByTestId(`type-kind-${kind}`);
    if (!(await tab.isVisible())) await page.getByTestId('type-kind-more').click();
    await tab.click();
    const heads = page.getByTestId('type-editor-dialog').locator('.fp-fold-head');
    for (let i = 0; i < Math.max(1, await heads.count()); i++) {
      if (await heads.count()) {
        const head = heads.nth(i);
        if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
      }
      await expect.soft.poll(() => lost(page), { message: `${kind} – sekce ${i + 1}` }).toEqual([]);
    }
  }
});

test(`${T}: písmena a Delete v otevřeném okně nespustí nástroj ani nesmažou výběr`, async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => {
    const b = window.__bim!;
    b.pickOpenings([Object.keys(b.model().openings)[0]!]);
  });
  const state = () =>
    page.evaluate(() => {
      const b = window.__bim!;
      return [b.tool(), Object.keys(b.model().openings).length, JSON.stringify(b.selection())];
    });
  const before = await state();
  for (const [name, id, open] of WINDOWS) {
    await open(page);
    await expect(page.getByTestId(id), name).toBeVisible();
    // Bez pole i s kurzorem v prvním poli okna.
    for (const key of ['w', 'Shift+O', 'Delete']) await page.keyboard.press(key);
    const field = page
      .getByTestId(id)
      .locator('input[type="text"]:visible, input:not([type]):visible')
      .first();
    if (await field.count()) {
      await field.focus();
      await page.keyboard.type('wk');
      await page.keyboard.press('Escape');
    }
    expect.soft(await state(), name).toEqual(before);
    for (let i = 0; i < 3 && (await page.getByTestId(id).count()); i++) await page.keyboard.press('Escape');
    await expect(page.getByTestId(id), name).toHaveCount(0);
  }
});

test(`${T}: Nastavení krovu – Esc s rozdělanou změnou se zeptá, klik vedle nic nezahodí, Enter potvrdí`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=strechy&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const at = await page.evaluate(() => {
    const roofs = window.__bim!.query('roof.list', {}) as { id: string; edges: { kind: string }[] }[];
    return window.__bim3d!.hitOf(roofs.find((r) => r.edges.some((e) => e.kind === 'gable'))!.id);
  });
  await page.mouse.click(at!.x, at!.y);
  const frames = () => page.evaluate(() => Object.keys(window.__bim!.model().roofFrames ?? {}).length);
  const before = await frames();
  const dlg = page.getByTestId('frame-dialog');
  // Beze změny se neptá.
  await page.getByTestId('roof-frame-create').click();
  expect(await lost(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);
  await page.getByTestId('roof-frame-create').click();
  const field = dlg.locator('input:not([type="checkbox"])').first();
  await field.fill('850');
  await field.press('Tab');
  await page.mouse.click(5, 400);
  await expect(dlg).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('choice-dialog')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('choice-dialog')).toHaveCount(0);
  await expect(dlg).toBeVisible();
  await expect(field).toHaveValue('850');
  await page.keyboard.press('Escape');
  await page.getByTestId('choice-drop').click();
  await expect(dlg).toHaveCount(0);
  expect(await frames()).toBe(before);
  // Enter v poli jen zapíše míru (jako v panelu), mimo pole potvrdí okno.
  await page.getByTestId('roof-frame-create').click();
  await field.fill('850');
  await field.press('Enter');
  await expect(dlg).toBeVisible();
  await expect(field).toHaveValue('850');
  await dlg.focus();
  await page.keyboard.press('Enter');
  await expect(dlg).toHaveCount(0);
  await expect.poll(frames).toBe(before + 1);
});

test(`${T}: Uložit jako šablonu a Nový projekt – Enter v názvu potvrdí jednou, klik vedle nezavře`, async ({
  page,
}) => {
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => !!window.__bim);
  await file('template-save-as')(page);
  const save = page.getByTestId('save-template-dialog');
  await save.getByTestId('template-name').fill('Zkušební šablona');
  await page.mouse.click(5, 400);
  await expect(save).toBeVisible();
  await save.getByTestId('template-name').press('Enter');
  await expect(save).toHaveCount(0);
  await file('templates')(page);
  await expect(
    page.getByTestId('templates-dialog').getByText('Zkušební šablona', { exact: true }),
  ).toHaveCount(1);
  await page.keyboard.press('Escape');
  await file('project-new')(page);
  await page.getByTestId('new-project-name').fill('Dům Vzor');
  await page.getByTestId('new-project-name').press('Enter');
  await expect(page.getByTestId('new-project-dialog')).toHaveCount(0);
  await expect(page.getByTestId('project-title')).toContainText('Dům Vzor');
});
