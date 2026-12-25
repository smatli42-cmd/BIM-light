// Prohlížečové testy ostění (návrh nastavení zobrazení, etapa O1; scéna ?ukazka=osteni): přepis u jednoho okna,
// nastavení typu okna, příznak vrstvy stěny.
import { expect, test, type Page } from './base.ts';

const N = 'navrh-nastaveni-zobrazeni / O1';

interface Reveal {
  exterior: string;
  interior: string;
  insulationOverlap: number;
  insulationOverlapTop: number;
  insulationReveal: number;
  insulationRevealTop: number;
  layers: { kind: string }[];
}

async function open(page: Page) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?ukazka=osteni');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().openings ?? {}).length > 0);
}
/** První okno zleva (rovné, zateplení v ostění 40). */
const first = (page: Page) =>
  page.evaluate(
    () => Object.values(window.__bim!.model().openings).sort((a, b) => a.offset - b.offset)[0]!.id,
  );
const reveal = (page: Page, openingId: string) =>
  page.evaluate(
    (id) => window.__bim!.query('opening.reveal', { openingId: id }),
    openingId,
  ) as Promise<Reveal>;
async function section(page: Page, testid: string) {
  const head = page.getByTestId(testid);
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
}

test(`${N}: u jednoho okna jde napojení vrstev a zateplení v ostění přepsat a vrátit na typ`, async ({
  page,
}) => {
  await open(page);
  const id = await first(page);
  await page.evaluate((x) => window.__bim!.pickOpenings([x]), id);
  await section(page, 'fp-sec-reveal-head');
  await page.getByTestId('window-wrap-interior').selectOption('none');
  expect((await reveal(page, id)).interior).toBe('none');
  await page.getByTestId('window-insulation-reveal').fill('60');
  await page.getByTestId('window-insulation-reveal').press('Enter');
  expect((await reveal(page, id)).insulationReveal).toBe(60);
  await page.getByTestId('window-insulation-reveal').fill('');
  await page.getByTestId('window-insulation-reveal').press('Enter');
  await page.getByTestId('window-wrap-interior').selectOption('type');
  expect(await reveal(page, id)).toMatchObject({ interior: 'wall', insulationReveal: 40 });
});

test(`${N}: typ okna – vrstvy vně nezalamovat a tloušťka zateplení v ostění`, async ({ page }) => {
  await open(page);
  const id = await first(page);
  await page.evaluate((x) => window.__bim!.pickOpenings([x]), id);
  await page.keyboard.press('Control+t');
  await section(page, 'fp-sec-place-head');
  await page.getByTestId('tf-insReveal').fill('50');
  await page.getByTestId('tf-insReveal').press('Enter');
  expect((await reveal(page, id)).insulationReveal).toBe(50);
  await page.getByTestId('tf-wrap-exterior-none').click();
  const now = await reveal(page, id);
  expect(now.exterior).toBe('none');
  expect(now.layers.map((l) => l.kind)).not.toContain('insulation');
});

test(`${N}: zateplení nahoře – najetí ukáže řez, kus i typ zvlášť, odkaz z panelu otevře Osazení a ostění`, async ({
  page,
}) => {
  await open(page);
  const id = await first(page);
  await page.evaluate((x) => window.__bim!.pickOpenings([x]), id);
  await expect(page.getByTestId('fp-sec-reveal-head')).toContainText('Ostění a zateplení');
  await expect(page.getByTestId('fp-sec-reveal-sum')).toHaveText('přes rám 30 · z typu');
  await section(page, 'fp-sec-reveal-head');
  const view = page.getByTestId('fp-preview');
  await page.getByTestId('window-insulation-overlap-top').hover();
  await expect(view).toHaveAttribute('data-view', 'sc');
  await page.getByTestId('window-insulation-overlap').hover();
  await expect(view).toHaveAttribute('data-view', 'pl');
  const fill = async (testid: string, v: string) => {
    await page.getByTestId(testid).fill(v);
    await page.getByTestId(testid).press('Enter');
  };
  await fill('window-insulation-overlap-top', '0');
  expect((await reveal(page, id)).insulationOverlapTop).toBe(0);
  await expect(page.getByTestId('fp-sec-reveal-sum')).toHaveText('přes rám 30 · nahoře 0 · vlastní');
  await fill('window-insulation-overlap-top', '');
  expect((await reveal(page, id)).insulationOverlapTop).toBe(30);

  await page.getByTestId('window-open-reveal').click();
  await expect(page.getByTestId('fp-sec-place-head')).toHaveAttribute('aria-expanded', 'true');
  const stage = page.getByTestId('type-editor-dialog').locator('[data-view]').first();
  await page.getByTestId('tf-overlapTop').hover();
  await expect(stage).toHaveAttribute('data-view', 'sc');
  await page.getByTestId('tf-overlap').hover();
  await expect(stage).toHaveAttribute('data-view', 'pl');
  await fill('tf-overlapTop', '60');
  await fill('tf-insRevealTop', '70');
  expect(await reveal(page, id)).toMatchObject({ insulationOverlapTop: 60, insulationRevealTop: 70 });
  await fill('tf-overlapTop', '');
  await fill('tf-insRevealTop', '');
  expect(await reveal(page, id)).toMatchObject({ insulationOverlapTop: 30, insulationRevealTop: 40 });
});

test(`${N}: víc oken s různou mírou v typu – šipka v prázdném poli nic nezapíše, napsaná míra platí všem`, async ({
  page,
}) => {
  await open(page);
  const ids = await page.evaluate(() => {
    const m = window.__bim!.model();
    const all = Object.values(m.openings).filter((o) => o.fill && !o.fill.insulationOverlapTop);
    const a = all[0]!;
    const b = all.find((o) => o.fill!.typeId !== a.fill!.typeId)!;
    window.__bim!.run('windowType.update', { typeId: b.fill!.typeId, insulationOverlap: 55 });
    window.__bim!.pickOpenings([a.id, b.id]);
    return [a.id, b.id];
  });
  await section(page, 'fp-sec-reveal-head');
  const field = page.getByTestId('window-insulation-overlap');
  await expect(field).toHaveAttribute('placeholder', 'z typu');
  await field.press('ArrowUp');
  await field.press('Enter');
  const own = await page.evaluate(
    (all) => all.map((id) => window.__bim!.model().openings[id]!.fill!.insulationOverlap ?? null),
    ids,
  );
  expect(own).toEqual([null, null]);
  await field.fill('45');
  await field.press('Enter');
  for (const id of ids) expect((await reveal(page, id)).insulationOverlap).toBe(45);
});
