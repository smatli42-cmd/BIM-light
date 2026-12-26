// Sokl na nožkách v editoru skříně a sestavy (navrh-nozky 3.7, akceptační list 1, 2 a 7).
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { addGroup, frontPoint, openFlag } from './nabytek-helpers.ts';

const P = 'navrh-nozky 3.7';

type Legs = { count?: number; side?: number; front?: number; setback?: number };

async function editor(page: Page, extra: Record<string, unknown> = {}) {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    ...{ storeyId, point: { x: 0, y: 0 }, width: 900, height: 820, depth: 560, plinth: 100, doors: 2 },
    ...extra,
  })) as string[];
  await clickAt(page, 450, 300);
  await page.getByTestId('cabinet-open-editor').click();
  const corpus = () =>
    page.evaluate(
      (cid) => window.__bim!.model().cabinets![cid]!.corpus as unknown as Record<string, unknown>,
      id as string,
    );
  const legs = async () => ((await corpus())['legs'] ?? {}) as Legs;
  return { id: id as string, corpus, legs };
}

test(`${P}: panel Sokl a nohy – Nožky s krycí lištou, počet ručně a zpět podle šířky, zapuštění lišty`, async ({
  page,
}) => {
  const { corpus, legs } = await editor(page);
  await addGroup(page, 'sokl');
  await page.getByTestId('cm-fn-soklN').click();
  await expect.poll(async () => (await corpus())['plinthStyle']).toBe('legs');
  await expect(page.getByTestId('cm-leg-count')).toHaveText('5');
  await page.getByTestId('cm-leg-count-plus').click();
  await expect.poll(async () => (await legs()).count).toBe(6);
  await page.getByTestId('cm-leg-count-auto').click();
  await expect(page.getByTestId('cm-leg-count')).toHaveText('5');
  await page.getByTestId('cm-plinth-setback').fill('70');
  await page.getByTestId('cm-plinth-setback').press('Enter');
  await expect.poll(async () => (await legs()).setback).toBe(70);
});

test(`${P}: tah nožky v čele změní odsazení od boku všem, jeden krok Zpět; číslo kóty ho přepíše`, async ({
  page,
}) => {
  const { legs } = await editor(page, { plinthStyle: 'legs' });
  const a = await frontPoint(page, 50, 50);
  const b = await frontPoint(page, 130, 50);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await legs()).side).toBe(130);
  await expect(page.getByTestId('cm-leg-side')).toBeVisible();
  // Dočasná kóta vybrané nožky: klik na číslo, nová hodnota.
  const main = page.getByTestId('cab-editor-main');
  const box = (await main.boundingBox())!;
  await expect(main).toHaveAttribute('data-dims', /,130\]/);
  const dims = JSON.parse((await main.getAttribute('data-dims'))!) as number[][];
  const [x, y] = dims.find((d) => d[2] === 130) as [number, number, number];
  await page.mouse.click(box.x + x, box.y + y);
  await page.getByTestId('cab-dim-input').fill('90');
  await page.getByTestId('cab-dim-input').press('Enter');
  await expect.poll(async () => (await legs()).side).toBe(90);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await legs()).side).toBe(130);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await legs()).side).toBeUndefined();
});

test('navrh-nozky 4 / 7: nožka před soklem hlásí varování, Opravit ji posune za lištu', async ({ page }) => {
  await editor(page, { plinthStyle: 'legs' });
  await addGroup(page, 'sokl');
  await page.getByTestId('cm-leg-front').fill('30');
  await page.getByTestId('cm-leg-front').press('Enter');
  await expect(page.getByTestId('plinth-warnings')).toContainText('Nožka před soklem');
  await page.getByTestId('plinth-fix-leg-before-plinth').click();
  await expect(page.getByTestId('plinth-warnings')).toHaveCount(0);
});

test('navrh-nozky 3.5: editor sestavy – druh a výška soklu všech kusů, jeden krok Zpět', async ({ page }) => {
  await openFlag(page, '&ukazka=nozky');
  const at = await page.evaluate(() => {
    const m = window.__bim!.model();
    const a = Object.values(m.furnitureAssemblies).find((x) => x.name === 'Linka na nožkách')!;
    const c = m.cabinets![a.memberIds[1]!]!;
    return { id: a.memberIds[1]!, page: window.__bim!.toPage(c.position.x + 300, c.position.y + 280) };
  });
  const corpus = () => page.evaluate((id) => window.__bim!.model().cabinets![id]!.corpus!, at.id);
  await page.mouse.click(at.page.x, at.page.y);
  await page.getByTestId('assembly-editor-open').click();
  await page.getByTestId('cm-group-sokl').click();
  await page.getByTestId('asm-plinth-height').fill('120');
  await page.getByTestId('asm-plinth-height').press('Enter');
  await expect.poll(async () => (await corpus()).plinth).toBe(120);
  await page.getByTestId('asm-plinth-style').selectOption('flush');
  await expect.poll(async () => (await corpus()).plinthStyle).toBe('flush');
  // Klávesy programu platí mimo rozbalovací seznam.
  await page.getByTestId('cm-title').click();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await corpus()).plinthStyle).toBe('legs');
});

test('navrh-nozky 6 / 8: linka do L – konec soklu na kolmém rameni se táhne po rameni, první řada stojí', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=nozky-2');
  const part = await page.evaluate(() => {
    const m = window.__bim!.model();
    const a = Object.values(m.furnitureAssemblies).find((x) => x.name === 'Linka do L')!;
    return Object.values(m.cabinets).find((c) => c.shared?.assemblyId === a.id)!.id;
  });
  const long = () =>
    page.evaluate((id) => {
      const c = window.__bim!.model().cabinets[id]!;
      const of = (gen: string) => c.boards.find((b) => b.gen === gen)!.length;
      return { row: of('shared:plinth-2'), arm: of('shared:plinth:2'), end: c.shared!.endOffset ?? 0 };
    }, part);
  const at = await page.evaluate(() => window.__bim!.toPage(6900, 7700));
  await page.mouse.click(at.x, at.y);
  await page.getByTestId('assembly-editor-open').click();
  await page.getByTestId('cm-group-spolecne').click();
  await page
    .getByText(/^A\d+\.S1$/)
    .first()
    .click();
  await page.getByTitle('Půdorys do velkého okna').click();
  const before = await long();
  const grip = page.getByTestId('asm-grip-end');
  const b = (await grip.boundingBox())!;
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 6, y - 40, { steps: 5 });
  await expect(page.getByTestId('asm-drag-preview')).toHaveCount(1);
  await page.keyboard.type('-200');
  await page.keyboard.press('Enter');
  await page.mouse.up();
  // Psané číslo = odsazení konce: rameno kratší o 200, první řada beze změny.
  await expect.poll(async () => (await long()).end).toBe(-200);
  expect(await long()).toEqual({ row: before.row, arm: before.arm - 200, end: -200 });
});

test('navrh-nozky 6.1 / 4: v panelu společného soklu přepnu konce mezi krajní boky a Zpět je vrátí', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=nozky-2');
  const id = await page.evaluate(() => {
    const m = window.__bim!.model();
    const a = Object.values(m.furnitureAssemblies).find((x) => x.name === 'Sokl přes celou délku')!;
    return Object.values(m.cabinets).find((c) => c.shared?.assemblyId === a.id)!.id;
  });
  const length = () => page.evaluate((x) => window.__bim!.model().cabinets[x]!.boards[0]!.length, id);
  const at = await page.evaluate(() => window.__bim!.toPage(1500, 7700));
  await page.mouse.click(at.x, at.y);
  await page.getByTestId('assembly-editor-open').click();
  await page.getByTestId('cm-group-spolecne').click();
  await page
    .getByText(/^A\d+\.S1$/)
    .first()
    .click();
  await expect(page.getByTestId('shared-ends-full')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('shared-ends-between').click();
  await expect.poll(length).toBe(2664);
  await expect(page.getByTestId('shared-ends-between')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Control+z');
  await expect.poll(length).toBe(2700);
  await expect(page.getByTestId('shared-ends-full')).toHaveAttribute('aria-pressed', 'true');
});
