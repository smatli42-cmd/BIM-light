// Prohlížečový test: revize rozhraní R2 + R4 (dřív za přepínačem rozhrani-lista, zapnuto natrvalo) – horní lišta, záložky otevřených
// pohledů přes celé okno, záhlaví pohledu bez navíc voleb a řádek příkazů s popisky.
import { expect, test, type Page } from './base.ts';
import { panelBeside } from './panel-helpers.ts';

const T = 'navrh-revize-rozhrani / R2 + R4';

const OPEN = [
  'open-section-Řez A',
  'open-section-Řez B',
  'open-section-Řez C',
  'open-section-Řez D – schodiště',
  'open-section-Řez E – detail nástupu',
  'open-section-Řez F – detail výstupu',
  'open-section-Příčná vazba',
  'open-section-Jižní',
  'open-section-Východní',
  'open-storey-2.NP',
  'open-storey-1.PP',
];

async function start(page: Page) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await panelBeside(page);
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => !!window.__bim);
}

/** Lišta se nepřelévá: obsah je nejvýš tak široký jako lišta sama. */
async function fits(page: Page, testid: string) {
  const [scroll, client] = await page
    .getByTestId(testid)
    .evaluate((e) => [e.scrollWidth, e.clientWidth] as const);
  expect(scroll, testid).toBeLessThanOrEqual(client + 1);
}

test(`${T}: 12 záložek – každá jeden rámeček s ×, otevřená jasně označená, zbytek v seznamu`, async ({
  page,
}) => {
  await start(page);
  for (const id of OPEN) await page.getByTestId(id).click();
  const tabs = page.locator('.lt-tab');
  const n = await tabs.count();
  expect(n).toBeGreaterThanOrEqual(6);
  for (let i = 0; i < n; i++) {
    const t = tabs.nth(i);
    await expect(t.getByRole('tab')).toHaveCount(1);
    await expect(t.locator('.lt-x')).toHaveCount(1);
    // Čitelný název: buď se vejde celý, nebo záložka drží nejmenší šířku (~10 znaků) a zbytek je v bublině.
    const [cut, w] = await t.evaluate((e) => {
      const span = e.querySelector('.lt-name') ?? e;
      return [span.scrollWidth > span.clientWidth, e.getBoundingClientRect().width] as const;
    });
    if (cut) expect(w).toBeGreaterThanOrEqual(120);
  }
  await expect(page.locator('.lt-tab.on')).toHaveCount(1);
  await expect(page.locator('.lt-tab.on')).toContainText('1.PP');
  await fits(page, 'tab-strip');
  // Všechny záložky (i ty, co se nevešly) jsou v seznamu a jdou otevřít.
  await page.getByTestId('tabs-all').click();
  await expect(page.locator('[data-testid^="tabs-all-"]')).toHaveCount(12);
  await page.getByTestId('tabs-all-Řez A').click();
  await expect(page.locator('.lt-tab.on')).toContainText('Řez A');
});

test(`${T}: šířku dostává záložka, ne okno – krátký název se nezkrátí, zkracují se nejdřív nejdelší`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => !!window.__bim);
  // Písmo vykreslené o kus šíř, než ho změří plátno (jiné písmo / škálování Windows u uživatele, snímek 11).
  await page.addStyleTag({ content: '.lt-name { letter-spacing: 0.08em; }' });
  for (const id of OPEN.slice(0, 7)) await page.getByTestId(id).click();
  await page.getByTestId('open-storey-2.NP').click();
  await page.getByTestId('open-storey-1.PP').click();
  await page.getByTestId('tab-Řez D – schodiště').click();
  const info = await page.locator('.lt-tab').evaluateAll((els) =>
    els.map((e) => {
      const span = e.querySelector('.lt-name')!;
      return { name: span.textContent ?? '', cut: span.scrollWidth > span.clientWidth + 0.5 };
    }),
  );
  expect(info.length).toBeGreaterThanOrEqual(10);
  for (const t of info) {
    if (t.name.length <= 6) expect(t.cut, `krátký název ${t.name}`).toBe(false);
    // Je-li zkrácená tahle, musí být zkrácené i všechny delší.
    if (t.cut) for (const o of info) if (o.name.length > t.name.length + 2) expect(o.cut, o.name).toBe(true);
  }
});

test(`${T}: záhlaví pohledu odpadá (plné praporky, druhý přepínač stylu, Okótovat…), měřítko v liště záložek`, async ({
  page,
}) => {
  await start(page);
  await expect(page.locator('.window-head')).toHaveCount(0);
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.locator('.window-head')).toHaveCount(0);
  for (const id of ['section-level-filled', 'section-level-add', 'section-style'])
    await expect(page.getByTestId(id)).toHaveCount(0);
  // Měřítko okna je v liště záložek.
  await expect(page.getByTestId('section-scale')).toBeVisible();
});

test(`${T}: horní lišta – sada zobrazení přepne styl okna, nastavení v jedné nabídce`, async ({ page }) => {
  await start(page);
  await page.getByTestId('set-open').click();
  await page.getByTestId('style-Projekt').click();
  await expect(page.getByTestId('set-open')).toContainText('Projekt');
  await page.getByTestId('settings-open').click();
  for (const id of ['settings-storeys', 'theme-toggle', 'paper-toggle', 'ui-size-large'])
    await expect(page.getByTestId(id)).toBeVisible();
});

test(`${T}: řádek příkazů s popisky – bez výběru šedne Přesunout, nástroj jde zapnout, nabídka ▾`, async ({
  page,
}) => {
  await start(page);
  // Přesunout ▾ jde otevřít i bez výběru kvůli položce Celý dům (návrhy 30. 12., B2).
  await expect(page.getByTestId('cmd-copy')).toBeDisabled();
  await expect(page.getByTestId('cmd-move')).toContainText('Přesunout');
  await page.getByTestId('cmd-move').click();
  await expect(page.getByTestId('cmd-item-move')).toBeDisabled();
  await expect(page.getByTestId('cmd-item-house-move')).toBeEnabled();
  await page.keyboard.press('Escape');
  // Úpravy 2D kresby si vybírají samy (pokyn uživatele 2026-12-15): Otočit ▾ › Otočit podle úsečky jde i bez výběru.
  await page.getByTestId('cmd-rotate').click();
  await expect(page.getByTestId('cmd-item-rotate')).toBeDisabled();
  await expect(page.getByTestId('cmd-item-draftRotate')).toBeEnabled();
  await page.keyboard.press('Escape');
  await page.getByTestId('cmd-align').click();
  expect(await page.evaluate(() => window.__bim!.tool())).toBe('align');
  // Nabídka ▾ se nesmí oříznout řádkem: položka musí jít kliknout (kontrola rozdílu R2 + R4).
  await page.getByTestId('cmd-extend').click();
  await page.getByTestId('cmd-item-trimElement').click({ timeout: 3000 });
  expect(await page.evaluate(() => window.__bim!.tool())).toBe('trimElement');
  // Panel Najít se otevře pod řádkem příkazů.
  await page.getByTestId('find-open').click();
  const row = (await page.getByTestId('commandbar').boundingBox())!;
  const panel = (await page.locator('.find-panel').boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(row.y + row.height - 2);
  await fits(page, 'commandbar');
});

test(`${T}: 1366 px i s velikostí rozhraní Velké se horní lišta, příkazy ani záložky nepřelévají`, async ({
  page,
}) => {
  await start(page);
  for (const id of OPEN.slice(0, 6)) await page.getByTestId(id).click();
  await page.getByTestId('settings-open').click();
  await page.getByTestId('ui-size-large').click();
  for (const id of ['appbar', 'commandbar', 'tab-strip']) await fits(page, id);
  await expect(page.locator('.lt-tab.on')).toHaveCount(1);
});
