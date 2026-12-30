// Projekt od cizího člověka nesmí na stránce nic spustit ani stáhnout (bezpečnost 2026-12-30): všechny názvy,
// poznámky a barvy v souboru nesou značku HTML a stránka se projde jako při běžné práci.
import { expect, test, type Page } from './base.ts';
import { openTypeEditor } from './panel-helpers.ts';

const B = 'bezpečnost 2026-12-30';
const TAG = `"'><img src="https://cizi.test/x.png" onerror="window.zlo=1"><svg onload="window.zlo=1"></svg>`;
const TEXTS = /^(name|note|notes|text|label|title|number|mark|description|code|value|caption|author|client)$/;
const COLORS = /colou?r$/i;

/** Soubor projektu, kde každý text a každá barva nese značku navíc. */
const poisoned = (model: unknown): string =>
  JSON.stringify({ format: 'bim-light-project', ...(model as object) }, (key, v: unknown) => {
    if (typeof v !== 'string') return v;
    if (TEXTS.test(key)) return `${v}${TAG}`;
    return COLORS.test(key) ? `red${TAG}` : v;
  });

async function openPoisoned(page: Page, sample: string) {
  await page.addInitScript(() => {
    delete (window as unknown as Record<string, unknown>)['showOpenFilePicker'];
  });
  const outside: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('cizi.test')) outside.push(r.url());
  });
  await page.goto(`./?ukazka=${sample}`);
  await page.waitForFunction(() => !!window.__bim);
  const text = poisoned(await page.evaluate(() => window.__bim!.model()));
  await page.getByTestId('project-menu').click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('project-open').click();
  await (
    await chooser
  ).setFiles({ name: 'cizi.bim', mimeType: 'application/json', buffer: Buffer.from(text) });
  const ask = page.getByTestId('choice-file');
  await ask.click({ timeout: 3000 }).catch(() => undefined);
  await page.waitForFunction(() => window.__bim!.model().project.name.includes('onerror'));
  return outside;
}

const ran = (page: Page) => page.evaluate(() => (window as unknown as { zlo?: number }).zlo ?? 0);

/** Klikne na prvních `most` prvků; klik jde rovnou na prvek, takže ho nezdrží dlouhé názvy přes sebe. */
async function clickAll(page: Page, selector: string, most: number) {
  const n = Math.min(most, await page.locator(selector).count());
  for (let i = 0; i < n; i++)
    await page
      .locator(selector)
      .nth(i)
      .dispatchEvent('click', undefined, { timeout: 500 })
      .catch(() => undefined);
}

/** Nic se nespustilo, nestáhlo a obrázky zůstaly (text v nich je ošetřený, brána je nemusela vynechat). */
async function clean(page: Page, outside: readonly string[]) {
  expect(await ran(page)).toBe(0);
  expect(await page.locator('img[src*="cizi.test"], [onerror], [onload]').count()).toBe(0);
  expect(outside).toEqual([]);
}

for (const sample of ['dum', 'editor-typu-okna'])
  test(`${B}: projekt ${sample} plný značek HTML nic nespustí ani nestáhne`, async ({ page }) => {
    const outside = await openPoisoned(page, sample);
    await expect(page.getByTestId('drawing-canvas')).toBeVisible();
    await clean(page, outside);
    // Editor typů: všechny druhy a v každém prvních pár typů (nejvíc obrázků složených z textu).
    await openTypeEditor(page);
    const kinds = await page
      .locator('[data-testid^="type-kind-"]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!).filter((id) => !/more/.test(id)));
    expect(kinds.length).toBeGreaterThan(3);
    let pictures = 0;
    for (const id of kinds) {
      await page.getByTestId(id).dispatchEvent('click');
      await clickAll(page, '[data-testid*="-type-"][class*="row"], [data-testid^="window-type-"]', 4);
      pictures += await page.locator('svg.fp-pic').count();
    }
    expect(pictures).toBeGreaterThan(20);
    await clean(page, outside);
  });

test(`${B}: skript a adresu zapsané do stránky prohlížeč zakáže`, async ({ page, pageErrors }) => {
  pageErrors.allow(/^zákaz cizího obsahu: .*Content Security Policy/, 'test zákaz vyvolává schválně');
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  const got = await page.evaluate(async () => {
    const box = document.createElement('div');
    box.innerHTML = '<img src="data:," onerror="window.zlo=1">';
    document.body.append(box);
    const sent = await fetch('https://cizi.test/x').then(
      () => 'odešlo',
      () => 'zakázáno',
    );
    await new Promise((r) => setTimeout(r, 300));
    return { sent, ran: (window as unknown as { zlo?: number }).zlo ?? 0 };
  });
  expect(got).toEqual({ sent: 'zakázáno', ran: 0 });
  // Pojistka platí od začátku stránky, ne až po načtení programu.
  expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').count()).toBe(1);
});
