// Revize okna 3D 30. 12. 2026: po výpadku grafické karty (uspání počítače, nový ovladač) se 3D samo obnoví.
import { expect, test } from './base.ts';

test('revize 2026-12-30-vzhled-a-3d: ztráta a návrat grafického kontextu – hláška a stejný obraz bez zásahu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto('./?ukazka=krov-skryti&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const canvas = page.getByTestId('canvas-3d');
  /** Podíl jiných než bílých bodů obrazu (plátno se čte ze snímku okna). */
  const inked = async () => {
    const png = (await canvas.screenshot()).toString('base64');
    return page.evaluate(async (data) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
      c.drawImage(img, 0, 0);
      const px = c.getImageData(0, 0, img.width, img.height).data;
      let n = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i]! + px[i + 1]! + px[i + 2]! < 700) n++;
      return n / (px.length / 4);
    }, png);
  };
  await expect.poll(inked).toBeGreaterThan(0.05);
  const before = await inked();
  const lose = await canvas.evaluateHandle((el) =>
    ((el as HTMLCanvasElement).getContext('webgl2') as WebGL2RenderingContext).getExtension(
      'WEBGL_lose_context',
    ),
  );
  await lose.evaluate((x) => x!.loseContext());
  await expect(page.getByText('Grafická karta přerušila kreslení 3D')).toBeVisible();
  await lose.evaluate((x) => x!.restoreContext());
  await expect(page.getByText('Grafická karta přerušila kreslení 3D')).toBeHidden();
  await expect.poll(async () => Math.abs((await inked()) - before)).toBeLessThan(0.01);
});
