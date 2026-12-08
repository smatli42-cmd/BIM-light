// Prohlížečové testy etapy K6 (navrh-schodiste-ai-2 část 6 – okno AI v aplikaci): klíč, zadání slovy, náhled
// dávky, Potvrdit = jeden krok Zpět, Zahodit, srozumitelné chyby. API Claude je nahrazené (page.route) – žádné
// klíče ani síť; běží skutečné SDK v prohlížeči. Data vymyšlená (scéna schodiste-ai-okno).
import { expect, test } from './base.ts';
import { ask, KEY, mockApi, stairCount, start } from './ai-mock.ts';

const N = 'navrh-schodiste-ai-2 K6';

test(`${N}: zadání slovy → náhled (projekt beze změny) → Potvrdit = jeden krok Zpět`, async ({ page }) => {
  let storeyId = '';
  const seen = await mockApi(page, (n) =>
    n === 1
      ? {
          text: 'Zadám schodiště do L s podestou.',
          tools: [
            {
              name: 'stair_createPreset',
              input: { storeyId, shape: 'L-landing', origin: { x: 300, y: 300 }, direction: 0 },
            },
          ],
        }
      : n === 2
        ? { tools: [{ name: 'stair_check', input: {} }] }
        : { text: 'Hotovo – zkontroluj náhled a stiskni Potvrdit.' },
  );
  storeyId = await start(page);
  await ask(page, 'v otvoru ve stropě udělej schodiště do L s podestou');
  await expect(page.getByTestId('ai-preview')).toBeVisible();
  await expect(page.getByTestId('ai-preview-stair')).toContainText('×');
  await expect(page.getByTestId('ai-writes')).toContainText('stair.createPreset');
  await expect(page.getByTestId('ai-usage')).toContainText('USD');
  expect(await stairCount(page)).toBe(0);
  // Pole zadání a Potvrdit jsou vidět i s velkým náhledem (rozhovor a náhled se posouvají).
  await expect(page.getByTestId('ai-confirm')).toBeInViewport();
  await expect(page.getByTestId('ai-input')).toBeInViewport();
  await expect(page.getByTestId('ai-lines')).toContainText('(stair.createPreset)');
  // Požadavky: klíč jen v hlavičce Authorization (SDK 1.x), nástroje bez tečky, kontext aplikace ve zprávě, výchozí Opus.
  expect(seen.bodies).toHaveLength(3);
  expect(seen.keys).toEqual(Array(3).fill(`Bearer ${KEY}`));
  expect(seen.bodies[0]!.model).toBe('claude-opus-5-5');
  expect(seen.bodies[0]!.tools.map((t) => t.name)).toContain('stair_create');
  expect(JSON.stringify(seen.bodies[0]!.messages)).toContain('Kontext aplikace');
  expect(page.url()).not.toContain(KEY);

  await page.getByTestId('ai-confirm').click();
  await expect.poll(() => stairCount(page)).toBe(1);
  await expect(page.getByTestId('ai-lines')).toContainText('jeden krok Zpět');
  await page.getByLabel('Zpět', { exact: true }).first().click();
  await expect.poll(() => stairCount(page)).toBe(0);
});

test(`${N}: Zahodit – projekt beze stopy; klíč jde smazat`, async ({ page }) => {
  let storeyId = '';
  await mockApi(page, (n) =>
    n === 1
      ? {
          tools: [
            {
              name: 'stair_createPreset',
              input: { storeyId, shape: 'straight', origin: { x: 300, y: 300 }, direction: 0 },
            },
          ],
        }
      : { text: 'Hotovo.' },
  );
  storeyId = await start(page);
  await ask(page, 'udělej přímé schodiště');
  await expect(page.getByTestId('ai-preview')).toBeVisible();
  await page.getByTestId('ai-discard').click();
  await expect(page.getByTestId('ai-preview')).toHaveCount(0);
  expect(await stairCount(page)).toBe(0);
  await page.getByTestId('ai-settings').click();
  await expect(page.getByTestId('ai-key-mask')).toHaveText('nahrada…-e2e');
  await page.getByTestId('ai-key-forget').click();
  await expect(page.getByTestId('ai-key-input')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('bim-light-secret.ai-key'))).toBeNull();
});

test(`${N}: neplatný klíč – srozumitelná hláška, model se nezmění`, async ({ page }) => {
  await mockApi(page, () => ({
    status: 401,
    body: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
  }));
  await start(page);
  await ask(page, 'udělej schodiště');
  await expect(page.getByTestId('ai-lines')).toContainText('Neplatný klíč');
  await expect(page.getByTestId('ai-preview')).toHaveCount(0);
  expect(await stairCount(page)).toBe(0);
});
