// Falešné služby ČÚZK pro prohlížečové testy terénu: vymyšlený kopec, parcely a kostkovaný snímek.
import type { Page } from '@playwright/test';
import { answer } from '../src/ui/terrain/fake-cuzk.ts';

const CUZK = /ags\.cuzk\.gov\.cz/;

/** Snímek o objednané velikosti: světlá a tmavá pole, ať je poznat, že na povrchu leží. */
const photo = (page: Page, px: number) =>
  page.evaluate((n) => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const x = c.getContext('2d')!;
    for (let i = 0; i < 100; i++) {
      x.fillStyle = (i + Math.floor(i / 10)) % 2 ? '#5f7f52' : '#7f9a68';
      x.fillRect(((i % 10) * n) / 10, (Math.floor(i / 10) * n) / 10, n / 10, n / 10);
    }
    return c.toDataURL('image/jpeg', 0.8).split(',')[1]!;
  }, px);

/** Falešná síť; `down` = výšky neodpovídají. Vrací adresy, které program volal. */
export async function fakeNet(page: Page, state: { down: boolean } = { down: false }) {
  const asked: string[] = [];
  await page.route(CUZK, async (route) => {
    const url = route.request().url();
    asked.push(url);
    const headers = { 'access-control-allow-origin': '*' };
    if (state.down && url.includes('dmr5g')) return route.abort();
    if (!url.includes('ORTOFOTO')) return route.fulfill({ headers, body: Buffer.from(answer(url)) });
    const px = Number(new URL(url).searchParams.get('size')!.split(',')[0]);
    return route.fulfill({
      headers,
      contentType: 'image/jpeg',
      body: Buffer.from(await photo(page, px), 'base64'),
    });
  });
  return asked;
}
