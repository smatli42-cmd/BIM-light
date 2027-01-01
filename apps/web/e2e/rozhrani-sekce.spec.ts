// Pravý panel se šesti sekcemi (revize rozhraní R6, docs/STAV-pravy-panel.md): vyjíždí na
// malém okně, stojí vedle na velkém, Knihovna místo šesti ikon.
import { expect, test, type Page } from './base.ts';
import { px } from './helpers.ts';

const T = 'STAV-pravy-panel';
const SMALL = { width: 1366, height: 768 };
const LARGE = { width: 1920, height: 1000 };

async function start(page: Page, query: string, size = SMALL) {
  await page.setViewportSize(size);
  await page.goto(`./?${query}`);
  await page.waitForFunction(() => !!window.__bim);
}

const canvasWidth = async (page: Page) => (await page.getByTestId('drawing-canvas').boundingBox())!.width;
/** Klik do výkresu vlevo, kam vysunutý panel nesahá. */
async function clickDrawing(page: Page) {
  const b = (await page.getByTestId('drawing-canvas').boundingBox())!;
  await page.mouse.click(b.x + 40, b.y + b.height - 40);
}

test(`${T} 1, 7: lekce jsou v Nápovědě místo tlačítka ? a materiály v Knihovně místo vlastní ikony`, async ({
  page,
}) => {
  await start(page, 'ukazka=dum');
  await expect(page.getByTestId('lessons-open')).toHaveCount(0);
  await page.getByTestId('tab-help').click();
  await expect(page.getByTestId('lesson-environment')).toBeVisible();
  await page.getByTestId('tab-library').click();
  await page.getByTestId('tab-materials').click();
  await expect(page.getByTestId('material-row').first()).toBeVisible();
});

test(`${T} 1, 3: šest sekcí; na malém okně panel vyjede přes výkres a zavře ho klik do výkresu`, async ({
  page,
}) => {
  await start(page, `ukazka=dum`);
  await expect(page.locator('.sections .sd-tab')).toHaveText([
    'Obsah',
    'Vrstvy',
    'Knihovna',
    'Údaje',
    'AI',
    'Nápověda',
  ]);
  const panel = page.getByTestId('panel');
  await expect(panel).toHaveCount(0);
  const width = await canvasWidth(page);
  await page.getByTestId('tab-layers').click();
  await expect(panel).toBeVisible();
  expect(await canvasWidth(page)).toBe(width);
  await clickDrawing(page);
  await expect(panel).toHaveCount(0);
  await page.getByTestId('tab-layers').click();
  await page.getByTestId('tab-layers').click();
  await expect(panel).toHaveCount(0);
});

test(`${T} 3: otevření pohledu z Obsahu vysunutý panel zavře`, async ({ page }) => {
  await start(page, `ukazka=dum`);
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('panel').getByText('2.NP', { exact: true }).click();
  await expect(page.getByTestId('panel')).toHaveCount(0);
});

// Maketa R6 („go“): klik na řádek pohledu vysunutý panel schová vždy, i když je pohled už v okně.
for (const [what, tab, row] of [
  ['výkaz', 'ct-project', 'open-schedule-Výkaz stěn'],
  ['půdorys', 'ct-project', 'open-storey-1.NP'],
] as const)
  test(`${T} 3: ${what} z Obsahu vysunutý panel zavře, i když už je otevřený`, async ({ page }) => {
    await start(page, `ukazka=dum`);
    const panel = page.getByTestId('panel');
    for (let i = 0; i < 2; i++) {
      await page.getByTestId('tab-contents').click();
      await page.getByTestId(tab).click();
      await page.getByTestId(row).click();
      await expect(panel).toHaveCount(0);
    }
    // Dvojklik na otevřený pohled dál přejmenovává: panel počká na dopsání názvu.
    await page.getByTestId('tab-contents').click();
    await page.getByTestId(row).dblclick();
    await expect(page.getByTestId('cl-rename-input')).toBeFocused();
    await page.waitForTimeout(700);
    await expect(panel).toBeVisible();
  });

test(`${T} 3: výkres z Obsahu vysunutý panel zavře, i když už je otevřený`, async ({ page }) => {
  await start(page, `ukazka=dum`);
  await page.evaluate(() => window.__bim!.run('sheet.create', { folderId: null }));
  for (let i = 0; i < 2; i++) {
    await page.getByTestId('tab-contents').click();
    await page.getByTestId('ct-sheets').click();
    await page.getByTestId('panel').locator('[data-testid^="sheet-row-"]').first().click();
    await expect(page.getByTestId('panel')).toHaveCount(0);
  }
});

test(`${T} 4, 5: vedle výkresu se výkres zúží, klik do něj panel nezavře a volba přežije načtení`, async ({
  page,
}) => {
  await start(page, `ukazka=dum`);
  const width = await canvasWidth(page);
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('panel-pin').click();
  await expect.poll(() => canvasWidth(page)).toBeLessThan(width - 200);
  await clickDrawing(page);
  await expect(page.getByTestId('panel')).toBeVisible();
  await page.reload();
  await page.waitForFunction(() => !!window.__bim);
  await expect(page.getByTestId('panel')).toHaveAttribute('data-over', 'false');
  await page.getByTestId('settings-open').click();
  await expect(page.getByTestId('settings-panel-beside')).toHaveAttribute('aria-pressed', 'true');
  page.once('dialog', (d) => void d.accept());
  await page.getByTestId('settings-reset-ui').click();
  await expect(page.getByTestId('panel')).toHaveAttribute('data-over', 'true');
});

test(`${T} 4, 5: klik do výkresu hned po „Nechat vedle výkresu“ panel nezavře`, async ({ page }) => {
  await start(page, `ukazka=dum`);
  await page.getByTestId('tab-contents').click();
  // Stisk ve výkresu přesně ve chvíli, kdy panel přejde vedle výkresu.
  await page.evaluate(() => {
    const panel = document.querySelector('[data-testid="panel"]')!;
    new MutationObserver((_, watch) => {
      watch.disconnect();
      const canvas = document.querySelector('[data-testid="drawing-canvas"]')!;
      canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      document.body.dataset['pressed'] = 'true';
    }).observe(panel, { attributes: true, attributeFilter: ['data-over'] });
  });
  await page.getByTestId('panel-pin').click();
  await expect(page.locator('body')).toHaveAttribute('data-pressed', 'true');
  await expect(page.getByTestId('panel')).toHaveAttribute('data-over', 'false');
});

test(`${T} 4: velké okno má panel vedle výkresu od startu a bez tlačítka na přepnutí`, async ({ page }) => {
  await start(page, `ukazka=dum`, LARGE);
  await expect(page.getByTestId('panel')).toHaveAttribute('data-over', 'false');
  await expect(page.getByTestId('panel-pin')).toHaveCount(0);
  await clickDrawing(page);
  await expect(page.getByTestId('panel')).toBeVisible();
});

test(`${T} 7: první úprava vrstvy neposune seznam a × Zrušit úpravy je pod ním`, async ({ page }) => {
  await start(page, `ukazka=dum`);
  await page.getByTestId('tab-layers').click();
  const eye = page.getByTestId('layer-Okna').getByTestId('layer-state-hidden');
  const before = (await eye.boundingBox())!.y;
  await eye.click();
  await expect(page.getByTestId('layers-reset')).toBeVisible();
  expect((await eye.boundingBox())!.y).toBe(before);
  await page.getByTestId('layers-reset').click();
  await expect(page.getByTestId('layers-reset')).toHaveCount(0);
});

test(`${T} 2: hledání v Knihovně najde typ a klik ho otevře v Editoru typů`, async ({ page }) => {
  await start(page, `ukazka=dum`);
  await page.getByTestId('tab-library').click();
  await page.getByTestId('library-search').fill('pricka 125');
  await page.locator('[data-testid^=library-type-]').first().click();
  await expect(page.getByTestId('type-editor-dialog')).toContainText('Příčka 125');
});

test(`${T} 7: symbol z Knihovny – klik na kurzor a do výkresu, tažení vloží puštěním`, async ({ page }) => {
  await start(page, `ukazka=znacky`);
  await page.evaluate(() => window.__bim!.setView(0.03, 200, 500));
  const count = () => page.evaluate(() => Object.keys(window.__bim!.model().symbols).length);
  const before = await count();
  await page.getByTestId('tab-library').click();
  await page.getByTestId('tab-library2d').click();
  const row = page.locator('[data-testid^=library2d-item-]', { hasText: 'Keř' }).first();
  await row.click();
  const at = await px(page, 3000, 3000);
  await page.mouse.move(at.x, at.y, { steps: 5 });
  await expect(page.getByTestId('panel')).toHaveCount(0);
  await page.mouse.click(at.x, at.y);
  await page.mouse.click(at.x + 80, at.y);
  expect(await count()).toBe(before + 1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await page.getByTestId('tab-library').click();
  await row.hover();
  await page.mouse.down();
  await page.mouse.move(at.x + 60, at.y + 60, { steps: 6 });
  await page.mouse.up();
  expect(await count()).toBe(before + 2);
});

test(`${T} 7: šablona nábytku z Knihovny se vloží a otevře v editoru`, async ({ page }) => {
  await start(page, `ukazka=dum`);
  await page.getByTestId('tab-library').click();
  await page.getByTestId('tab-furniture').click();
  await page.getByTestId('library-search').fill('šatní skříň');
  await page.locator('[data-testid^=library-template-]').first().click();
  await expect(page.getByTestId('cab-editor-props')).toBeVisible();
});

test(`${T} 7: povrch z Knihovny jde přetáhnout na plochu ve 3D`, async ({ page }) => {
  await start(page, `ukazka=knihovna-materialu&3d`, LARGE);
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  await page.getByTestId('tab-library').click();
  await page.getByTestId('tab-appearances').click();
  await page.getByTestId('library-search').fill('cihla červená');
  const at = await page.evaluate(() => {
    for (const id of window.__bim3d!.elements())
      for (const f of window.__bim!.query('surface.faces', { elementId: id }) as {
        key: string;
        appearanceId: string | null;
      }[]) {
        const p = f.appearanceId === 'povrch.cihla-cervena' ? null : window.__bim3d!.faceHitOf(id, f.key);
        if (p && p.count > 50) return { ...p, id, key: f.key };
      }
    return null;
  });
  expect(at).not.toBeNull();
  await page.getByTestId('appearance-povrch.cihla-cervena').hover();
  await page.mouse.down();
  await page.mouse.move(at!.x - 20, at!.y - 20, { steps: 5 });
  await page.mouse.move(at!.x, at!.y, { steps: 5 });
  await expect(page.getByTestId('view3d-drop-label')).toContainText('cihla červená');
  await page.mouse.up();
  const face = await page.evaluate(
    ([id, key]) =>
      (
        window.__bim!.query('surface.faces', { elementId: id }) as { key: string; appearanceId: string }[]
      ).find((f) => f.key === key),
    [at!.id, at!.key] as const,
  );
  expect(face?.appearanceId).toBe('povrch.cihla-cervena');
});

test(`${T} 6: návod v AI a O projektu otevřou správnou sekci`, async ({ page }) => {
  await start(page, `ukazka=dum`);
  await page.getByTestId('tab-ai').click();
  await page
    .getByTestId('panel')
    .getByRole('link', { name: /Jak získat klíč/ })
    .click();
  await expect(page.getByTestId('tab-help')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-about').click();
  await expect(page.getByTestId('tab-info')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('panel')).toContainText('Název projektu');
});

test(`${T} 7: lekce Prostředí aplikace se spustí z Nápovědy a má osm kroků`, async ({ page }) => {
  await start(page, `ukazka=dum`);
  await expect(page.getByTestId('lessons-open')).toHaveCount(0);
  await page.getByTestId('tab-help').click();
  await page.getByTestId('lesson-environment').click();
  const bubble = page.getByTestId('lesson-bubble');
  await expect(bubble).toContainText('krok 1 / 8');
  for (let i = 0; i < 7; i++) {
    await page.getByTestId('lesson-next').click();
    await expect(bubble).toContainText(`krok ${i + 2} / 8`);
    // Kroky o pravém panelu: rámeček kolem otevřeného panelu a kolem lišty.
    if (i >= 5) await expect(page.getByTestId('lesson-frame')).toBeVisible();
  }
  await page.getByTestId('lesson-next').click();
  await expect(bubble).toHaveCount(0);
});

test(`${T} 7: nový pohled z okna drží vysunutý panel, dokud se nepřepíše jeho název`, async ({ page }) => {
  await start(page, `ukazka=dum`);
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('ct-views').click();
  await page.getByTestId('view-new').click();
  await page.getByTestId('view-new-from-window').click();
  const field = page.getByTestId('cl-rename-input');
  await expect(field).toBeFocused();
  // Déle, než panel po otevření pohledu čeká se zavřením (0,4 s).
  await page.waitForTimeout(700);
  await field.fill('Pracovní půdorys');
  await clickDrawing(page);
  await expect(page.getByTestId('panel')).toHaveCount(0);
  const names = await page.evaluate(() =>
    Object.values(window.__bim!.model().views).map((v) => (v as { name: string }).name),
  );
  expect(names).toContain('Pracovní půdorys');
});

test(`${T} 7: rozepsaný údaj projektu se klikem do výkresu zapíše`, async ({ page }) => {
  await start(page, `ukazka=dum`);
  await page.getByTestId('tab-info').click();
  await page.getByTestId('pi-projectName').fill('Dům Vzor');
  await clickDrawing(page);
  await expect(page.getByTestId('panel')).toHaveCount(0);
  await page.getByTestId('tab-info').click();
  await expect(page.getByTestId('pi-projectName')).toHaveValue('Dům Vzor');
});

test(`${T} 7: dvojklik na symbol otevře Editor 2D a nenechá symbol na kurzoru`, async ({ page }) => {
  await start(page, `ukazka=znacky`);
  await page.getByTestId('tab-library').click();
  await page.getByTestId('tab-library2d').click();
  await page.locator('[data-testid^=library2d-item-]', { hasText: 'Keř' }).first().dblclick();
  await expect(page.getByTestId('editor2d')).toBeVisible();
  expect(await page.evaluate(() => window.__bim!.tool())).toBe('select');
});
