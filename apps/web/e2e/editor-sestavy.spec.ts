// Editor celé sestavy A5d (akceptační list A5d, ukázka editor-sestavy): otevření
// z info boxu sestavy, výběr dílu v panelu, tah konce soklu v půdorysu s číslem z klávesnice (jeden krok Zpět)
// a dvojklik na kus → editor kusu s návratem do sestavy.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

const T = 'A5d akceptační list';
/** Číslo kóty v kresbě: tisíce s mezerou jako na výkrese. */
const dimText = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');

/** Skupina záložky Přidat a v ní řádek kusu nebo společného dílu. */
async function pickRow(page: Page, group: 'kusy' | 'spolecne', mark: string) {
  await page.getByTestId(`cm-group-${group}`).click();
  await page.getByTestId(`asm-row-${mark}`).click();
}

async function open(page: Page) {
  await openFlag(page, '&ukazka=editor-sestavy');
  const at = await page.evaluate(() => {
    const m = window.__bim!.model();
    const a = Object.values(m.furnitureAssemblies).find((x) => x.name === 'Kuchyňská linka')!;
    const c = m.cabinets![a.memberIds[0]!]!;
    const plinth = Object.values(m.cabinets!).find(
      (x) => x.shared?.assemblyId === a.id && x.name === 'Sokl',
    )!;
    return {
      mark: a.mark,
      plinth: plinth.id,
      page: window.__bim!.toPage(c.position.x + 150, c.position.y + 150),
    };
  });
  await page.mouse.click(at.page.x, at.page.y);
  await page.getByTestId('assembly-editor-open').click();
  await expect(page.getByTestId('cm-title')).toHaveText('Kuchyňská linka');
  const shared = () => page.evaluate((id) => window.__bim!.model().cabinets![id]!.shared!, at.plinth);
  return { ...at, shared };
}

test(`${T} 1, 2: info box › Upravit v editoru otevře záložku sestavy s čelem a kótami`, async ({ page }) => {
  const { mark } = await open(page);
  await expect(page.getByRole('tab', { name: `Sestava ${mark}` })).toBeVisible();
  await expect(page.getByTestId('asm-stage-front')).toContainText('2 418');
  await expect(page.getByTestId('asm-stage-front')).toContainText(`${mark}.1`);
  await expect(page.getByTestId('asm-small-plan')).toBeVisible();
});

test(`${T} 6: tah konce soklu v půdorysu, číslo + Enter = odsazení, jeden krok Zpět`, async ({ page }) => {
  const { mark, shared } = await open(page);
  await pickRow(page, 'spolecne', `${mark}.S1`);
  await expect(page.getByTestId('shared-from')).toBeVisible();
  await page.getByTestId('asm-small-plan').click();
  const grip = page.getByTestId('asm-grip-start');
  const b = (await grip.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x - 20, b.y + b.height / 2, { steps: 4 });
  await expect(page.getByTestId('asm-tracker')).toBeVisible();
  await expect(page.getByTestId('asm-drag-preview')).toHaveCount(1); // vodorovná čára = nulová výška
  await page.keyboard.type('120');
  await page.keyboard.press('Enter');
  await page.mouse.up();
  await expect.poll(async () => (await shared()).startOffset).toBe(120);
  await expect(page.getByTestId('asm-tracker')).toBeHidden();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await shared()).startOffset).toBe(0);
});

test(`${T} 4: dvojklik na kus otevře jeho editor, Zpět do sestavy vrátí editor sestavy`, async ({ page }) => {
  const { mark } = await open(page);
  await page.getByTestId('cm-group-kusy').click();
  await page.getByTestId(`asm-row-${mark}.2`).dblclick();
  await expect(page.getByTestId('cab-editor-back')).toBeVisible();
  await page.getByTestId('cab-editor-back').click();
  await expect(page.getByTestId('cm-title')).toBeVisible();
});

test(`${T} 6: tah konce soklu i v hlavním půdorysu (úchop, číslo + Enter, jeden krok Zpět)`, async ({
  page,
}) => {
  await openFlag(page, '&ukazka=editor-sestavy');
  const id = await page.evaluate(() => {
    const m = window.__bim!.model();
    const c = Object.values(m.cabinets!).find((x) => x.shared && x.name === 'Sokl')!;
    window.__bim!.pickCabinets([c.id]);
    return c.id;
  });
  const shared = () => page.evaluate((x) => window.__bim!.model().cabinets![x]!.shared!, id);
  await expect.poll(() => page.evaluate(() => window.__bim!.slabGrips().length)).toBe(2);
  const g = await page.evaluate(() => window.__bim!.slabGrips().find((x) => x.kind === 'sharedEnd')!.at);
  await page.mouse.move(g.x, g.y);
  await page.mouse.down();
  await page.mouse.move(g.x - 30, g.y, { steps: 4 });
  await page.keyboard.type('120');
  await page.keyboard.press('Enter');
  await page.mouse.up();
  await expect.poll(async () => (await shared()).startOffset).toBe(120);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await shared()).startOffset).toBe(0);
});

test(`${T} 6 + připomínka (úchop klikem): klik na úchop, pustit, posunout, číslo + Enter – editor`, async ({
  page,
}) => {
  const { mark, shared } = await open(page);
  await pickRow(page, 'spolecne', `${mark}.S1`);
  await page.getByTestId('asm-small-plan').click();
  const b = (await page.getByTestId('asm-grip-start').boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.move(b.x - 20, b.y + b.height / 2, { steps: 4 });
  await expect(page.getByTestId('asm-tracker')).toBeVisible();
  await page.keyboard.type('120');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await shared()).startOffset).toBe(120);
  await expect(page.getByTestId('asm-tracker')).toBeHidden();
});

test(`${T} 6 + připomínka (úchop klikem): klik na úchop, pustit, posunout, číslo + Enter – hlavní půdorys`, async ({
  page,
}) => {
  await openFlag(page, '&ukazka=editor-sestavy');
  const id = await page.evaluate(() => {
    const c = Object.values(window.__bim!.model().cabinets!).find((x) => x.shared && x.name === 'Sokl')!;
    window.__bim!.pickCabinets([c.id]);
    return c.id;
  });
  await expect.poll(() => page.evaluate(() => window.__bim!.slabGrips().length)).toBe(2);
  const g = await page.evaluate(() => window.__bim!.slabGrips().find((x) => x.kind === 'sharedEnd')!.at);
  await page.mouse.click(g.x, g.y);
  await page.mouse.move(g.x - 30, g.y, { steps: 4 });
  await page.keyboard.type('120');
  await page.keyboard.press('Enter');
  const off = () => page.evaluate((x) => window.__bim!.model().cabinets![x]!.shared!.startOffset, id);
  await expect.poll(off).toBe(120);
});

test(`${T} + připomínka (sokl): úchop na čele soklu – klik, posunout, 30 + Enter = sokl 30 mm za líc korpusu`, async ({
  page,
}) => {
  const { mark, shared } = await open(page);
  await pickRow(page, 'spolecne', `${mark}.S1`);
  await page.getByTestId('asm-small-plan').click();
  const b = (await page.getByTestId('asm-grip-setback').boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.move(b.x + b.width / 2, b.y - 20, { steps: 4 });
  await expect(page.getByTestId('asm-tracker-setback')).toBeVisible();
  await page.keyboard.type('30');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await shared()).params?.overhang).toBe(30);
});

test(`${T} + připomínka (sokl): hloubka vratek v panelu zkrátí boční vratky`, async ({ page }) => {
  const { mark, shared } = await open(page);
  await pickRow(page, 'spolecne', `${mark}.S1`);
  const f = page.getByTestId('shared-depth');
  await f.fill('300');
  await f.press('Enter');
  await expect.poll(async () => (await shared()).params?.depth).toBe(300);
});

test(`${T} + připomínka (kóta dílu): klik na číslo dočasné kóty, nová hodnota + Enter posune konec`, async ({
  page,
}) => {
  const { mark, shared } = await open(page);
  await pickRow(page, 'spolecne', `${mark}.S1`);
  await page.getByTestId('asm-small-plan').click();
  await expect(page.getByTestId('asm-tdim-setback')).toHaveText('0');
  const start = page.getByTestId('asm-tdim-start');
  const before = Number(await start.textContent());
  const off0 = (await shared()).startOffset;
  await start.click();
  const f = page.getByTestId('asm-tdim-in-start');
  await f.fill(String(before + 40));
  await f.press('Enter');
  await expect.poll(async () => Math.abs((await shared()).startOffset - off0)).toBe(40);
  await page.getByTestId('asm-tdim-setback').click();
  await page.getByTestId('asm-tdim-in-setback').fill('0');
  await page.getByTestId('asm-tdim-in-setback').press('Enter');
  await expect.poll(async () => (await shared()).params?.overhang).toBe(0);
});

test(`${T} + připomínka 2 (kóta dílu): přidaný díl má dočasné kóty a úchopy i v pohledu zepředu`, async ({
  page,
}) => {
  const { mark } = await open(page);
  await page.evaluate(() => {
    const a = Object.values(window.__bim!.model().furnitureAssemblies)[0]!;
    window.__bim!.run('assembly.addSharedPart', { assemblyId: a.id, kind: 'topCover', row: 'lower' });
  });
  await pickRow(page, 'spolecne', `${mark}.S4`);
  await expect(page.getByTestId('asm-stage-front')).toBeVisible();
  await expect(page.getByTestId('asm-grip-start')).toBeVisible();
  const start = page.getByTestId('asm-tdim-start');
  // Připomínka 3: kóta měří od vnějšího okraje sestavy – začátek leží na okraji, kóta 0.
  await expect(start).toHaveText('0');
  await start.click();
  await page.keyboard.type('100'); // číslo označené: psaní přepíše (standard 2.6)
  await page.getByTestId('asm-tdim-in-start').press('Enter');
  await expect
    .poll(() =>
      page.evaluate(() => {
        const cs = Object.values(window.__bim!.model().cabinets!);
        return cs.find((c) => c.mark.endsWith('.S4'))?.shared?.startOffset;
      }),
    )
    .toBe(-100); // 100 od levého okraje sestavy = díl kratší o 100
  await expect(page.getByTestId('asm-tdim-setback')).toHaveCount(0);
});

test(`${T} + připomínka 3 (kóta dílu): v půdorysu leží dočasné kóty soklu u jeho čela, ne za celou sestavou`, async ({
  page,
}) => {
  const { mark } = await open(page);
  await pickRow(page, 'spolecne', `${mark}.S1`);
  await page.getByTestId('asm-small-plan').click();
  const g = (await page.getByTestId('asm-grip-start').boundingBox())!;
  const d = (await page.getByTestId('asm-tdim-start').boundingBox())!;
  expect(Math.abs(d.y + d.height / 2 - (g.y + g.height / 2))).toBeLessThan(60);
});

test(`${T} + připomínka (zoom): kolečko v okně editoru přiblíží, prostřední tlačítko posune`, async ({
  page,
}) => {
  const { mark } = await open(page);
  await pickRow(page, 'spolecne', `${mark}.S1`);
  await page.getByTestId('asm-small-plan').click();
  const grip = page.getByTestId('asm-grip-start');
  const b0 = (await grip.boundingBox())!;
  const st = (await page.getByTestId('asm-stage-plan').boundingBox())!;
  await page.mouse.move(st.x + st.width / 2, st.y + st.height / 2);
  await page.mouse.wheel(0, -300);
  await expect.poll(async () => (await grip.boundingBox())!.x).not.toBeCloseTo(b0.x, 0);
  const b1 = (await grip.boundingBox())!;
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(st.x + st.width / 2 + 60, st.y + st.height / 2, { steps: 3 });
  await page.mouse.up({ button: 'middle' });
  await expect.poll(async () => (await grip.boundingBox())!.x - b1.x).toBeGreaterThan(40);
});

/** Úzké vysoké desky (boky) v kresbě zepředu – hrany tloušťky desek korpusu. */
const sideBoards = (pic: ReturnType<Page['getByTestId']>) =>
  pic.locator('rect.d-bd').evaluateAll(
    (rs) =>
      rs.filter((r) => {
        const b = (r as SVGRectElement).getBBox();
        return b.height > 60 && b.width > 0 && b.width < b.height / 15;
      }).length,
  );

test(`${T} + připomínka 2 (čelo): skříňka bez dvířek ukáže zepředu hrany boků v sestavě i v editoru kusu`, async ({
  page,
}) => {
  const { mark } = await open(page);
  // Sestava: 4 spodní skříně a 3 horní; jen prostřední spodní (zásuvková, bez čel) ukáže boky.
  await expect.poll(() => sideBoards(page.getByTestId('asm-stage-front'))).toBeGreaterThanOrEqual(2);
  await page.getByTestId('cm-group-kusy').click();
  await page.getByTestId(`asm-row-${mark}.2`).dblclick();
  await expect(page.getByTestId('cab-editor-back')).toBeVisible();
  await expect.poll(() => sideBoards(page.getByTestId('cab-editor-pic'))).toBeGreaterThanOrEqual(2);
});

test(`${T} + připomínka 2 (3D): malé 3D je prohlížeč s materiály, velké 3D umí otevřít dvířka a vybrat kus klikem`, async ({
  page,
}) => {
  const { mark } = await open(page);
  // Malé 3D sestavy i editoru kusu kreslí tělesa (plátno WebGL), ne zjednodušené obálky.
  await expect(page.getByTestId('asm-small-3d').getByTestId('asm-mini-3d')).toBeVisible();
  await page.getByTestId('asm-small-3d').click();
  await expect(page.getByTestId('asm-stage-3d')).toBeVisible();
  await expect(page.getByTestId('asm-3d-open')).not.toBeChecked();
  // Klik do 3D vybere kus pod kurzorem (panel ukáže jeho Nastavit), klik do prázdna výběr zruší.
  const stage = page.getByTestId('asm-stage-3d');
  const box = (await stage.boundingBox())!;
  const active = page.getByTestId('asm-open-piece');
  await expect(active).toHaveCount(0);
  await expect(stage).toHaveAttribute('data-solids', 'true');
  await page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.75);
  await expect(active).toHaveCount(1);
  await page.mouse.click(box.x + 8, box.y + box.height - 8);
  await expect(active).toHaveCount(0);
  await page.getByTestId('asm-3d-open').check();
  await expect(page.getByTestId('asm-3d-open')).toBeChecked();
  await page.getByTestId('asm-small-front').click();
  await page.getByTestId('cm-group-kusy').click();
  await page.getByTestId(`asm-row-${mark}.2`).dblclick();
  await expect(page.getByTestId('cab-editor-small-3d').getByTestId('cab-mini-3d')).toBeVisible();
});

test(`${T} + připomínka 3 (nástroj Kóta): kóta po délce soklu, číslo + Enter posune konec, Delete ji smaže`, async ({
  page,
}) => {
  const { mark, shared } = await open(page);
  await pickRow(page, 'spolecne', `${mark}.S1`);
  await expect(page.getByTestId('asm-stage-front')).toBeVisible();
  const c = async (id: string) => {
    const b = (await page.getByTestId(id).boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const [a, b] = [await c('asm-grip-start'), await c('asm-grip-end')];
  await page.getByTestId('cm-pal-kota').click();
  await page.mouse.click(a.x, a.y);
  await page.mouse.click(b.x, b.y);
  await page.mouse.click((a.x + b.x) / 2, a.y + 60);
  const dim = page.getByTestId('asm-udim-k1');
  await expect(dim).toBeVisible();
  const len = Number((await dim.textContent())!.replace(/\s/g, ''));
  expect(len).toBeGreaterThan(500);
  await dim.click(); // výběr
  await dim.click(); // přepsání
  await page.keyboard.type(String(len - 100)); // číslo označené: psaní přepíše (standard 2.6)
  await page.getByTestId('asm-udim-in-k1').press('Enter');
  await expect(dim).toHaveText(dimText(len - 100));
  // Kóta vede ke koncům soklu (ne ke krycí desce horní řady ani krycímu boku): zkrátil se sokl.
  expect((await shared()).endOffset).toBe(-100);
  await page.getByTestId('asm-udim-k1').click();
  await page.keyboard.press('Delete');
  await expect(page.getByTestId('asm-udim-k1')).toHaveCount(0);
});

test(`${T} + připomínka 4 (přichycení kóty): bod se přichytí ke konci dílu i hraně skříňky se značkou, náhled za myší, číslo posune vybraný díl`, async ({
  page,
}) => {
  const { mark, shared } = await open(page);
  await pickRow(page, 'spolecne', `${mark}.S1`);
  const c = async (id: string) => {
    const b = (await page.getByTestId(id).boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const [a, b] = [await c('asm-grip-start'), await c('asm-grip-end')];
  await page.getByTestId('cm-pal-kota').click();
  const snap = page.getByTestId('asm-udims').locator('text.d-snapt');
  // Hrana skříňky nad soklem (mimo roh): značka s popiskem „hrana – A08…“.
  await page.mouse.move(a.x + 5, a.y - 70);
  await expect(page.getByTestId('asm-udim-snap')).toBeVisible();
  await expect(snap).toHaveText(new RegExp(`^hrana – ${mark}`));
  // Kousek vedle konce soklu: přichytí se ke konci soklu.
  await page.mouse.move(a.x + 6, a.y + 3);
  await expect(snap).toHaveText('konec – Sokl');
  await page.mouse.click(a.x + 6, a.y + 3);
  await page.mouse.move(b.x - 5, b.y - 4);
  await expect(snap).toHaveText('konec – Sokl');
  await page.mouse.click(b.x - 5, b.y - 4);
  // Živý náhled kóty s číslem za myší, třetí klik ji usadí.
  await page.mouse.move((a.x + b.x) / 2, a.y + 60);
  await expect(page.getByTestId('asm-udim-live')).toBeVisible();
  await page.mouse.click((a.x + b.x) / 2, a.y + 60);
  const dim = page.getByTestId('asm-udim-k1');
  const len = Number((await dim.textContent())!.replace(/\s/g, ''));
  await expect(page.getByTestId('asm-udim-live')).toHaveCount(0);
  await dim.click();
  await dim.click();
  await page.getByTestId('asm-udim-in-k1').fill(String(len - 100));
  await page.getByTestId('asm-udim-in-k1').press('Enter');
  await expect(dim).toHaveText(dimText(len - 100));
  expect((await shared()).endOffset).toBe(-100);
});
