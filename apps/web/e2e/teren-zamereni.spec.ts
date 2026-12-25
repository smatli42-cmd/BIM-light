// Prohlížečové testy zaměření geodeta (navrh-teren, etapa T1c): seznam bodů a výkres DXF v průvodci, okolí z falešného
// ČÚZK, body k vyřešení v okně i v info boxu. Data jsou vymyšlená, skutečné služby se nevolají.
import { hill } from '../src/ui/terrain/fake-cuzk.ts';
import { expect, test, type Page } from './base.ts';
import { fakeNet } from './teren-helpers.ts';

const OUT = process.env['SNIMKY'];
const SIZE = { width: 1366, height: 768 };
/** Snímek pro tabulku maketa × program; v CI se nedělá. */
const shot = async (page: Page, name: string) => {
  if (!OUT) return;
  await page.mouse.move(700, 60);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${name}.png` });
};

/** Seznam bodů na kopci falešného ČÚZK, o `up` metrů výš; první bod má výšku 0,00. */
function list(up = 0): string {
  const rows = Array.from({ length: 80 }, (_, i) => {
    const e = -741_520 + (i % 10) * 7 + ((i * 7) % 5) * 0.6;
    const n = -1_044_060 + Math.floor(i / 10) * 7 + ((i * 3) % 4) * 0.7;
    const z = i === 3 ? 0 : hill(e, n) + up + ((i % 5) - 2) * 0.03;
    return `00112${String(i + 1).padStart(4, '0')}  ${(-e).toFixed(2)}  ${(-n).toFixed(2)}  ${z.toFixed(2)}  ${i % 9 ? 'ter' : 'plot'}`;
  });
  return `${rows.join('\n')}\n`;
}

/** Bez systémového dialogu: výběr souboru jde náhradní cestou, kterou test ovládá. */
test.beforeEach(({ page }) =>
  page.addInitScript(() => delete (window as unknown as Record<string, unknown>)['showOpenFilePicker']),
);

async function openSurvey(page: Page) {
  await page.setViewportSize(SIZE);
  await page.goto('./?ukazka=nastroj-3d');
  await page.getByTestId('tool-terrain').click();
  await page.getByTestId('terrain-from-survey').click();
}

async function choose(page: Page, name: string, text: string, button = 'survey-choose') {
  const picker = page.waitForEvent('filechooser');
  await page.getByTestId(button).click();
  await (await picker).setFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
}

test('navrh-teren T1c 1, 3, 5: seznam bodů, okolí až po stisku, napojení a vložení jedním krokem', async ({
  page,
}) => {
  const asked = await fakeNet(page);
  await openSurvey(page);
  await shot(page, 'krok1');
  await choose(page, 'zamereni_2026.txt', list());
  await expect(page.getByTestId('survey-table')).toContainText('001120001');
  await expect(page.getByTestId('survey-used')).toHaveText('79');
  await expect(page.getByText('1 bod má výšku 0,00.')).toBeVisible();
  await shot(page, 'PR2-bez-okoli');
  expect(asked).toEqual([]);
  await page.getByTestId('survey-download').click();
  await expect(page.getByTestId('survey-around')).toHaveCount(0);
  expect(asked.length).toBeGreaterThan(0);
  await shot(page, 'PR2');

  await page.getByTestId('survey-next').click();
  await expect(page.getByTestId('survey-section')).toBeVisible();
  await expect(page.getByTestId('survey-border')).toBeVisible();
  await expect(page.getByTestId('survey-median')).toHaveText(/0,0\d m/);
  await shot(page, 'PR3');
  await page.getByTestId('survey-blend-off').click();
  await expect(page.getByTestId('survey-step')).toContainText('skok');
  await shot(page, 'PR3-schod');
  await page.getByTestId('survey-blend-on').click();
  await page.getByTestId('terrain-insert').click();
  await expect(page.getByTestId('terrain-dialog')).toHaveCount(0);
  await expect(page.getByTestId('terrain-source')).toHaveCount(2);
  await shot(page, 'info-box');
  await page.keyboard.press('Control+z');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.terrain() ?? null)).toBeNull();
});

test('navrh-teren T1c 6: soubor o 0,40 m výš hlásí Jadran a posun ho srovná', async ({ page }) => {
  await fakeNet(page);
  await openSurvey(page);
  await choose(page, 'jadran.txt', list(0.4));
  await page.getByTestId('survey-download').click();
  await page.getByTestId('survey-next').click();
  await expect(page.getByText('Nejspíš starý výškový systém Jadran.')).toBeVisible();
  await shot(page, 'PR3-jadran');
  await page.getByTestId('survey-shift-do').click();
  await expect(page.getByTestId('survey-median')).toHaveText(/0,0\d m/);
});

test('navrh-teren T1c 7, 8, 11: výkres DXF bez internetu, nejasné body čekají, v info boxu se dořeší', async ({
  page,
}) => {
  const asked = await fakeNet(page, { down: true });
  await page.setViewportSize(SIZE);
  await page.goto('./?ukazka=teren-zamereni-soubor');
  await page.getByTestId('tool-terrain').click();
  await page.getByTestId('terrain-add').click();
  await page.getByTestId('terrain-add-survey').click();
  await page.getByTestId('survey-sample').first().click();
  await expect(page.getByTestId('survey-offset')).toBeVisible();
  await shot(page, 'DX1');
  await page.getByTestId('survey-accept-moved').click();
  await expect(page.getByTestId('survey-moved')).toHaveText('0');

  await page.getByTestId('survey-tab-issues').click();
  await expect(page.getByTestId('survey-left')).toHaveText('4');
  await shot(page, 'DX2');
  await page.getByTestId('survey-tab-edges').click();
  await expect(page.getByTestId('edge-row').first()).toBeVisible();
  await page.getByTestId('survey-tab-cuzk').click();
  await expect(page.getByTestId('survey-hist')).toBeVisible();
  await shot(page, 'DX4');

  await page.getByTestId('survey-next').click();
  await expect(page.getByTestId('survey-waiting')).toContainText('4');
  await page.getByTestId('terrain-insert').click();
  await expect(page.getByTestId('terrain-dialog')).toHaveCount(0);
  await page.getByText('K vyřešení', { exact: true }).click();
  await expect(page.getByTestId('survey-issue')).toHaveCount(4);
  await page.getByTestId('survey-issue').first().click();
  await shot(page, 'info-vyresit');
  await page.getByTestId('survey-answer-exclude').first().click();
  await expect(page.getByTestId('survey-issue')).toHaveCount(3);
  expect(asked).toEqual([]);
});

test('navrh-teren T1c 12: v kresbě spojím bod s jeho výškou dvěma kliknutími', async ({ page }) => {
  await fakeNet(page);
  await page.setViewportSize(SIZE);
  await page.goto('./?ukazka=teren-zamereni-soubor');
  await page.getByTestId('tool-terrain').click();
  await page.getByTestId('terrain-add').click();
  await page.getByTestId('terrain-add-survey').click();
  await page.getByTestId('survey-sample').first().click();
  await page.getByTestId('survey-tab-issues').click();
  await page.getByTestId('survey-issue').filter({ hasText: 'bez výšky' }).first().click();
  await page.getByTestId('survey-join').click();
  // Vybraný bod je uprostřed na výšku a 17 % šířky vlevo; text souseda leží vpravo nahoře od jeho značky.
  const box = (await page.getByTestId('survey-drawing').boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.33, box.y + box.height / 2);
  await expect(page.getByText('Teď klikni na jeho výšku.')).toBeVisible();
  await page.mouse.click(box.x + box.width * 0.33 + 215, box.y + box.height / 2 - 45);
  await expect(page.getByText('Teď klikni na jeho výšku.')).toHaveCount(0);
  await expect(page.getByTestId('survey-issue').filter({ hasText: '✓' })).toHaveCount(1);
});

test('navrh-teren 3.2: výkres s kódy – body na střeše vynechané, vrátit jedním stiskem, hrany z kódů nabídnuté', async ({
  page,
}) => {
  await fakeNet(page, { down: true });
  await page.setViewportSize(SIZE);
  await page.goto('./?ukazka=teren-zamereni-soubor');
  await page.getByTestId('tool-terrain').click();
  await page.getByTestId('terrain-add').click();
  await page.getByTestId('terrain-add-survey').click();
  await page.getByTestId('survey-sample').nth(3).click();
  await expect(page.getByTestId('survey-building')).toHaveText('Na stavbě: 10 bodů');
  await expect(page.getByTestId('survey-out')).toHaveText('10');
  await expect(page.getByTestId('survey-open')).toHaveText('0');
  await shot(page, 'kody');
  await page.getByTestId('survey-building-switch').click();
  await expect(page.getByTestId('survey-open')).toHaveText('10 bodů');
  await page.getByTestId('survey-building-switch').click();
  await expect(page.getByTestId('survey-out')).toHaveText('10');
  await page.getByTestId('survey-edge-join').click();
  await expect(page.getByTestId('survey-edge-offer')).toHaveCount(0);
  await page.getByTestId('survey-tab-edges').click();
  await expect(page.getByTestId('edge-row')).toHaveCount(3);
  await shot(page, 'kody-hrany');
});
