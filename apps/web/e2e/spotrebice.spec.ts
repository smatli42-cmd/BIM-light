// Vestavné spotřebiče S1–S2 (STAV-nabytek-spotrebice, zapnuto natrvalo 2026-12-14): klik na troubu ve scéně ukáže
// v info boxu druh, skříň a údaje typu; širší skříňka vyvolá hlášku niky; Uvolnit z přihrádky ji odpojí.
// Připomínky 2026-12-14: Duplikovat typ dá kusu kopii typu; nástroj Předmět se spotřebičem vloží do skříňky;
// trouba vložená v editoru skříně je vidět v jeho kresbě a klik na ni vybere přihrádku s panelem Spotřebič.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { addFn, addGroup, frontPoint, openFlag, openNewItem } from './nabytek-helpers.ts';

/** Vybere troubu ve scéně (leží ve skříňce pod pracovní deskou: Tab projde skříň → desku → troubu). */
async function selectOven(page: Page) {
  const oven = await page.evaluate(() => {
    const m = window.__bim!.model();
    const it = Object.values(m.items).find(
      (x) => (m.itemTypes[x.typeId]?.source as { template?: string })?.template === 'oven',
    )!;
    const a = (it.rotation * Math.PI) / 180;
    // Střed trouby: od zadní hrany půl hloubky ve směru čela.
    const c = { x: it.point.x + Math.sin(a) * 285, y: it.point.y - Math.cos(a) * 285 };
    return {
      id: it.id,
      cabinetId: (it.mount as { cabinetId: string }).cabinetId,
      at: window.__bim!.toPage(c.x, c.y),
    };
  });
  await page.mouse.move(oven.at.x, oven.at.y);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.mouse.click(oven.at.x, oven.at.y);
  return oven;
}

/** Vnitřek skříňky, ve které stojí spotřebič šablony: cesta přihrádky a čela všech přihrádek shora. */
const hostOf = (page: Page, template: string) =>
  page.evaluate((t) => {
    const m = window.__bim!.model();
    const it = Object.values(m.items).find(
      (x) => (m.itemTypes[x.typeId]?.source as { template?: string })?.template === t,
    );
    if (it?.mount?.kind !== 'slot') return null;
    const n = m.cabinets[it.mount.cabinetId]?.spaces;
    const rows = n?.kind === 'split' ? n.children : n ? [n] : [];
    return { path: it.mount.path, fronts: rows.map((x) => (x.kind === 'panel' ? x.front : 'split')) };
  }, template);

test('STAV-nabytek-spotrebice S1 7, S2 3: info box trouby – skříň, hláška niky, uvolnění z přihrádky', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=spotrebice');
  const oven = await selectOven(page);
  await expect(page.getByTestId('appliance-cabinet')).toContainText('přihrádka 1');
  await expect(page.getByTestId('appliance-maker')).toHaveValue('Výrobce A');
  await page.evaluate(
    (id) => window.__bim!.run('cabinet.setCorpus', { cabinetId: id, width: 640 }),
    oven.cabinetId,
  );
  await expect(page.getByTestId('appliance-niche-message')).toContainText('potřebuje niku š 560–568 mm');
  await page.getByTestId('appliance-free').click();
  await expect(page.getByTestId('appliance-cabinet')).toContainText('stojí volně');
});

test('STAV-nabytek-spotrebice P1, P2: Duplikovat typ dá kusu T2; mikrovlnka klikem do skříňky', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=spotrebice');
  await selectOven(page);
  await page.getByTestId('item-type-duplicate').click();
  await expect(page.getByTestId('item-type-mark')).toHaveValue('T2');
  await expect(page.getByTestId('appliance-maker')).toHaveValue('Výrobce A');
  await page.keyboard.press('Escape');

  await openNewItem(page);
  await page.getByTestId('item-new-template').selectOption('microwave');
  // Skříňka se zásuvkami vpravo (střed šířky x 2436, záda u stěny y 2900, hloubka 600).
  const at = await page.evaluate(() => window.__bim!.toPage(2436, 2600));
  await page.mouse.move(at.x, at.y);
  await page.mouse.click(at.x, at.y);
  // Skříňka se spotřebiči přizpůsobí (navrh-linka-spotrebice 3): nahoře nika, pod ní zásuvka.
  await expect.poll(() => hostOf(page, 'microwave')).toEqual({ path: [0], fronts: ['none', 'drawers'] });
});

test('STAV-nabytek-spotrebice E1, E3: trouba vložená do přihrádky v editoru je vidět v kresbě editoru', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 600,
    height: 870,
    depth: 600,
    plinth: 100,
  });
  await clickAt(page, 300, 300);
  await page.getByTestId('cabinet-open-editor').click();
  const main = page.getByTestId('cab-editor-main');
  const count = async () => Number(await main.getAttribute('data-primitives'));
  await expect.poll(count).toBeGreaterThan(5);
  const before = await count();
  const mid = await frontPoint(page, 500, 500);
  await page.mouse.click(mid.x, mid.y);
  await addFn(page, 'vestavby', 'trouba');
  // Tělo, čelo, ovládací pás a madlo trouby přibudou do kresby čela editoru.
  await expect.poll(count).toBeGreaterThan(before + 3);
  await expect(page.getByTestId('space-appliance')).toContainText('T1');
  // Prázdná spodní skříňka dostala niku a pod ni zásuvku (navrh-linka-spotrebice 3).
  expect(await hostOf(page, 'oven')).toEqual({ path: [0], fronts: ['none', 'drawers'] });
  // Klik jinam a zpět na troubu: vybere její přihrádku a ukáže panel Spotřebič.
  const box = (await main.boundingBox())!;
  await page.mouse.click(box.x + 10, box.y + box.height - 10);
  const pic = page.getByTestId('cab-editor-pic');
  await expect(pic).toHaveAttribute('data-picked', '[]');
  await page.mouse.click(mid.x, mid.y);
  await expect(pic).toHaveAttribute('data-picked', '[[0]]');
  await addGroup(page, 'vestavby');
  await expect(page.getByTestId('space-appliance')).toContainText('T1');
});
