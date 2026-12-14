// Vestavné spotřebiče S1–S2 (STAV-nabytek-spotrebice, přepínač spotrebice): klik na troubu ve scéně ukáže
// v info boxu druh, skříň a údaje typu; širší skříňka vyvolá hlášku niky; Uvolnit z přihrádky ji odpojí.
import { expect, test } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

test('STAV-nabytek-spotrebice S1 7, S2 3: info box trouby – skříň, hláška niky, uvolnění z přihrádky', async ({
  page,
}) => {
  await openFlag(page, '&flags=spotrebice&ukazka=spotrebice');
  const oven = await page.evaluate(() => {
    const m = window.__bim!.model();
    const it = Object.values(m.items).find((x) => m.itemTypes[x.typeId]?.source.template === 'oven')!;
    const a = (it.rotation * Math.PI) / 180;
    // Střed trouby: od zadní hrany půl hloubky ve směru čela.
    const c = { x: it.point.x + Math.sin(a) * 285, y: it.point.y - Math.cos(a) * 285 };
    return { id: it.id, cabinetId: it.host!.cabinetId, at: window.__bim!.toPage(c.x, c.y) };
  });
  // Trouba leží ve skříňce pod pracovní deskou: Tab projde skříň → desku → troubu (pravidla-interakce: Výběr – Tab).
  await page.mouse.move(oven.at.x, oven.at.y);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.mouse.click(oven.at.x, oven.at.y);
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
