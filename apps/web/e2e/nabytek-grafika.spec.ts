// Prohlížečový test grafiky na dílci (navrh-atyp-nabytek-2 3.12, atyp A6): piktogram klikem, tah s přichycením, nahrané
// logo na rozvinuté desce, Nastavit. Skutečnou myší; při složce SNIMKY uloží i snímky.
import { expect, test, type Page } from './base.ts';
import { addFn, addGroup, frontPoint, openFlag } from './nabytek-helpers.ts';

const A6 = 'navrh-atyp-nabytek-2 3.12 / A6';
const LOGO =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><circle cx="50" cy="50" r="50" fill="#2f6f4f"/>' +
  '<rect x="120" y="30" width="180" height="40" fill="#c98b3c"/></svg>';

interface Graphic {
  readonly source: { readonly kind: string; readonly symbol?: string };
  readonly technique: string;
  readonly width: number;
  readonly at: { readonly x: { from: string; mm: number }; readonly y: { from: string; mm: number } };
}
interface Cab {
  readonly id: string;
  readonly mark: string;
  readonly boards: readonly { readonly id: string; readonly name: string }[];
  readonly fittings: readonly {
    readonly id: string;
    readonly kind: string;
    readonly host: string;
    graphic: Graphic;
  }[];
}

const cab = (page: Page, mark: string) =>
  page.evaluate(
    (m) =>
      Object.values((window.__bim!.model() as unknown as { cabinets: Record<string, Cab> }).cabinets).find(
        (c) => c.mark === m,
      )!,
    mark,
  );
const last = async (page: Page, mark: string) =>
  (await cab(page, mark)).fittings.filter((f) => f.graphic).at(-1)!;
async function shot(page: Page, name: string) {
  const dir = process.env['SNIMKY'];
  if (!dir) return;
  if (name.endsWith('3d')) await page.waitForTimeout(2500);
  await page.screenshot({ path: `${dir}/${name}.png` });
}
async function openEditor(page: Page, mark: string) {
  await openFlag(page, '&flags=atyp-grafika&ukazka=atyp-grafika');
  await page.setViewportSize({ width: 1366, height: 768 });
  const { id } = await cab(page, mark);
  await page.evaluate((x) => window.__bim!.pickCabinets([x]), id);
  await page.evaluate(() => window.__bim!.setView(0.1, 200, 500));
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
}
async function click(page: Page, p: { x: number; y: number }) {
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await page.mouse.down();
  await page.mouse.up();
}

test(`${A6}: piktogram na čelo klikem, náhled obrysem, Nastavit; tah ho chytne na střed čela a je jeden krok Zpět`, async ({
  page,
}) => {
  await openEditor(page, 'O1');
  await shot(page, 'prehled');
  await addGroup(page, 'grafika');
  await shot(page, 'grafika');
  await addFn(page, 'grafika', 'gr_sklo');
  const p = await frontPoint(page, 260, 600);
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await shot(page, 'piktogram-nahled');
  await click(page, p);
  await expect(page.getByTestId('cm-title')).toHaveText('Piktogram sklo');
  await shot(page, 'piktogram-nastavit');
  expect((await last(page, 'O1')).graphic.source.symbol).toBe('sklo');
  await expect(page.getByTestId('cab-graphics').first()).toBeAttached();

  const was = (await last(page, 'O1')).graphic.at;
  // Střed prvního čela je 200,75 mm; táhne se za bod, kde se kliklo, o tolik, kolik grafice chybí.
  const placed = await last(page, 'O1');
  const now = placed.graphic.at.x.mm + placed.graphic.width / 2;
  const mid = await frontPoint(page, 260 + 200 - now, 600);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move((p.x + mid.x) / 2, p.y, { steps: 4 });
  await page.mouse.move(mid.x, p.y, { steps: 4 });
  await shot(page, 'tah');
  await page.mouse.up();
  expect((await last(page, 'O1')).graphic.at.x).toEqual({ from: 'center', mm: 0 });
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await last(page, 'O1')).graphic.at).toEqual(was);
});

test(`${A6}: nahrané logo na čelo pultu, provedení a řídicí kóta v Nastavit; soubor se skriptem program odmítne`, async ({
  page,
}) => {
  await openEditor(page, 'P1');
  await addGroup(page, 'grafika');
  const upload = async (name: string, text: string) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByTestId('cm-fn-gr_logo').click();
    await (await chooser).setFiles({ name, mimeType: 'image/svg+xml', buffer: Buffer.from(text) });
  };
  await upload('zly.svg', LOGO.replace('<circle', '<script>alert(1)</script><circle'));
  await expect(page.getByText(/skript/i).first()).toBeVisible();
  await upload('znak.svg', LOGO);
  await expect(page.getByTestId('cm-tool')).toContainText('znak.svg');
  await shot(page, 'logo-v-ruce');
  await click(page, await frontPoint(page, 400, 400));
  await expect(page.getByTestId('cm-title')).toHaveText('znak.svg');
  const f = await last(page, 'P1');
  expect(f.graphic).toMatchObject({ technique: 'print', source: { kind: 'asset' } });
  await page.getByTestId(/-tech-sticker$/).click();
  await page.getByTestId(/-from-x$/).selectOption('right');
  const now = (await last(page, 'P1')).graphic;
  expect(now.technique).toBe('sticker');
  expect(now.at.x.from).toBe('right');
  await shot(page, 'logo-nastavit');
  await page.getByTestId('cab-editor-small-3d').click();
  await shot(page, 'logo-3d');
});
