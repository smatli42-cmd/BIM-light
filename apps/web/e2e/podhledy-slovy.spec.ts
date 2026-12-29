// Popsat slovy (podhledy P11, maketa stav #ai) za přepínačem ?flags=podhledy-slovy s náhradou API: klíč z okna AI,
// věta z makety, tabulka Návrh, Vrátit a Nechat. Žádná síť ani skutečný klíč.
import { KEY, mockApi, type Turn } from './ai-mock.ts';
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

type Page = import('@playwright/test').Page;
const T = 'navrh-podhledy P11';
const SENTENCE =
  'Obývák s kuchyní. Po obvodu pás 50 cm s LED světlem na strop, nad linkou níž, aby se vešla digestoř, nad stolem ostrůvek, u oken kaslík na záclony.';

const open = async (page: Page, sample: string, width = 1366) => {
  await page.setViewportSize({ width, height: 768 });
  await page.goto(`./?ukazka=${sample}&flags=podhledy-slovy`);
  await page.waitForFunction(() => !!window.__bim);
};
const click = async (page: Page, x: number, y: number) => {
  const p = await px(page, x, y);
  await page.mouse.move(p.x, p.y);
  await page.mouse.click(p.x, p.y);
};
const ceilingId = (page: Page) => page.evaluate(() => Object.keys(window.__bim!.model().ceilings)[0] ?? '');
const levels = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().ceilings)[0]?.levels?.length ?? 0);

/** Klíč se zadá v okně AI, kam vede tlačítko stránky. */
async function key(page: Page) {
  await page.getByTestId('ceiling-words-setup').click();
  await page.getByTestId('ai-key-input').fill(KEY);
  await page.getByTestId('ai-key-save').click();
}

/** Co AI udělá s větou z makety: přečte okolí a pošle jeden popis. */
const design = (page: Page) =>
  mockApi(page, async (n): Promise<Turn> => {
    const id = await ceilingId(page);
    if (n % 3 === 1) return { tools: [{ name: 'ceiling_context', input: { ceilingId: id } }] };
    if (n % 3 === 0) return { text: 'Hotovo.' };
    const at = (x: number, y: number, width: number, depth: number) => ({
      ...{ center: { x, y }, width, depth, clearHeight: 2400 },
    });
    return {
      tools: [
        {
          name: 'ceiling_compose',
          input: {
            ...{ ceilingId: id, clearHeight: 2650, windows: 'curtain' },
            levels: [
              { kind: 'band', width: 500, clearHeight: 2500, edge: 'led' },
              { kind: 'drop', name: 'Sníženina nad linkou', ...at(1800, 4250, 3600, 1500) },
              { kind: 'island', name: 'Ostrůvek nad stolem', ...at(1900, 2300, 1800, 900) },
            ],
          },
        },
      ],
    };
  });

test(`${T}: věta z makety navrhne podhled, Vrátit ho odebere a Nechat nechá jako jeden krok Zpět`, async ({
  page,
}) => {
  const seen = await design(page);
  await open(page, 'podhledy-slovy');
  await page.getByTestId('tool-ceiling').click();
  await page.getByTestId('ceiling-preset-words').click();
  await click(page, 6000, 1500);
  await page.getByTestId('ceiling-words-text').fill(SENTENCE);
  await expect(page.getByTestId('ceiling-words-nokey')).toBeVisible();
  await key(page);
  await page.getByTestId('ceiling-words-go').click();
  const table = page.getByTestId('ceiling-words-design');
  await expect(table.locator('tr')).toHaveText([
    /Základní výška2.650\smm/,
    /Pás po obvodu 500\smm, LED kaslík2.500\smm/,
    /Sníženina nad linkou 3.600\s×\s1.5002.400\smm/,
    /Ostrůvek nad stolem 1.800\s×\s9002.400\smm/,
    /Záclonový kaslík u oken200\smm/,
  ]);
  await expect(page.locator('.windows.stacked')).toBeVisible();
  expect(JSON.stringify(seen.bodies[0]?.messages)).toContain('Obývák s kuchyní');

  await page.getByTestId('ceiling-words-drop').click();
  await expect(page.getByTestId('ceiling-words-go')).toBeVisible();
  await expect(page.getByTestId('ceiling-words-text')).toHaveValue(SENTENCE);
  expect(await levels(page)).toBe(0);

  await page.getByTestId('ceiling-words-go').click();
  await page.getByTestId('ceiling-words-keep').click();
  await expect(page.getByTestId('ceiling-add')).toBeVisible();
  expect(await levels(page)).toBe(3);
  await page.getByTestId('undo').click();
  expect(await levels(page)).toBe(0);
});

test(`${T}: dlaždice u nového podhledu založí rovný podhled a otevře stránku, Esc ji zavře`, async ({
  page,
}) => {
  await open(page, 'podhledy', 900);
  await page.getByTestId('tool-ceiling').click();
  await page.getByTestId('ceiling-preset-words').click();
  await click(page, 5000, 1500);
  await expect(page.getByTestId('ceiling-words')).toBeVisible();
  expect(await levels(page)).toBe(0);
  const wide = await page.getByTestId('ceiling-words').evaluate((e) => e.scrollWidth - e.clientWidth);
  expect(wide).toBe(0);
  await page.keyboard.press('Escape');
  await page.getByTestId('ceiling-add-words').click();
  await page.getByTestId('ceiling-words-back').click();
  await expect(page.getByTestId('ceiling-add')).toBeVisible();
});

test(`${T}: otevření jiného projektu běžící AI ukončí`, async ({ page }) => {
  let stopped = false;
  page.on('requestfailed', (r) => (stopped ||= r.method() === 'POST'));
  await mockApi(page, () => new Promise(() => undefined));
  await open(page, 'podhledy-slovy');
  await page.getByTestId('tool-ceiling').click();
  await page.getByTestId('ceiling-preset-words').click();
  await click(page, 6000, 1500);
  await page.getByTestId('ceiling-words-text').fill(SENTENCE);
  await key(page);
  await page.getByTestId('ceiling-words-go').click();
  await expect(page.getByTestId('ceiling-words-stop')).toBeVisible();
  await page.getByTestId('project-menu').click();
  await page.getByTestId('project-new').click();
  await page.getByTestId('new-project-create').click();
  await expect.poll(() => page.evaluate(() => Object.keys(window.__bim!.model().ceilings).length)).toBe(0);
  await expect.poll(() => stopped).toBe(true);
});

test(`${T}: bez přepínače dlaždice Popsat slovy není`, async ({ page }) => {
  await page.goto('./?ukazka=podhledy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tool-ceiling').click();
  await expect(page.getByTestId('ceiling-preset-band')).toBeVisible();
  await expect(page.getByTestId('ceiling-preset-words')).toHaveCount(0);
});
