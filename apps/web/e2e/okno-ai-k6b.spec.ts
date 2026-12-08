// Prohlížečové testy etapy K6b (navrh-schodiste-ai-2 část 6, B2 bod 4): kresba jde AI zpět jako skutečný obrázek
// PNG (canvas v prohlížeči), Přerušit uprostřed dotazu, počítadlo kol a cena rozhovoru. API je nahrazené.
import { expect, test } from './base.ts';
import { ask, mockApi, stairCount, start, type Reply } from './ai-mock.ts';

const N = 'navrh-schodiste-ai-2 K6b';

/** Id schodiště z výsledku nástroje v posledním požadavku (výsledek je JSON v textu). */
function createdId(body: { messages: unknown[] }): string {
  const text = JSON.stringify(body.messages.at(-1));
  return /\\"created\\":\[\\"([^\\]+)\\"/.exec(text)?.[1] ?? '';
}

test(`${N}: kresba jde AI zpět jako obrázek PNG; cena celého rozhovoru`, async ({ page }) => {
  let storeyId = '';
  const seen = await mockApi(page, (n): Reply => {
    if (n === 1)
      return {
        tools: [
          {
            name: 'stair_createPreset',
            input: { storeyId, shape: 'L-landing', origin: { x: 300, y: 300 }, direction: 0 },
          },
        ],
      };
    if (n === 2)
      return { tools: [{ name: 'drawing_render', input: { stairId: createdId(seen.bodies[1]!) } }] };
    return { text: 'Na obrázku sedí nástup i výstup.' };
  });
  storeyId = await start(page);
  await ask(page, 'schodiště do L a zkontroluj ho na obrázku');
  await expect(page.getByTestId('ai-preview')).toBeVisible();
  const result = seen.bodies[2]!.messages.at(-1) as {
    content: { content: { type: string; source?: { media_type: string; data: string } }[] }[];
  };
  const image = result.content[0]!.content.find((b) => b.type === 'image');
  expect(image?.source?.media_type).toBe('image/png');
  expect(image?.source?.data.startsWith('iVBORw0KGgo')).toBe(true); // hlavička PNG v base64
  expect(image!.source!.data.length).toBeGreaterThan(2000);
  await expect(page.getByTestId('ai-lines')).toContainText('(drawing.render)');

  await ask(page, 'díky');
  await expect(page.getByTestId('ai-usage')).toContainText('rozhovor celkem');
});

test(`${N}: Přerušit uprostřed dotazu – počítadlo kol, hláška, projekt beze změny`, async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await mockApi(page, async () => {
    await held;
    return { text: 'Pozdě.' };
  });
  await start(page);
  await ask(page, 'udělej schodiště');
  await expect(page.getByTestId('ai-running')).toContainText('kolo 1 / 12');
  await page.getByTestId('ai-stop').click();
  await expect(page.getByTestId('ai-lines')).toContainText('Přerušeno');
  await expect(page.getByTestId('ai-send')).toBeVisible();
  expect(await stairCount(page)).toBe(0);
  release();
});
