// Kontrola připomínek editoru (WebGL): prohlížeč drží jen ~16 kontextů WebGL a při překročení zahodí
// nejstarší (3D zčerná). Prohazování malého a velkého 3D okna editoru nesmí kontexty hromadit.
import { expect, test } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

test('kontrola editor 6: 20× prohodit 3D mezi malým a velkým oknem – živých kontextů WebGL nepřibývá', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __gl: number };
    w.__gl = 0;
    const orig = HTMLCanvasElement.prototype.getContext;
    const seen = new WeakSet<HTMLCanvasElement>();
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      const ctx = (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
      if (ctx && /webgl/.test(type) && !seen.has(this)) {
        seen.add(this);
        w.__gl++;
        this.addEventListener('webglcontextlost', () => w.__gl--, { once: true });
      }
      return ctx;
    } as typeof orig;
  });
  await page.setViewportSize({ width: 1700, height: 1000 });
  await openFlag(page, '&ukazka=editor-skrine');
  await page.mouse.click(1110, 500);
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cab-editor-small-3d')).toBeVisible();
  const live = () => page.evaluate(() => (window as unknown as { __gl: number }).__gl);
  const start = await live();
  for (let i = 0; i < 10; i++) {
    await page.getByTestId('cab-editor-small-3d').click();
    await expect(page.getByTestId('cab-editor-main-3d')).toBeVisible();
    await page.getByTestId('cab-editor-small-front').click();
    await expect(page.getByTestId('cab-editor-small-3d')).toBeVisible();
  }
  await expect.poll(live).toBeLessThanOrEqual(start);
});
