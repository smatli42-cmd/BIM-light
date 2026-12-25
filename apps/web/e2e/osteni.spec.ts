// Prohlížečové testy ostění (návrh nastavení zobrazení, etapa O1; scéna ?ukazka=osteni): přepis u jednoho okna,
// nastavení typu okna, příznak vrstvy stěny.
import { expect, test, type Page } from './base.ts';

const N = 'navrh-nastaveni-zobrazeni / O1';

interface Reveal {
  exterior: string;
  interior: string;
  insulationReveal: number;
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
  await section(page, 'fp-sec-piece-head');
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
  await page.getByTestId('tf-insulation-reveal').fill('50');
  await page.getByTestId('tf-insulation-reveal').press('Enter');
  expect((await reveal(page, id)).insulationReveal).toBe(50);
  await page.getByTestId('tf-wrap-exterior-none').click();
  const now = await reveal(page, id);
  expect(now.exterior).toBe('none');
  expect(now.layers.map((l) => l.kind)).not.toContain('insulation');
});
