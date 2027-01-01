// Výpočet v číselném poli prohlížeče (návrhy 12-30 A9): pole typu number se na dobu výpočtu přepne na text.
import { expect, test } from './base.ts';

const A9 = 'návrhy 12-30 / A9';

test(`${A9}: výpočet v poli typu number zapíše výsledek jednou, nesmysl a mez vrátí původní číslo`, async ({
  page,
}) => {
  await page.goto('./');
  await page.getByTestId('tool-wall').waitFor();
  await page.keyboard.press('Escape');
  const cut = page.getByTestId('ib-cut-plane');
  const was = await cut.inputValue();
  const type = async (text: string, end = 'Enter') => {
    await cut.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.type(text);
    await page.keyboard.press(end);
  };
  for (const [text, value] of [
    ['600+300', '900'],
    ['3000/4', '750'],
    ['2*(600+18)', '1236'],
    ['2,5*1000', '2500'],
    ['4600-300-300', '4000'],
  ] as const) {
    await type(text);
    await expect(cut, text).toHaveValue(value);
    await expect(cut).toHaveAttribute('type', 'number');
  }
  // Odchod z pole místo Enteru; zapsalo se jednou = jeden krok Zpět.
  await type('1000+200', 'Tab');
  await expect(cut).toHaveValue('1200');
  await page.getByTestId('undo').click();
  await expect(cut).toHaveValue('4000');
  // Kurzor zůstal v poli: vrací se poslední zapsaná hodnota, ne ta z doby vstupu do pole.
  await type('4000');
  await type('4200');
  for (const end of ['Enter', 'Escape']) {
    await page.keyboard.press('Control+a');
    await page.keyboard.type('10/0');
    await page.keyboard.press(end);
    await expect(cut).toHaveValue('4200');
    await expect(cut).toHaveAttribute('type', 'number');
  }
  await type('4000');
  await cut.press('Home');
  await page.keyboard.type('-');
  await expect(cut).toHaveValue('-4000');
  await page.keyboard.press('Escape');
  await expect(cut).toHaveValue('4000');
  for (const bad of ['10/0', '5+', '5+abc']) {
    await type(bad);
    await expect(cut, bad).toHaveValue('4000');
  }
  await type('100+1', 'Escape');
  await expect(cut).toHaveValue('4000');
  // Šipky a záporné číslo (mez pole) jako dřív.
  await cut.click();
  await page.keyboard.press('ArrowUp');
  await expect(cut).toHaveValue('4100');
  await page.keyboard.press('ArrowDown');
  await expect(cut).toHaveValue('4000');
  await type('-300');
  await expect(cut).toHaveValue('4000');
  expect(was).not.toBe('4000');
});

test('zkouska-vydani-6 / 7: znak napsaný hned po Enteru se neztratí, i když se okno překreslí až po něm', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByTestId('tool-wall').waitFor();
  await page.keyboard.press('Escape');
  const cut = page.getByTestId('ib-cut-plane');
  await cut.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('900');
  // Enter a další znak ve stejném kroku prohlížeče, dřív než přijde překreslení.
  await cut.evaluate((el: HTMLInputElement) => {
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.value = '-900';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  });
  await expect(cut).toHaveValue('-900');
  await page.keyboard.press('Escape');
  await expect(cut).toHaveValue('900');
});

test(`${A9}: pole, které čte každé písmeno, po odmítnutém výpočtu okno nepotvrdí a vrátí číslo`, async ({
  page,
}) => {
  await page.goto('./');
  await page.getByTestId('tool-wall').click();
  const plan = (await page.locator('canvas').first().boundingBox())!;
  const [x, y] = [plan.x + plan.width / 2, plan.y + plan.height / 2];
  await page.mouse.click(x - 100, y);
  await page.mouse.click(x + 100, y);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.mouse.click(x, y);
  await page.keyboard.press('Control+k');
  const scale = page.getByTestId('scale-percent');
  const was = await scale.inputValue();
  await scale.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('50/0');
  await page.keyboard.press('Enter');
  await expect(scale).toBeVisible();
  await expect(scale).toHaveValue(was);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('100+50');
  await page.keyboard.press('Tab');
  await expect(scale).toHaveValue('150');
});
